import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma.js";
import { authService } from "../lib/auth.js";
import { trashService } from "../lib/trash.js";

export class TrashController {
  public readonly router = Router();

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.get("/", authService.requireAdmin, this.listTrash);
    this.router.post("/:id/restore", authService.requireAdmin, this.restoreItem);
    this.router.delete("/:id", authService.requireAdmin, this.deletePermanently);
  }

  private listTrash = async (_req: Request, res: Response): Promise<void> => {
    await trashService.purgeExpired();
    const items = await prisma.trashItem.findMany({
      orderBy: { deletedAt: "desc" },
    });

    const now = Date.now();
    res.json({
      items: items.map((item) => ({
        ...item,
        daysRemaining: Math.max(0, Math.ceil((item.expiresAt.getTime() - now) / (24 * 60 * 60 * 1000))),
      })),
    });
  };

  private restoreItem = async (req: Request, res: Response): Promise<void> => {
    await trashService.purgeExpired();
    const item = await prisma.trashItem.findUnique({ where: { id: req.params.id } });
    if (!item) {
      res.status(404).json({ error: "Trash item not found or already expired" });
      return;
    }

    const data = item.payload as Record<string, unknown>;

    try {
      switch (item.entityType) {
        case "contact":
          await prisma.contactInfo.create({
            data: {
              email: String(data.email),
              phone: String(data.phone),
              address: String(data.address),
              isActive: Boolean(data.isActive ?? true),
            },
          });
          break;
        case "social":
          await prisma.socialIcon.create({
            data: {
              platformName: String(data.platformName),
              url: String(data.url),
              iconUrl: data.iconUrl ? String(data.iconUrl) : null,
              displayOrder: Number(data.displayOrder ?? 0),
              isActive: Boolean(data.isActive ?? true),
            },
          });
          break;
        case "payment_qr":
          await prisma.paymentQr.create({
            data: {
              method: data.method as "ESEWA" | "KHALTI" | "BANK_TRANSFER" | "MOBILE_BANKING" | "COD",
              qrImageUrl: String(data.qrImageUrl),
              displayOrder: Number(data.displayOrder ?? 0),
              isActive: Boolean(data.isActive ?? true),
            },
          });
          break;
        case "policy":
          await prisma.supportPolicy.create({
            data: {
              title: String(data.title),
              slug: String(data.slug),
              category: data.category as "RETURN" | "REFUND" | "WARRANTY" | "SHIPPING" | "PRIVACY" | "TERMS",
              displayOrder: String(data.displayOrder ?? "footer"),
              description: String(data.description),
              content: String(data.content),
              status: (data.status as "DRAFT" | "PUBLISHED" | "UNPUBLISHED") ?? "DRAFT",
            },
          });
          break;
        case "institute":
          await prisma.trustedInstitute.create({
            data: {
              name: String(data.name),
              logoUrl: data.logoUrl ? String(data.logoUrl) : null,
              websiteUrl: data.websiteUrl ? String(data.websiteUrl) : null,
              displayOrder: Number(data.displayOrder ?? 0),
              isActive: Boolean(data.isActive ?? true),
            },
          });
          break;
        case "category":
          await prisma.category.create({
            data: {
              name: String(data.name),
              slug: String(data.slug),
              description: data.description ? String(data.description) : null,
              iconUrl: data.iconUrl ? String(data.iconUrl) : null,
              displayOrder: Number(data.displayOrder ?? 0),
              isActive: Boolean(data.isActive ?? true),
            },
          });
          break;
        case "product":
          await prisma.product.create({
            data: {
              categoryId: String(data.categoryId),
              name: String(data.name),
              slug: String(data.slug),
              sku: data.sku ? String(data.sku) : null,
              type: (data.type as "COMPONENT" | "KIT" | "PROJECT") ?? "COMPONENT",
              shortDescription: data.shortDescription ? String(data.shortDescription) : null,
              description: data.description ? String(data.description) : null,
              price: Number(data.price),
              discountPercent: Number(data.discountPercent ?? 0),
              stockQuantity: Number(data.stockQuantity ?? 0),
              isBestseller: Boolean(data.isBestseller ?? false),
              isNew: Boolean(data.isNew ?? false),
              isPopular: Boolean(data.isPopular ?? false),
              isActive: Boolean(data.isActive ?? true),
            },
          });
          break;
        default:
          res.status(400).json({ error: `Unsupported trash entity type: ${item.entityType}` });
          return;
      }

      await prisma.trashItem.delete({ where: { id: item.id } });
      res.json({ ok: true, restored: item.label });
    } catch {
      res.status(409).json({
        error: `Could not restore "${item.label}". An item with the same name or slug may already exist.`,
      });
    }
  };

  private deletePermanently = async (req: Request, res: Response): Promise<void> => {
    const deleted = await prisma.trashItem.deleteMany({ where: { id: req.params.id } });
    if (deleted.count === 0) {
      res.status(404).json({ error: "Trash item not found" });
      return;
    }
    res.json({ ok: true, permanentlyDeleted: true });
  };
}

export const trashController = new TrashController();
export default trashController.router;
