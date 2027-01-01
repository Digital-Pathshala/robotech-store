import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authService, type AuthedRequest } from "../lib/auth.js";
import { pricingService } from "../lib/pricing.js";
import { invoiceService } from "../lib/invoice.js";

export class OrderController {
  public static readonly EDIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
  public readonly router = Router();

  private readonly calculateSchema = z.object({
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.number().int().positive(),
        })
      )
      .min(1),
    deliveryCharge: z.number().nonnegative().optional(),
    vatPercent: z.number().min(0).max(50).optional(),
  });

  private readonly orderSchema = z.object({
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.number().int().positive(),
        })
      )
      .min(1),
    paymentMethod: z.enum(["ESEWA", "KHALTI", "BANK_TRANSFER", "MOBILE_BANKING", "COD"]),
    customerName: z.string().min(2),
    customerEmail: z.string().email(),
    customerPhone: z.string().min(7),
    addressLine: z.string().min(3),
    city: z.string().optional(),
    deliveryNotes: z.string().optional(),
    paymentScreenshotUrl: z.string().optional(),
  });

  private readonly orderUpdateSchema = z.object({
    paymentMethod: z.enum(["ESEWA", "KHALTI", "BANK_TRANSFER", "MOBILE_BANKING", "COD"]).optional(),
    customerName: z.string().min(2).optional(),
    customerEmail: z.string().email().optional(),
    customerPhone: z.string().min(7).optional(),
    addressLine: z.string().min(3).optional(),
    city: z.string().nullable().optional(),
    deliveryNotes: z.string().nullable().optional(),
  });

  private readonly statusSchema = z.object({
    status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]),
  });

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.post("/calculate", this.calculate);
    this.router.get("/orders", authService.requireAuth, this.listOrders);
    this.router.post("/orders", authService.requireAuth, this.createOrder);
    this.router.patch("/orders/:id", authService.requireAuth, this.updateOrder);
    this.router.delete("/orders/:id", authService.requireAuth, this.deleteOrder);
    this.router.patch("/orders/:id/status", authService.requireAdmin, this.updateOrderStatus);
    this.router.get("/orders/:id/invoice.csv", authService.requireAuth, this.downloadInvoiceCsv);
  }

  private isWithinEditWindow(createdAt: Date): boolean {
    return Date.now() - createdAt.getTime() <= OrderController.EDIT_WINDOW_MS;
  }

  private async resolvePricedInputs(items: Array<{ productId: string; quantity: number }>) {
    const ids = items.map((i) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: ids } },
      include: { bulkPrices: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const pricedInputs = [];
    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) {
        return { missingProductId: item.productId, pricedInputs: null };
      }
      pricedInputs.push({
        productId: product.id,
        productName: product.name,
        unitPrice: Number(product.price),
        discountPercent: Number(product.discountPercent),
        quantity: item.quantity,
        bulkTiers: product.bulkPrices.map((b) => ({
          minQty: b.minQty,
          maxQty: b.maxQty,
          unitPrice: Number(b.unitPrice),
        })),
      });
    }
    return { missingProductId: null, pricedInputs };
  }

  private calculate = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.calculateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const { missingProductId, pricedInputs } = await this.resolvePricedInputs(parsed.data.items);
    if (missingProductId || !pricedInputs) {
      res.status(404).json({ error: `Product not found: ${missingProductId}` });
      return;
    }

    const totals = pricingService.calculateOrderTotals(pricedInputs, {
      deliveryCharge: parsed.data.deliveryCharge ?? 0,
      vatPercent: parsed.data.vatPercent ?? 0,
    });

    res.json(totals);
  };

  private listOrders = async (req: AuthedRequest, res: Response): Promise<void> => {
    const isAdmin = req.user!.role === "ADMIN";
    const orders = await prisma.order.findMany({
      where: isAdmin ? undefined : { userId: req.user!.sub },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                type: true,
                sku: true,
                category: { select: { name: true } },
                media: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
        payments: true,
        invoice: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  };

  private createOrder = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.orderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const { missingProductId, pricedInputs } = await this.resolvePricedInputs(parsed.data.items);
    if (missingProductId || !pricedInputs) {
      res.status(404).json({ error: `Product not found: ${missingProductId}` });
      return;
    }

    const totals = pricingService.calculateOrderTotals(pricedInputs, { deliveryCharge: 0, vatPercent: 0 });
    const orderNumber = `RT-${Date.now().toString().slice(-6)}`;
    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;

    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: req.user!.sub,
        paymentMethod: parsed.data.paymentMethod,
        customerName: parsed.data.customerName,
        customerEmail: parsed.data.customerEmail,
        customerPhone: parsed.data.customerPhone,
        addressLine: parsed.data.addressLine,
        city: parsed.data.city,
        deliveryNotes: parsed.data.deliveryNotes,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        deliveryCharge: totals.deliveryCharge,
        vatAmount: totals.vatAmount,
        grandTotal: totals.grandTotal,
        items: {
          create: totals.items.map((line) => ({
            productId: line.productId,
            productName: line.productName,
            unitPrice: line.effectiveUnitPrice,
            discountPercent: line.discountPercent,
            quantity: line.quantity,
            lineTotal: line.lineTotal,
          })),
        },
        payments: {
          create: {
            userId: req.user!.sub,
            method: parsed.data.paymentMethod,
            amount: totals.grandTotal,
            status: "PENDING",
            transactionId: parsed.data.paymentScreenshotUrl?.trim() || null,
          },
        },
        invoice: {
          create: {
            invoiceNumber,
          },
        },
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                type: true,
                sku: true,
                category: { select: { name: true } },
                media: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
        payments: true,
        invoice: true,
      },
    });

    res.status(201).json({ order });
  };

  private updateOrder = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.orderUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const isAdmin = req.user!.role === "ADMIN";
    if (!isAdmin && existing.userId !== req.user!.sub) {
      res.status(403).json({ error: "You can only edit your own orders." });
      return;
    }

    if (!isAdmin && !this.isWithinEditWindow(existing.createdAt)) {
      res.status(403).json({
        error: "Orders can only be edited within 1 hour of placing the order.",
      });
      return;
    }

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: parsed.data,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                type: true,
                sku: true,
                category: { select: { name: true } },
                media: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
        payments: true,
        invoice: true,
      },
    });

    res.json({ order: updated });
  };

  private deleteOrder = async (req: AuthedRequest, res: Response): Promise<void> => {
    const existing = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const isAdmin = req.user!.role === "ADMIN";
    if (!isAdmin && existing.userId !== req.user!.sub) {
      res.status(403).json({ error: "You can only delete your own orders." });
      return;
    }

    if (!isAdmin && !this.isWithinEditWindow(existing.createdAt)) {
      res.status(403).json({
        error: "Orders can only be deleted within 1 hour of placing the order.",
      });
      return;
    }

    await prisma.order.delete({ where: { id: existing.id } });
    res.json({ ok: true, deleted: true });
  };

  private updateOrderStatus = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.statusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid order status" });
      return;
    }

    const updated = await prisma.order.updateMany({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    });
    if (updated.count === 0) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    res.json({ order });
  };

  private downloadInvoiceCsv = async (req: AuthedRequest, res: Response): Promise<void> => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: true, invoice: true },
    });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (req.user!.role !== "ADMIN" && order.userId !== req.user!.sub) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const csv = invoiceService.buildOrderInvoiceCsv({
      orderNumber: order.orderNumber,
      invoiceNumber: order.invoice?.invoiceNumber,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      paymentMethod: order.paymentMethod,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      addressLine: order.addressLine,
      subtotal: Number(order.subtotal),
      discountTotal: Number(order.discountTotal),
      deliveryCharge: Number(order.deliveryCharge),
      vatAmount: Number(order.vatAmount),
      grandTotal: Number(order.grandTotal),
      items: order.items.map((i) => ({
        productName: i.productName,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        discountPercent: Number(i.discountPercent),
        lineTotal: Number(i.lineTotal),
      })),
    });

    const safeOrderNo = order.orderNumber.replace(/[^a-zA-Z0-9_-]/g, "");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="invoice-${safeOrderNo}.csv"`);
    res.send(csv);
  };
}

export const orderController = new OrderController();
export default orderController.router;
