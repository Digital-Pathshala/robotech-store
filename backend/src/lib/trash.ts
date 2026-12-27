import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";

export type TrashEntityType =
  | "contact"
  | "social"
  | "payment_qr"
  | "policy"
  | "institute"
  | "category"
  | "product";

export class TrashService {
  public static readonly RETENTION_DAYS = 30;

  public computeExpiry(from: Date = new Date()): Date {
    return new Date(from.getTime() + TrashService.RETENTION_DAYS * 24 * 60 * 60 * 1000);
  }

  public async moveToTrash(params: {
    entityType: TrashEntityType;
    entityId: string;
    label: string;
    payload: Prisma.InputJsonValue;
  }) {
    return prisma.trashItem.create({
      data: {
        entityType: params.entityType,
        entityId: params.entityId,
        label: params.label,
        payload: params.payload,
        expiresAt: this.computeExpiry(),
      },
    });
  }

  public async purgeExpired() {
    return prisma.trashItem.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }
}

export const trashService = new TrashService();
export const TRASH_RETENTION_DAYS = TrashService.RETENTION_DAYS;
