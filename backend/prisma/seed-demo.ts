import "dotenv/config";
import bcrypt from "bcryptjs";
import { PaymentMethod, PrismaClient, ProductType } from "@prisma/client";

/**
 * DEMO seed script for LOCAL / DEV databases ONLY.
 * Safety guard refuses remote/production DATABASE_URL unless --allow-remote is passed.
 */
class DemoSeeder {
  private readonly prisma = new PrismaClient();

  private assertLocalDatabase(): void {
    const dbUrl = process.env.DATABASE_URL || "";
    const allowRemote = process.argv.includes("--allow-remote");
    const isLocal = /localhost|127\.0\.0\.1|::1/i.test(dbUrl);

    if (!isLocal && !allowRemote) {
      throw new Error(
        "Refusing to run demo seed against a non-local DATABASE_URL. Run on a local DB or pass --allow-remote explicitly."
      );
    }
  }

  public async run(): Promise<void> {
    this.assertLocalDatabase();
    try {
      const passwordHash = await bcrypt.hash("Demo@1234", 10);

      const user = await this.prisma.user.upsert({
        where: { email: "demo.customer@example.com" },
        update: {},
        create: {
          email: "demo.customer@example.com",
          passwordHash,
          fullName: "DEMO Aayush Pradhan",
          role: "CUSTOMER",
          phone: "9800000000",
          address: "Itahari-2, Sunsari",
          school: "DEMO Awareness Secondary School",
          createdAt: new Date("2026-11-01T00:00:00.000Z"),
        },
      });

      const category = await this.prisma.category.upsert({
        where: { slug: "demo-robotics-kits" },
        update: { name: "Robotics Kits" },
        create: {
          name: "Robotics Kits",
          slug: "demo-robotics-kits",
          displayOrder: 99,
        },
      });

      const product = await this.prisma.product.upsert({
        where: { slug: "demo-arduino-robot-123" },
        update: {},
        create: {
          categoryId: category.id,
          name: "DEMO Arduino Robot 123",
          slug: "demo-arduino-robot-123",
          sku: "DEMO-ARD-123",
          type: ProductType.KIT,
          shortDescription: "DEMO beginner Arduino robotics kit with sensors, motor driver, and chassis.",
          description: "DEMO beginner Arduino robotics kit with sensors, motor driver, and chassis.",
          price: 4000,
          discountPercent: 0,
          stockQuantity: 25,
          media: {
            create: [1, 2, 3, 4, 5].map((n) => ({
              url: "/logo-robotech.webp",
              altText: `DEMO Arduino Robot 123 view ${n}`,
              sortOrder: n - 1,
              isPrimary: n === 1,
            })),
          },
        },
      });

      // Order A: #DEMO-2342 (Delivered, ordered 2026-12-06)
      await this.prisma.order.upsert({
        where: { orderNumber: "DEMO-2342" },
        update: {},
        create: {
          orderNumber: "DEMO-2342",
          userId: user.id,
          status: "DELIVERED",
          paymentMethod: PaymentMethod.ESEWA,
          customerName: user.fullName,
          customerEmail: user.email,
          customerPhone: "9800000000",
          addressLine: "Itahari-2, Sunsari",
          subtotal: 12000,
          discountTotal: 200,
          deliveryCharge: 0,
          vatAmount: 0,
          grandTotal: 11800,
          createdAt: new Date("2026-12-06T09:00:00.000Z"),
          items: {
            create: {
              productId: product.id,
              productName: product.name,
              unitPrice: 4000,
              discountPercent: 0,
              quantity: 3,
              lineTotal: 12000,
            },
          },
          payments: {
            create: {
              userId: user.id,
              method: PaymentMethod.ESEWA,
              amount: 11800,
              status: "PAID",
              paidAt: new Date("2026-12-06T09:05:00.000Z"),
            },
          },
          invoice: {
            create: { invoiceNumber: "INV-DEMO-2342" },
          },
        },
      });

      // Order B: #DEMO-2343 (Pending, created NOW to test the 1-hour edit/delete window)
      await this.prisma.order.upsert({
        where: { orderNumber: "DEMO-2343" },
        update: {},
        create: {
          orderNumber: "DEMO-2343",
          userId: user.id,
          status: "PENDING",
          paymentMethod: PaymentMethod.COD,
          customerName: user.fullName,
          customerEmail: user.email,
          customerPhone: "9800000000",
          addressLine: "Itahari-2, Sunsari",
          subtotal: 12000,
          discountTotal: 200,
          deliveryCharge: 0,
          vatAmount: 0,
          grandTotal: 11800,
          createdAt: new Date(),
          items: {
            create: {
              productId: product.id,
              productName: product.name,
              unitPrice: 4000,
              discountPercent: 0,
              quantity: 3,
              lineTotal: 12000,
            },
          },
          payments: {
            create: {
              userId: user.id,
              method: PaymentMethod.COD,
              amount: 11800,
              status: "PENDING",
            },
          },
          invoice: {
            create: { invoiceNumber: "INV-DEMO-2343" },
          },
        },
      });

      // Cart item dated 2026-11-26
      const cart = await this.prisma.cart.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      });

      await this.prisma.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId: product.id } },
        update: { quantity: 3 },
        create: {
          cartId: cart.id,
          productId: product.id,
          quantity: 3,
          createdAt: new Date("2026-11-26T10:00:00.000Z"),
        },
      });

      // Service inquiry dated 2026-11-06
      const existingInquiry = await this.prisma.serviceInquiry.findFirst({
        where: { contactName: "DEMO Product quality", userId: user.id },
      });
      if (!existingInquiry) {
        await this.prisma.serviceInquiry.create({
          data: {
            userId: user.id,
            contactName: "DEMO Product quality",
            email: user.email,
            phone: "9800000000",
            serviceName: "Robotics",
            message: "Product quality is weak and delivery was late",
            status: "PENDING",
            createdAt: new Date("2026-11-06T12:00:00.000Z"),
          },
        });
      }

      console.log("DEMO seed completed (demo.customer@example.com / Demo@1234).");
    } finally {
      await this.prisma.$disconnect();
    }
  }
}

void new DemoSeeder().run().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
