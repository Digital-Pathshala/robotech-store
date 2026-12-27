export interface BulkTier {
  minQty: number;
  maxQty: number | null;
  unitPrice: number;
}

export interface PricedItemInput {
  productId: string;
  productName: string;
  unitPrice: number;
  discountPercent: number;
  quantity: number;
  bulkTiers?: BulkTier[];
}

export interface LineCalculation {
  productId: string;
  productName: string;
  quantity: number;
  effectiveUnitPrice: number;
  discountPercent: number;
  grossTotal: number;
  discountAmount: number;
  lineTotal: number;
}

export interface OrderCalculationResult {
  items: LineCalculation[];
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  vatAmount: number;
  grandTotal: number;
}

export class PricingService {
  private roundMoney(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  public resolveUnitPrice(basePrice: number, quantity: number, bulkTiers?: BulkTier[]): number {
    if (!bulkTiers || bulkTiers.length === 0) return basePrice;

    const matched = bulkTiers
      .filter((tier) => quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty))
      .sort((a, b) => b.minQty - a.minQty)[0];

    return matched ? matched.unitPrice : basePrice;
  }

  public calculateLineItem(item: PricedItemInput): LineCalculation {
    if (item.quantity <= 0 || !Number.isInteger(item.quantity)) {
      throw new Error(`Invalid quantity for ${item.productName}`);
    }
    if (item.unitPrice < 0) {
      throw new Error(`Invalid unit price for ${item.productName}`);
    }
    const discountPercent = Math.min(100, Math.max(0, item.discountPercent));
    const effectiveUnitPrice = this.resolveUnitPrice(item.unitPrice, item.quantity, item.bulkTiers);
    const grossTotal = this.roundMoney(effectiveUnitPrice * item.quantity);
    const discountAmount = this.roundMoney((grossTotal * discountPercent) / 100);
    const lineTotal = this.roundMoney(grossTotal - discountAmount);

    return {
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      effectiveUnitPrice: this.roundMoney(effectiveUnitPrice),
      discountPercent: this.roundMoney(discountPercent),
      grossTotal,
      discountAmount,
      lineTotal,
    };
  }

  public calculateOrderTotals(
    items: PricedItemInput[],
    options?: { deliveryCharge?: number; vatPercent?: number }
  ): OrderCalculationResult {
    const lines = items.map((item) => this.calculateLineItem(item));
    const subtotal = this.roundMoney(lines.reduce((sum, l) => sum + l.grossTotal, 0));
    const discountTotal = this.roundMoney(lines.reduce((sum, l) => sum + l.discountAmount, 0));
    const deliveryCharge = this.roundMoney(Math.max(0, options?.deliveryCharge ?? 0));
    const taxableBase = this.roundMoney(subtotal - discountTotal);
    const vatPercent = Math.max(0, options?.vatPercent ?? 0);
    const vatAmount = this.roundMoney((taxableBase * vatPercent) / 100);
    const grandTotal = this.roundMoney(taxableBase + deliveryCharge + vatAmount);

    return {
      items: lines,
      subtotal,
      discountTotal,
      deliveryCharge,
      vatAmount,
      grandTotal,
    };
  }
}

export const pricingService = new PricingService();
