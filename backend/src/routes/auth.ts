import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { authService, type AuthedRequest } from "../lib/auth.js";
import { captchaService } from "../lib/captcha.js";
import { addressService, AddressService } from "../lib/addresses.js";

export class AuthController {
  public readonly router = Router();

  private readonly registerSchema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    password: z.string().min(8).max(100),
    phone: z.string().optional(),
    address: z.string().optional(),
    school: z.string().optional(),
    discoverySource: z.array(z.string()).optional(),
  });

  private readonly loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
    challengeId: z.string().optional(),
    challengeAnswer: z.string().optional(),
  });

  private readonly savedAddressesSchema = z.object({
    addresses: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(40),
          address: z.string().trim().min(3).max(300),
        })
      )
      .max(AddressService.MAX_SAVED_ADDRESSES),
  });

  constructor() {
    this.registerRoutes();
  }

  private registerRoutes(): void {
    this.router.post("/register", this.register);
    this.router.post("/login", this.login);
    this.router.get("/me", authService.requireAuth, this.getMe);
    this.router.patch("/me/addresses", authService.requireAuth, this.updateMyAddresses);
  }

  private register = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.registerSchema.safeParse(req.body);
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
        discoverySource: parsed.data.discoverySource ?? [],
        role: "CUSTOMER",
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        discoverySource: true,
      },
    });

    const token = authService.signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });

    res.status(201).json({ token, user });
  };

  private login = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const security = await prisma.authSecurityState.findUnique({ where: { email } });

    if (security && captchaService.shouldRequireCaptcha(security.failedAttempts)) {
      if (!parsed.data.challengeId || !parsed.data.challengeAnswer) {
        const quiz = captchaService.pickRandomQuiz();
        const challenge = await prisma.proofChallenge.create({
          data: {
            email,
            question: quiz.question,
            options: quiz.options,
            answer: quiz.answer,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          },
        });
        res.status(429).json({
          error: "Multiple login attempts detected. Please complete the verification quiz.",
          requiresCaptcha: true,
          challenge: {
            id: challenge.id,
            question: challenge.question,
            options: challenge.options,
          },
        });
        return;
      }

      const challenge = await prisma.proofChallenge.findUnique({
        where: { id: parsed.data.challengeId },
      });

      if (
        !challenge ||
        challenge.email !== email ||
        challenge.used ||
        challenge.expiresAt < new Date() ||
        !captchaService.verifyQuizAnswer(challenge.answer, parsed.data.challengeAnswer)
      ) {
        const quiz = captchaService.pickRandomQuiz();
        const nextChallenge = await prisma.proofChallenge.create({
          data: {
            email,
            question: quiz.question,
            options: quiz.options,
            answer: quiz.answer,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          },
        });
        res.status(400).json({
          error: "Quiz verification failed. Please try again.",
          requiresCaptcha: true,
          challenge: {
            id: nextChallenge.id,
            question: nextChallenge.question,
            options: nextChallenge.options,
          },
        });
        return;
      }

      await prisma.proofChallenge.update({
        where: { id: challenge.id },
        data: { used: true },
      });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const passwordValid = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;

    if (!user || !passwordValid) {
      const failedAttempts = (security?.failedAttempts ?? 0) + 1;
      const requiresCaptcha = captchaService.shouldRequireCaptcha(failedAttempts);

      await prisma.authSecurityState.upsert({
        where: { email },
        update: {
          failedAttempts,
          requiresCaptcha,
          lastAttemptAt: new Date(),
        },
        create: {
          email,
          failedAttempts,
          requiresCaptcha,
          lastAttemptAt: new Date(),
        },
      });

      if (requiresCaptcha) {
        const quiz = captchaService.pickRandomQuiz();
        const challenge = await prisma.proofChallenge.create({
          data: {
            email,
            question: quiz.question,
            options: quiz.options,
            answer: quiz.answer,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          },
        });
        res.status(401).json({
          error: "Invalid email or password",
          requiresCaptcha: true,
          challenge: {
            id: challenge.id,
            question: challenge.question,
            options: challenge.options,
          },
        });
        return;
      }

      res.status(401).json({ error: "Invalid email or password", requiresCaptcha: false });
      return;
    }

    if (security) {
      await prisma.authSecurityState.update({
        where: { email },
        data: { failedAttempts: 0, requiresCaptcha: false, lockedUntil: null },
      });
    }

    const token = authService.signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        address: user.address,
        school: user.school,
        discoverySource: user.discoverySource,
      },
    });
  };

  private getMe = async (req: AuthedRequest, res: Response): Promise<void> => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        phone: true,
        address: true,
        school: true,
        avatarUrl: true,
        discoverySource: true,
        createdAt: true,
        cart: {
          select: {
            _count: { select: { items: true } },
          },
        },
        orders: {
          where: { status: { not: "CANCELLED" } },
          select: { grandTotal: true },
        },
        _count: {
          select: {
            orders: true,
            inquiries: true,
            payments: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const totalCarts = user.cart?._count.items ?? 0;
    const totalPayments = user.orders.reduce((sum, o) => sum + Number(o.grandTotal), 0);

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        address: user.address,
        school: user.school,
        avatarUrl: user.avatarUrl,
        discoverySource: user.discoverySource,
        createdAt: user.createdAt,
        _count: user._count,
        totalCarts,
        totalPayments,
        savedAddresses: addressService.parseSavedAddresses(user.address),
      },
    });
  };

  private updateMyAddresses = async (req: AuthedRequest, res: Response): Promise<void> => {
    const parsed = this.savedAddressesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: `Please enter valid addresses (maximum ${AddressService.MAX_SAVED_ADDRESSES} saved addresses allowed).`,
        details: parsed.error.flatten(),
      });
      return;
    }

    const serialized = addressService.serializeSavedAddresses(parsed.data.addresses);
    const updated = await prisma.user.update({
      where: { id: req.user!.sub },
      data: { address: serialized },
      select: { id: true, address: true },
    });

    res.json({
      ok: true,
      savedAddresses: addressService.parseSavedAddresses(updated.address),
    });
  };
}

export const authController = new AuthController();
export default authController.router;
