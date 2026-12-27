import "dotenv/config";
import { PrismaClient } from "@prisma/client";

/**
 * Removes all DEMO records created by prisma/seed-demo.ts.
 * Safety guard refuses remote/production DATABASE_URL unless --allow-remote is passed.
 */
class DemoCleanup {
  private readonly prisma = new PrismaClient();

  private assertLocalDatabase(): void {
    const dbUrl = process.env.DATABASE_URL || "";
    const allowRemote = process.argv.includes("--allow-remote");
    const isLocal = /localhost|127\.0\.0\.1|::1/i.test(dbUrl);

    if (!isLocal && !allowRemote) {
      throw new Error(
        "Refusing to run demo cleanup against a non-local DATABASE_URL. Run on a local DB or pass --allow-remote explicitly."
      );
    }
  }

  public async run(): Promise<void> {
    this.assertLocalDatabase();
    try {
      await this.prisma.order.deleteMany({
        where: { orderNumber: { startsWith: "DEMO-" } },
      });
      await this.prisma.serviceInquiry.deleteMany({
        where: { contactName: { startsWith: "DEMO" } },
      });
      await this.prisma.product.deleteMany({
        where: { slug: "demo-arduino-robot-123" },
      });
      await this.prisma.category.deleteMany({
        where: { slug: "demo-robotics-kits" },
      });
      await this.prisma.user.deleteMany({
        where: { email: "demo.customer@example.com" },
      });
      console.log("DEMO cleanup completed.");
    } finally {
      await this.prisma.$disconnect();
    }
  }
}

void new DemoCleanup().run().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
