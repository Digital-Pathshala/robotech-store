export interface InvoiceLine {
  productName: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
}

export interface InvoiceData {
  orderNumber: string;
  invoiceNumber?: string;
  createdAt: string;
  status: string;
  paymentMethod: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  vatAmount: number;
  grandTotal: number;
  items: InvoiceLine[];
}

export class InvoiceService {
  public csvEscape(value: string | number): string {
    let text = String(value ?? "");
    // Prevent CSV formula injection when opened in Excel/Sheets
    if (/^[=+\-@\t\r]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
  }

  public buildOrderInvoiceCsv(invoice: InvoiceData): string {
    const rows: (string | number)[][] = [
      ["Robotech-Store Invoice"],
      ["Order No", invoice.orderNumber],
      ["Invoice No", invoice.invoiceNumber || "-"],
      ["Date", invoice.createdAt],
      ["Status", invoice.status],
      ["Payment Method", invoice.paymentMethod],
      ["Customer Name", invoice.customerName],
      ["Email", invoice.customerEmail],
      ["Phone", invoice.customerPhone],
      ["Address", invoice.addressLine],
      [],
      ["Product", "Qty", "Unit Price (Rs)", "Discount (%)", "Line Total (Rs)"],
      ...invoice.items.map((item) => [
        item.productName,
        item.quantity,
        item.unitPrice,
        item.discountPercent,
        item.lineTotal,
      ]),
      [],
      ["Subtotal (Rs)", invoice.subtotal],
      ["Discount (Rs)", invoice.discountTotal],
      ["Delivery Charge (Rs)", invoice.deliveryCharge],
      ["VAT (Rs)", invoice.vatAmount],
      ["Grand Total (Rs)", invoice.grandTotal],
    ];

    return rows.map((row) => row.map((cell) => this.csvEscape(cell)).join(",")).join("\n");
  }
}

export const invoiceService = new InvoiceService();
