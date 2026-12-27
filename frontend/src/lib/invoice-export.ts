export interface PrintableInvoiceOrder {
  orderNumber: string;
  invoiceNumber?: string;
  createdAt?: string;
  status: string;
  paymentMethod: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  addressLine?: string;
  subtotal?: number;
  discountTotal?: number;
  deliveryCharge?: number;
  vatAmount?: number;
  grandTotal: number;
  items: {
    productName: string;
    quantity: number;
    unitPrice?: number;
    discountPercent?: number;
    lineTotal?: number;
  }[];
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function downloadOrderCsv(order: PrintableInvoiceOrder) {
  const rows: unknown[][] = [
    ["Robotech-Store Invoice"],
    ["Order No", order.orderNumber],
    ["Invoice No", order.invoiceNumber || "-"],
    ["Date", order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "-"],
    ["Status", order.status],
    ["Payment Method", order.paymentMethod],
    ["Customer", order.customerName || "-"],
    ["Email", order.customerEmail || "-"],
    ["Phone", order.customerPhone || "-"],
    ["Address", order.addressLine || "-"],
    [],
    ["Product", "Qty", "Unit Price (Rs)", "Discount (%)", "Line Total (Rs)"],
    ...order.items.map((item) => [
      item.productName,
      item.quantity,
      item.unitPrice ?? "",
      item.discountPercent ?? 0,
      item.lineTotal ?? "",
    ]),
    [],
    ["Subtotal (Rs)", order.subtotal ?? order.grandTotal],
    ["Discount (Rs)", order.discountTotal ?? 0],
    ["Delivery Charge (Rs)", order.deliveryCharge ?? 0],
    ["VAT (Rs)", order.vatAmount ?? 0],
    ["Grand Total (Rs)", order.grandTotal],
  ];

  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `invoice-${order.orderNumber.replace(/[^a-zA-Z0-9_-]/g, "")}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function openPrintablePdfInvoice(order: PrintableInvoiceOrder) {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return;

  const itemRows = order.items
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.productName)}</td>
        <td style="text-align:center">${escapeHtml(item.quantity)}</td>
        <td style="text-align:right">Rs. ${escapeHtml(item.unitPrice ?? "-")}</td>
        <td style="text-align:right">${escapeHtml(item.discountPercent ?? 0)}%</td>
        <td style="text-align:right">Rs. ${escapeHtml(item.lineTotal ?? "-")}</td>
      </tr>`
    )
    .join("");

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0F172A; padding: 32px; }
    h1 { color: #2563EB; margin: 0 0 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border: 1px solid #CBD5E1; padding: 8px 10px; font-size: 13px; }
    th { background: #F8FAFC; text-align: left; }
    .meta { display: flex; justify-content: space-between; margin-top: 16px; font-size: 13px; }
    .totals { margin-top: 18px; width: 280px; margin-left: auto; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .grand { font-weight: bold; font-size: 15px; border-top: 2px solid #0F172A; padding-top: 6px; }
    .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #64748B; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:center;">
    <div>
      <h1>Robotech-Store</h1>
      <div style="font-size:12px;color:#475569;">Powered By RobotechNepal · Itahari-2, Sunsari</div>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:8px 14px;background:#2563EB;color:#fff;border:none;border-radius:8px;cursor:pointer;">Print / Save PDF</button>
  </div>
  <div class="meta">
    <div>
      <strong>Order No:</strong> ${escapeHtml(order.orderNumber)}<br/>
      <strong>Invoice No:</strong> ${escapeHtml(order.invoiceNumber || "-")}<br/>
      <strong>Status:</strong> ${escapeHtml(order.status)}<br/>
      <strong>Payment:</strong> ${escapeHtml(order.paymentMethod)}
    </div>
    <div style="text-align:right">
      <strong>Customer:</strong> ${escapeHtml(order.customerName || "-")}<br/>
      ${escapeHtml(order.customerEmail || "")}<br/>
      ${escapeHtml(order.customerPhone || "")}<br/>
      ${escapeHtml(order.addressLine || "")}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Product</th>
        <th style="text-align:center">Qty</th>
        <th style="text-align:right">Unit Price</th>
        <th style="text-align:right">Discount</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>Rs. ${escapeHtml(order.subtotal ?? order.grandTotal)}</span></div>
    <div><span>Discount</span><span>-Rs. ${escapeHtml(order.discountTotal ?? 0)}</span></div>
    <div><span>Delivery</span><span>Rs. ${escapeHtml(order.deliveryCharge ?? 0)}</span></div>
    <div><span>VAT</span><span>Rs. ${escapeHtml(order.vatAmount ?? 0)}</span></div>
    <div class="grand"><span>Grand Total</span><span>Rs. ${escapeHtml(order.grandTotal)}</span></div>
  </div>
  <div class="footer">Thank you for shopping with Robotech-Store!</div>
</body>
</html>`);
  win.document.close();
}
