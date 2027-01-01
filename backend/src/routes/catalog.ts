import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authService } from "../lib/auth.js";
import { uploadService } from "../lib/upload.js";
import { storageService } from "../lib/storage.js";
import { trashService } from "../lib/trash.js";

export class CatalogController {
  public readonly router = Router();

  private readonly categorySchema = z.object({
    name: z.string().min(2).max(80),
    slug: z.string().min(2).max(80),
    description: z.string().optional(),
    iconUrl: z.string().optional(),
    displayOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  });

  private readonly bulkTierSchema = z
    .object({
      minQty: z.number().int().positive(),
      maxQty: z.number().int().positive().nullable().optional(),
      unitPrice: z.number().nonnegative(),
    })
    .refine((t) => t.maxQty === undefined || t.maxQty === null || t.maxQty >= t.minQty, {
      message: "maxQty must be greater than or equal to minQty",
    });

  private readonly bundleItemSchema = z.object({
    componentProductId: z.string().min(1),
    quantity: z.number().int().positive(),
  });

  private readonly productSchema = z.object({
    categoryId: z.string().min(1),
    name: z.string().min(2).max(160),
    slug: z.string().min(2).max(160),
    sku: z.string().optional(),
    type: z.enum(["COMPONENT", "KIT", "PROJECT"]).default("COMPONENT"),
    shortDescription: z.string().optional(),
    description: z.string().optional(),
    price: z.number().nonnegative(),
    discountPercent: z.number().min(0).max(100).default(0),
    stockQuantity: z.number().int().min(0).default(0),
    specs: z.record(z.string()).optional(),
    isBestseller: z.boolean().default(false),
    isNew: z.boolean().default(false),
    isPopular: z.boolean().default(false),
    isActive: z.boolean().default(true),
    imageUrls: z.array(z.string().min(1)).max(10).optional(),
    bulkPrices: z.array(this.bulkTierSchema).optional(),
    bundleItems: z
      .array(this.bundleItemSchema)
      .refine(
        (items) => new Set(items.map((i) => i.componentProductId)).size === items.length,
        { message: "Duplicate componentProductId in bundleItems" }
      )
      .optional(),
  });

  private readonly productPatchSchema = this.productSchema
    .omit({ bundleItems: true })
    .partial();

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.get("/categories", this.listCategories);
    this.router.post("/categories", authService.requireAdmin, this.createCategory);
    this.router.patch("/categories/:id", authService.requireAdmin, this.updateCategory);
    this.router.delete("/categories/:id", authService.requireAdmin, this.deleteCategory);

    this.router.get("/products", this.listProducts);
    this.router.get("/products/:slug", this.getProductBySlug);
    this.router.post("/products", authService.requireAdmin, this.createProduct);
    this.router.patch("/products/:id", authService.requireAdmin, this.updateProduct);
    this.router.delete("/products/:id", authService.requireAdmin, this.deleteProduct);

    this.router.post(
      "/upload/webp",
      authService.requireAuth,
      uploadService.webpImageUpload.single("file"),
      this.uploadWebp
    );
  }

  private listCategories = async (_req: Request, res: Response): Promise<void> => {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
    });
    res.json({ categories });
  };

  private createCategory = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const category = await prisma.category.create({ data: parsed.data });
    res.status(201).json({ category });
  };

  private updateCategory = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Category not found" });
      return;
    }
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    res.json({ category });
  };

  private deleteCategory = async (req: Request, res: Response): Promise<void> => {
    const productCount = await prisma.product.count({ where: { categoryId: req.params.id } });
    if (productCount > 0) {
      res.status(409).json({ error: "Cannot delete category that still has products" });
      return;
    }
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Category not found" });
      return;
    }
    await trashService.moveToTrash({
      entityType: "category",
      entityId: existing.id,
      label: existing.name,
      payload: {
        name: existing.name,
        slug: existing.slug,
        description: existing.description,
        iconUrl: existing.iconUrl,
        displayOrder: existing.displayOrder,
        isActive: existing.isActive,
      },
    });
    await prisma.category.delete({ where: { id: existing.id } });
    res.json({ ok: true, trashed: true });
  };

  private listProducts = async (req: Request, res: Response): Promise<void> => {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const categorySlug = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const type = typeof req.query.type === "string" ? req.query.type.trim().toUpperCase() : "";
    const includeInactive = req.query.includeInactive === "true";

    const products = await prisma.product.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        ...(type === "COMPONENT" || type === "KIT" || type === "PROJECT" ? { type } : {}),
      },
      include: {
        category: true,
        media: { orderBy: { sortOrder: "asc" } },
        bulkPrices: { orderBy: { minQty: "asc" } },
        bundleComponents: { include: { componentProduct: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ products });
  };

  private getProductBySlug = async (req: Request, res: Response): Promise<void> => {
    const product = await prisma.product.findUnique({
      where: { slug: req.params.slug },
      include: {
        category: true,
        media: { orderBy: { sortOrder: "asc" } },
        bulkPrices: { orderBy: { minQty: "asc" } },
        bundleComponents: { include: { componentProduct: true } },
      },
    });
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json({ product });
  };

  private createProduct = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const { bulkPrices, bundleItems, imageUrls, sku, ...data } = parsed.data;
    const normalizedSku = sku?.trim() ? sku.trim() : undefined;
    const validImages = (imageUrls ?? []).map((u) => u.trim()).filter(Boolean);

    const product = await prisma.product.create({
      data: {
        ...data,
        sku: normalizedSku,
        media: validImages.length
          ? {
              create: validImages.map((url, idx) => ({
                url,
                altText: data.name,
                sortOrder: idx,
                isPrimary: idx === 0,
              })),
            }
          : undefined,
        bulkPrices: bulkPrices?.length
          ? {
              create: bulkPrices.map((t) => ({
                minQty: t.minQty,
                maxQty: t.maxQty ?? null,
                unitPrice: t.unitPrice,
              })),
            }
          : undefined,
        bundleComponents: bundleItems?.length
          ? {
              create: bundleItems.map((b) => ({
                componentProductId: b.componentProductId,
                quantity: b.quantity,
              })),
            }
          : undefined,
      },
      include: { category: true, media: true, bulkPrices: true, bundleComponents: true },
    });

    res.status(201).json({ product });
  };

  private updateProduct = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.productPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const { imageUrls, bulkPrices, ...restData } = parsed.data;
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...restData,
        ...(imageUrls !== undefined
          ? {
              media: {
                deleteMany: {},
                create: imageUrls.map((url, idx) => ({
                  url,
                  isPrimary: idx === 0,
                  sortOrder: idx,
                })),
              },
            }
          : {}),
        ...(bulkPrices !== undefined
          ? {
              bulkPrices: {
                deleteMany: {},
                create: bulkPrices.map((t) => ({
                  minQty: t.minQty,
                  maxQty: t.maxQty ?? null,
                  unitPrice: t.unitPrice,
                })),
              },
            }
          : {}),
      },
      include: { category: true, media: { orderBy: { sortOrder: "asc" } }, bulkPrices: true, bundleComponents: true },
    });
    res.json({ product });
  };

  private deleteProduct = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const orderRefs = await prisma.orderItem.count({ where: { productId: req.params.id } });
    if (orderRefs > 0) {
      const product = await prisma.product.update({
        where: { id: req.params.id },
        data: { isActive: false },
      });
      res.json({ ok: true, deactivated: true, product });
      return;
    }
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ ok: true, deleted: true });
  };

  private uploadWebp = async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: "No image file provided." });
      return;
    }
    if (!storageService.isConfigured()) {
      res.status(503).json({
        error: "Image storage is temporarily unavailable. Please try again later.",
      });
      return;
    }

    try {
      const folder = typeof req.body?.folder === "string" ? req.body.folder : "general";
      const safeFolder = storageService.sanitizeFolder(folder);
      const user = (req as Request & { user?: { role?: string } }).user;
      if (safeFolder !== "paymentScreenshots" && user?.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }
      const { buffer: webpBuffer, originalFormat } = await uploadService.convertBufferToWebp(
        req.file.buffer,
        safeFolder
      );
      const uploaded = await storageService.uploadWebp(webpBuffer, req.file.originalname, safeFolder);
      res.status(201).json({
        ok: true,
        filename: req.file.originalname,
        originalFormat,
        mimetype: "image/webp",
        originalSize: req.file.size,
        size: webpBuffer.length,
        ...uploaded,
      });
    } catch (err) {
      res.status(502).json({ error: (err as Error).message || "Image processing or upload failed." });
    }
  };
}

export const catalogController = new CatalogController();
export default catalogController.router;
