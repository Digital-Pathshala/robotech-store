import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authService, type AuthedRequest } from "../lib/auth.js";
import { trashService } from "../lib/trash.js";

export class CmsController {
  public readonly router = Router();

  private readonly contactSchema = z.object({
    email: z.string().email(),
    phone: z.string().min(7),
    address: z.string().min(3),
    isActive: z.boolean().default(true),
  });

  private readonly socialSchema = z.object({
    platformName: z.string().min(2).max(80),
    url: z.string().url(),
    iconUrl: z.string().optional(),
    displayOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  });

  private readonly paymentQrSchema = z.object({
    method: z.enum(["ESEWA", "KHALTI", "BANK_TRANSFER", "MOBILE_BANKING", "COD"]),
    qrImageUrl: z.string().min(1),
    displayOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  });

  private readonly policySchema = z.object({
    title: z.string().min(2),
    slug: z.string().min(2),
    category: z.enum(["RETURN", "REFUND", "WARRANTY", "SHIPPING", "PRIVACY", "TERMS"]),
    displayOrder: z.string().default("footer"),
    description: z.string().min(2),
    content: z.string().min(2),
    status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED"]).default("DRAFT"),
  });

  private readonly instituteSchema = z.object({
    name: z.string().min(2).max(160),
    logoUrl: z.string().optional(),
    websiteUrl: z.string().url().optional(),
    displayOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  });

  private readonly basicContentSchema = z.object({
    key: z.string().min(2).max(80),
    value: z.string().min(1),
  });

  private readonly inquiryCreateSchema = z.object({
    contactName: z.string().min(2),
    email: z.string().email(),
    phone: z.string().min(7),
    serviceName: z.string().min(2),
    message: z.string().min(5),
  });

  private readonly inquiryPatchSchema = z.object({
    status: z.enum(["PENDING", "IN_PROGRESS", "RESOLVED", "CANCELLED"]),
    adminRemarks: z.string().optional(),
  });

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.get("/cms/overview", this.getOverview);

    this.router.post("/inquiries", authService.optionalAuth, this.createInquiry);
    this.router.get("/inquiries/mine", authService.requireAuth, this.listMyInquiries);
    this.router.patch("/inquiries/mine/:id", authService.requireAuth, this.updateMyInquiry);
    this.router.delete("/inquiries/mine/:id", authService.requireAuth, this.deleteMyInquiry);
    this.router.get("/inquiries", authService.requireAdmin, this.listInquiries);
    this.router.patch("/inquiries/:id", authService.requireAdmin, this.updateInquiry);

    this.router.get("/admin/stats", authService.requireAdmin, this.getAdminStats);

    this.router.post("/cms/contacts", authService.requireAdmin, this.createContact);
    this.router.patch("/cms/contacts/:id", authService.requireAdmin, this.updateContact);
    this.router.delete("/cms/contacts/:id", authService.requireAdmin, this.deleteContact);

    this.router.post("/cms/social", authService.requireAdmin, this.createSocial);
    this.router.patch("/cms/social/:id", authService.requireAdmin, this.updateSocial);
    this.router.delete("/cms/social/:id", authService.requireAdmin, this.deleteSocial);

    this.router.post("/cms/payment-qrs", authService.requireAdmin, this.createPaymentQr);
    this.router.patch("/cms/payment-qrs/:id", authService.requireAdmin, this.updatePaymentQr);
    this.router.delete("/cms/payment-qrs/:id", authService.requireAdmin, this.deletePaymentQr);

    this.router.post("/cms/policies", authService.requireAdmin, this.createPolicy);
    this.router.patch("/cms/policies/:id", authService.requireAdmin, this.updatePolicy);
    this.router.delete("/cms/policies/:id", authService.requireAdmin, this.deletePolicy);

    this.router.post("/cms/trusted-institutes", authService.requireAdmin, this.createInstitute);
    this.router.patch("/cms/trusted-institutes/:id", authService.requireAdmin, this.updateInstitute);
    this.router.delete("/cms/trusted-institutes/:id", authService.requireAdmin, this.deleteInstitute);

    this.router.put("/cms/basic-content", authService.requireAdmin, this.upsertBasicContent);
  }

  private getOverview = async (_req: Request, res: Response): Promise<void> => {
    const [contacts, socialIcons, paymentQrs, policies, institutes, services, basicContent] =
      await Promise.all([
        prisma.contactInfo.findMany({ orderBy: { createdAt: "desc" } }),
        prisma.socialIcon.findMany({ orderBy: { displayOrder: "asc" } }),
        prisma.paymentQr.findMany({ orderBy: { displayOrder: "asc" } }),
        prisma.supportPolicy.findMany({ orderBy: { createdAt: "asc" } }),
        prisma.trustedInstitute.findMany({ orderBy: { displayOrder: "asc" } }),
        prisma.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
        prisma.basicContent.findMany({ orderBy: { key: "asc" } }),
      ]);

    res.json({ contacts, socialIcons, paymentQrs, policies, institutes, services, basicContent });
  };

  private createInquiry = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.inquiryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const inquiry = await prisma.serviceInquiry.create({
      data: { ...parsed.data, userId: req.user?.sub },
    });
    res.status(201).json({ inquiry });
  };

  private listMyInquiries = async (req: AuthedRequest, res: Response): Promise<void> => {
    const inquiries = await prisma.serviceInquiry.findMany({
      where: {
        OR: [{ userId: req.user!.sub }, { email: req.user!.email }],
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ inquiries });
  };

  private updateMyInquiry = async (req: AuthedRequest, res: Response): Promise<void> => {
    const schema = z.object({
      contactName: z.string().min(2).max(120).optional(),
      phone: z.string().min(7).max(40).optional(),
      serviceName: z.string().min(2).max(120).optional(),
      message: z.string().min(5).max(2000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.serviceInquiry.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Inquiry not found" });
      return;
    }

    const isOwner = existing.userId === req.user!.sub || existing.email === req.user!.email;
    if (!isOwner && req.user!.role !== "ADMIN") {
      res.status(403).json({ error: "You can only edit your own inquiries." });
      return;
    }

    const inquiry = await prisma.serviceInquiry.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    res.json({ inquiry });
  };

  private deleteMyInquiry = async (req: AuthedRequest, res: Response): Promise<void> => {
    const existing = await prisma.serviceInquiry.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Inquiry not found" });
      return;
    }

    const isOwner = existing.userId === req.user!.sub || existing.email === req.user!.email;
    if (!isOwner && req.user!.role !== "ADMIN") {
      res.status(403).json({ error: "You can only delete your own inquiries." });
      return;
    }

    await prisma.serviceInquiry.delete({ where: { id: existing.id } });
    res.json({ ok: true, deleted: true });
  };

  private getAdminStats = async (_req: Request, res: Response): Promise<void> => {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      customers,
      customersThisWeek,
      orders,
      pendingOrders,
      confirmedOrders,
      pendingInquiries,
      totalInquiries,
      products,
      activeProducts,
      categories,
      institutes,
      paidPayments,
      revenueAgg,
      recentOrders,
      recentInquiries,
      categoriesWithCounts,
      orderGroups,
      inquiryGroups,
      allCustomersWithOrders,
      topProducts,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.user.count({ where: { role: "CUSTOMER", createdAt: { gte: weekAgo } } }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({ where: { status: { in: ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] } } }),
      prisma.serviceInquiry.count({ where: { status: "PENDING" } }),
      prisma.serviceInquiry.count(),
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.category.count({ where: { isActive: true } }),
      prisma.trustedInstitute.count({ where: { isActive: true } }),
      prisma.payment.count({ where: { status: "PAID" } }),
      prisma.order.aggregate({
        where: { status: { not: "CANCELLED" } },
        _sum: { grandTotal: true },
      }),
      prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: { items: true },
      }),
      prisma.serviceInquiry.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
      }),
      prisma.category.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          _count: { select: { products: true } },
        },
        orderBy: { displayOrder: "asc" },
      }),
      prisma.order.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.serviceInquiry.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.user.findMany({
        where: { role: "CUSTOMER" },
        select: {
          id: true,
          fullName: true,
          school: true,
          _count: { select: { orders: true } },
        },
        orderBy: { orders: { _count: "desc" } },
        take: 10,
      }),
      prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          type: true,
          stockQuantity: true,
          price: true,
          _count: { select: { orderItems: true } },
        },
        orderBy: { stockQuantity: "desc" },
        take: 6,
      }),
    ]);

    res.json({
      customers,
      customersThisWeek,
      orders,
      pendingOrders,
      confirmedOrders,
      pendingInquiries,
      totalInquiries,
      products,
      activeProducts,
      categories,
      institutes,
      paidPayments,
      revenue: Number(revenueAgg._sum.grandTotal ?? 0),
      recentOrders,
      recentInquiries,
      categoryBreakdown: categoriesWithCounts.map((c) => ({
        id: c.id,
        name: c.name,
        count: c._count.products,
      })),
      orderStatusCounts: orderGroups.map((g) => ({ status: g.status, count: g._count._all })),
      inquiryStatusCounts: inquiryGroups.map((g) => ({ status: g.status, count: g._count._all })),
      topCustomers: allCustomersWithOrders.map((u) => ({
        id: u.id,
        name: u.fullName,
        school: u.school || "Individual",
        orders: u._count.orders,
      })),
      topProducts: topProducts.map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        stock: p.stockQuantity,
        price: Number(p.price),
        orders: p._count.orderItems,
      })),
    });
  };

  private listInquiries = async (_req: Request, res: Response): Promise<void> => {
    const inquiries = await prisma.serviceInquiry.findMany({ orderBy: { createdAt: "desc" } });
    res.json({ inquiries });
  };

  private updateInquiry = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.inquiryPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const updated = await prisma.serviceInquiry.updateMany({
      where: { id: req.params.id },
      data: parsed.data,
    });
    if (updated.count === 0) {
      res.status(404).json({ error: "Inquiry not found" });
      return;
    }
    const inquiry = await prisma.serviceInquiry.findUnique({ where: { id: req.params.id } });
    res.json({ inquiry });
  };

  private createContact = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const contact = await prisma.contactInfo.create({ data: parsed.data });
    res.status(201).json({ contact });
  };

  private updateContact = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.contactSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const updated = await prisma.contactInfo.updateMany({ where: { id: req.params.id }, data: parsed.data });
    if (updated.count === 0) {
      res.status(404).json({ error: "Contact not found" });
      return;
    }
    const contact = await prisma.contactInfo.findUnique({ where: { id: req.params.id } });
    res.json({ contact });
  };

  private deleteContact = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.contactInfo.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Contact not found" });
      return;
    }
    await trashService.moveToTrash({
      entityType: "contact",
      entityId: existing.id,
      label: existing.email,
      payload: {
        email: existing.email,
        phone: existing.phone,
        address: existing.address,
        isActive: existing.isActive,
      },
    });
    await prisma.contactInfo.delete({ where: { id: existing.id } });
    res.json({ ok: true, trashed: true });
  };

  private createSocial = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.socialSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const socialIcon = await prisma.socialIcon.create({ data: parsed.data });
    res.status(201).json({ socialIcon });
  };

  private updateSocial = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.socialSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const updated = await prisma.socialIcon.updateMany({ where: { id: req.params.id }, data: parsed.data });
    if (updated.count === 0) {
      res.status(404).json({ error: "Social icon not found" });
      return;
    }
    const socialIcon = await prisma.socialIcon.findUnique({ where: { id: req.params.id } });
    res.json({ socialIcon });
  };

  private deleteSocial = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.socialIcon.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Social icon not found" });
      return;
    }
    await trashService.moveToTrash({
      entityType: "social",
      entityId: existing.id,
      label: existing.platformName,
      payload: {
        platformName: existing.platformName,
        url: existing.url,
        iconUrl: existing.iconUrl,
        displayOrder: existing.displayOrder,
        isActive: existing.isActive,
      },
    });
    await prisma.socialIcon.delete({ where: { id: existing.id } });
    res.json({ ok: true, trashed: true });
  };

  private createPaymentQr = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.paymentQrSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const paymentQr = await prisma.paymentQr.create({ data: parsed.data });
    res.status(201).json({ paymentQr });
  };

  private updatePaymentQr = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.paymentQrSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const updated = await prisma.paymentQr.updateMany({ where: { id: req.params.id }, data: parsed.data });
    if (updated.count === 0) {
      res.status(404).json({ error: "Payment QR not found" });
      return;
    }
    const paymentQr = await prisma.paymentQr.findUnique({ where: { id: req.params.id } });
    res.json({ paymentQr });
  };

  private deletePaymentQr = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.paymentQr.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Payment QR not found" });
      return;
    }
    await trashService.moveToTrash({
      entityType: "payment_qr",
      entityId: existing.id,
      label: existing.method,
      payload: {
        method: existing.method,
        qrImageUrl: existing.qrImageUrl,
        displayOrder: existing.displayOrder,
        isActive: existing.isActive,
      },
    });
    await prisma.paymentQr.delete({ where: { id: existing.id } });
    res.json({ ok: true, trashed: true });
  };

  private createPolicy = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.policySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const policy = await prisma.supportPolicy.create({ data: parsed.data });
    res.status(201).json({ policy });
  };

  private updatePolicy = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.policySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const updated = await prisma.supportPolicy.updateMany({ where: { id: req.params.id }, data: parsed.data });
    if (updated.count === 0) {
      res.status(404).json({ error: "Policy not found" });
      return;
    }
    const policy = await prisma.supportPolicy.findUnique({ where: { id: req.params.id } });
    res.json({ policy });
  };

  private deletePolicy = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.supportPolicy.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Policy not found" });
      return;
    }
    await trashService.moveToTrash({
      entityType: "policy",
      entityId: existing.id,
      label: existing.title,
      payload: {
        title: existing.title,
        slug: existing.slug,
        category: existing.category,
        displayOrder: existing.displayOrder,
        description: existing.description,
        content: existing.content,
        status: existing.status,
      },
    });
    await prisma.supportPolicy.delete({ where: { id: existing.id } });
    res.json({ ok: true, trashed: true });
  };

  private createInstitute = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.instituteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const institute = await prisma.trustedInstitute.create({ data: parsed.data });
    res.status(201).json({ institute });
  };

  private updateInstitute = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.instituteSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const updated = await prisma.trustedInstitute.updateMany({ where: { id: req.params.id }, data: parsed.data });
    if (updated.count === 0) {
      res.status(404).json({ error: "Institute not found" });
      return;
    }
    const institute = await prisma.trustedInstitute.findUnique({ where: { id: req.params.id } });
    res.json({ institute });
  };

  private deleteInstitute = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.trustedInstitute.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: "Institute not found" });
      return;
    }
    await trashService.moveToTrash({
      entityType: "institute",
      entityId: existing.id,
      label: existing.name,
      payload: {
        name: existing.name,
        logoUrl: existing.logoUrl,
        websiteUrl: existing.websiteUrl,
        displayOrder: existing.displayOrder,
        isActive: existing.isActive,
      },
    });
    await prisma.trustedInstitute.delete({ where: { id: existing.id } });
    res.json({ ok: true, trashed: true });
  };

  private upsertBasicContent = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.basicContentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const item = await prisma.basicContent.upsert({
      where: { key: parsed.data.key },
      update: { value: parsed.data.value },
      create: parsed.data,
    });
    res.json({ item });
  };
}

export const cmsController = new CmsController();
export default cmsController.router;
