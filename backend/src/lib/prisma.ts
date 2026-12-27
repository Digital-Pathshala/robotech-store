import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export class DatabaseService {
  public readonly client: PrismaClient;

  constructor() {
    this.client =
      globalForPrisma.prisma ??
      new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
      });

    if (process.env.NODE_ENV !== "production") {
      globalForPrisma.prisma = this.client;
    }
  }

  public async disconnect(): Promise<void> {
    await this.client.$disconnect();
  }
}

export const databaseService = new DatabaseService();
export const prisma = databaseService.client;
