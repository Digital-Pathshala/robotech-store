import { Router, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authService } from "../lib/auth.js";
import { mailerService } from "../lib/mailer.js";

export class UserController {
  public readonly router = Router();

  private readonly createCustomerSchema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    password: z.string().min(8).max(100),
    phone: z.string().optional(),
    address: z.string().optional(),
    school: z.string().optional(),
  });

  private readonly updateCustomerSchema = z.object({
    fullName: z.string().min(2).max(120).optional(),
    email: z.string().email().optional(),
    phone: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
    school: z.string().nullable().optional(),
  });

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.get("/", authService.requireAdmin, this.listCustomers);
    this.router.post("/", authService.requireAdmin, this.createCustomer);
    this.router.patch("/:id", authService.requireAdmin, this.updateCustomer);
    this.router.delete("/:id", authService.requireAdmin, this.deleteCustomer);
  }

  private listCustomers = async (_req: Request, res: Response): Promise<void> => {
    const users = await prisma.user.findMany({
      where: { role: "CUSTOMER" },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        address: true,
        school: true,
        avatarUrl: true,
        createdAt: true,
        cart: {
          select: { _count: { select: { items: true } } },
        },
        orders: {
          where: { status: { not: "CANCELLED" } },
          select: { grandTotal: true },
        },
        _count: {
          select: { orders: true, inquiries: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({
      users: users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        address: u.address,
        school: u.school,
        avatarUrl: u.avatarUrl,
        createdAt: u.createdAt,
        _count: u._count,
        totalCarts: u.cart?._count.items ?? 0,
        totalPayments: u.orders.reduce((sum, o) => sum + Number(o.grandTotal), 0),
      })),
    });
  };

  private createCustomer = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.createCustomerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: "Email is already registered" });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.user.create({
      data: {
        fullName: parsed.data.fullName,
        email,
        passwordHash,
        phone: parsed.data.phone,
        address: parsed.data.address,
        school: parsed.data.school,
        role: "CUSTOMER",
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        address: true,
        school: true,
        role: true,
        createdAt: true,
      },
    });
    const emailResult = await mailerService.sendWelcomeCredentialsEmail({
      to: user.email,
      fullName: user.fullName,
      password: parsed.data.password,
    });

    res.status(201).json({
      user,
      emailSent: emailResult.sent,
      emailNote: emailResult.note,
    });
  };

  private updateCustomer = async (req: Request, res: Response): Promise<void> => {
    const parsed = this.updateCustomerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.role !== "CUSTOMER") {
      res.status(404).json({ error: "Customer not found" });
      return;
    }

    if (parsed.data.email && parsed.data.email.toLowerCase() !== existing.email) {
      const conflict = await prisma.user.findUnique({
        where: { email: parsed.data.email.toLowerCase() },
      });
      if (conflict) {
        res.status(409).json({ error: "Email is already in use by another account" });
        return;
      }
    }

    const user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.fullName !== undefined ? { fullName: parsed.data.fullName } : {}),
        ...(parsed.data.email !== undefined ? { email: parsed.data.email.toLowerCase() } : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
        ...(parsed.data.school !== undefined ? { school: parsed.data.school } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        address: true,
        school: true,
        createdAt: true,
        _count: {
          select: { orders: true, inquiries: true },
        },
      },
    });

    res.json({ user });
  };

  private deleteCustomer = async (req: Request, res: Response): Promise<void> => {
    const existing = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { orders: true } } },
    });
    if (!existing || existing.role !== "CUSTOMER") {
      res.status(404).json({ error: "Customer not found" });
      return;
    }
    if (existing._count.orders > 0) {
      res.status(409).json({
        error: "Cannot delete a customer who has existing orders.",
      });
      return;
    }

    await prisma.user.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  };
}

export const userController = new UserController();
export default userController.router;
