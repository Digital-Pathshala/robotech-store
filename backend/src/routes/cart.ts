import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authService, type AuthedRequest } from "../lib/auth.js";
import { pricingService } from "../lib/pricing.js";

export class CartController {
  public readonly router = Router();

  private readonly addItemSchema = z.object({
    productId: z.string().min(1),
    quantity: z.number().int().positive().max(999).default(1),
  });

  private readonly updateItemSchema = z.object({
    quantity: z.number().int().positive().max(999),
  });

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.get("/", authService.requireAuth, this.getCart);
    this.router.post("/items", authService.requireAuth, this.addItem);
    this.router.patch("/items/:productId", authService.requireAuth, this.updateItem);
    this.router.delete("/items/:productId", authService.requireAuth, this.removeItem);
    this.router.delete("/", authService.requireAuth, this.clearCart);
  }

  private async getOrCreateCart(userId: string) {
    return prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  private async formatCartResponse(userId: string) {
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                bulkPrices: true,
                media: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return {
        cartId: cart?.id ?? null,
        items: [],
        subtotal: 0,
        discountTotal: 0,
        deliveryCharge: 0,
        vatAmount: 0,
        grandTotal: 0,
      };
    }

    const totals = pricingService.calculateOrderTotals(
      cart.items.map((item) => ({
        productId: item.productId,
        productName: item.product.name,
        unitPrice: Number(item.product.price),
        discountPercent: Number(item.product.discountPercent),
        quantity: item.quantity,
        bulkTiers: item.product.bulkPrices.map((b) => ({
          minQty: b.minQty,
          maxQty: b.maxQty,
          unitPrice: Number(b.unitPrice),
        })),
      })),
      { deliveryCharge: 0, vatPercent: 0 }
    );

    return {
      cartId: cart.id,
      items: cart.items.map((item, idx) => ({
        id: item.id,
        productId: item.productId,
        orderNumber: null,
        productName: item.product.name,
        productType: item.product.type,
        categoryName: item.product.category.name,
        imageUrl: item.product.media[0]?.url ?? null,
        media: item.product.media.map((m) => ({ id: m.id, url: m.url, altText: m.altText, isPrimary: m.isPrimary })),
        quantity: item.quantity,
        unitPrice: totals.items[idx].effectiveUnitPrice,
        discountPercent: totals.items[idx].discountPercent,
        lineTotal: totals.items[idx].lineTotal,
        status: "IN_CART",
        createdAt: item.createdAt.toISOString(),
      })),
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      deliveryCharge: totals.deliveryCharge,
      vatAmount: totals.vatAmount,
      grandTotal: totals.grandTotal,
    };
  }

  private getCart = async (req: AuthedRequest, res: Response): Promise<void> => {
    const payload = await this.formatCartResponse(req.user!.sub);
    res.json(payload);
  };

  private addItem = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.addItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const product = await prisma.product.findUnique({ where: { id: parsed.data.productId } });
    if (!product || !product.isActive) {
      res.status(404).json({ error: "Product not found or inactive" });
      return;
    }

    const cart = await this.getOrCreateCart(req.user!.sub);
    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId: parsed.data.productId,
        },
      },
    });
    const nextQuantity = (existingItem?.quantity ?? 0) + parsed.data.quantity;
    if (nextQuantity > 999) {
      res.status(400).json({ error: "Total quantity for a single item cannot exceed 999" });
      return;
    }

    await prisma.cartItem.upsert({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId: parsed.data.productId,
        },
      },
      update: { quantity: nextQuantity },
      create: {
        cartId: cart.id,
        productId: parsed.data.productId,
        quantity: nextQuantity,
      },
    });

    const payload = await this.formatCartResponse(req.user!.sub);
    res.status(201).json(payload);
  };

  private updateItem = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.updateItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const cart = await prisma.cart.findUnique({ where: { userId: req.user!.sub } });
    if (!cart) {
      res.status(404).json({ error: "Cart not found" });
      return;
    }

    const product = await prisma.product.findUnique({ where: { id: req.params.productId } });
    if (!product || !product.isActive) {
      res.status(404).json({ error: "Product not found or inactive" });
      return;
    }

    const updated = await prisma.cartItem.updateMany({
      where: { cartId: cart.id, productId: req.params.productId },
      data: { quantity: parsed.data.quantity },
    });
    if (updated.count === 0) {
      res.status(404).json({ error: "Cart item not found" });
      return;
    }

    const payload = await this.formatCartResponse(req.user!.sub);
    res.json(payload);
  };

  private removeItem = async (req: AuthedRequest, res: Response): Promise<void> => {
    const cart = await prisma.cart.findUnique({ where: { userId: req.user!.sub } });
    if (!cart) {
      res.status(404).json({ error: "Cart not found" });
      return;
    }

    const deleted = await prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId: req.params.productId },
    });
    if (deleted.count === 0) {
      res.status(404).json({ error: "Cart item not found" });
      return;
    }

    const payload = await this.formatCartResponse(req.user!.sub);
    res.json(payload);
  };

  private clearCart = async (req: AuthedRequest, res: Response): Promise<void> => {
    const cart = await prisma.cart.findUnique({ where: { userId: req.user!.sub } });
    if (cart) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    const payload = await this.formatCartResponse(req.user!.sub);
    res.json(payload);
  };
}

export const cartController = new CartController();
export default cartController.router;
