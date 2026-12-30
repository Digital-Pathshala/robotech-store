import * as XLSX from "xlsx";

export interface PrintableInvoiceOrder {
  orderNumber: string;
  invoiceNumber?: string;
  createdAt?: string;
  deliveryDate?: string | null;
  displayOrderDate?: string;
  displayDeliveryDate?: string;
  courier?: string | null;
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
  taxAmount?: number;
  grandTotal: number;
  items: {
    productName: string;
    quantity: number;
    unit?: string;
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

function formatMoney(value: number): string {
  return `Rs. ${value.toLocaleString("en-IN")}`;
}

export function downloadOrderXlsx(order: PrintableInvoiceOrder) {
  const itemTotal = order.subtotal ?? order.grandTotal;
  const delivery = order.deliveryCharge ?? 0;
  const discount = order.discountTotal ?? 0;
  const subAmount = Math.max(0, itemTotal + delivery - discount);
  const vat = order.vatAmount ?? 0;
  const tax = order.taxAmount ?? 0;

  const rows: (string | number)[][] = [
    ["Robotech-Store Invoice"],
    ["Order No", order.orderNumber],
    ["Invoice No", order.invoiceNumber || "-"],
    ["Order Date", order.displayOrderDate || (order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-CA") : "-")],
    ["Delivery Date", order.displayDeliveryDate || (order.deliveryDate ? new Date(order.deliveryDate).toLocaleDateString("en-CA") : "-")],
    ["Courier", order.courier || "Robotech-Store"],
    ["Status", order.status],
    ["Payment Method", order.paymentMethod],
    ["Customer", order.customerName || "-"],
    ["Email", order.customerEmail || "-"],
    ["Phone", order.customerPhone || "-"],
    ["Address", order.addressLine || "-"],
    [],
    ["Product", "Qty", "Unit", "Unit Price (Rs.)", "Discount (%)", "Line Total (Rs.)"],
    ...order.items.map((item) => [
      item.productName,
      item.quantity,
      item.unit || "Piece",
      item.unitPrice ?? 0,
      item.discountPercent ?? 0,
      item.lineTotal ?? 0,
    ]),
    [],
    ["Item Total (Rs.)", itemTotal],
    ["Delivery Charges (Rs.)", delivery],
    ["Discount (Rs.)", discount],
    ["Sub Amount (Rs.)", subAmount],
    ["VAT (Rs.)", vat],
    ["Tax (Rs.)", tax],
    ["Grand Amount (Rs.)", order.grandTotal],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Invoice");
  const safeOrderNo = order.orderNumber.replace(/[^a-zA-Z0-9_-]/g, "");
  XLSX.writeFile(workbook, `invoice-${safeOrderNo}.xlsx`);
}

export function downloadOrderCsv(order: PrintableInvoiceOrder) {
  downloadOrderXlsx(order);
}

export function openPrintablePdfInvoice(order: PrintableInvoiceOrder) {
  const win = window.open("", "_blank", "width=850,height=1000");
  if (!win) return;

  const origin = window.location.origin;
  const companyLogoUrl = `${origin}/robotech-logo.png`;
  const storeLogoUrl = `${origin}/robotechstore-logo.png`;

  const invoiceDate = order.displayOrderDate
    ? order.displayOrderDate
    : order.createdAt
      ? new Date(order.createdAt).toLocaleDateString("en-CA")
      : "-";
  const notesParts: string[] = [];
  if (order.paymentMethod) notesParts.push(`Payment: ${order.paymentMethod}`);
  if ((order.discountTotal ?? 0) > 0) notesParts.push(`Discount: ${formatMoney(order.discountTotal ?? 0)}`);
  if ((order.deliveryCharge ?? 0) > 0) notesParts.push(`Delivery: ${formatMoney(order.deliveryCharge ?? 0)}`);
  if ((order.vatAmount ?? 0) > 0) notesParts.push(`VAT: ${formatMoney(order.vatAmount ?? 0)}`);
  if ((order.taxAmount ?? 0) > 0) notesParts.push(`Tax: ${formatMoney(order.taxAmount ?? 0)}`);
  const notesText = notesParts.join(" · ");

  const minRows = 8;
  const filledRows = order.items.map(
    (item, idx) => `
      <tr>
        <td class="col-sn">${idx + 1}</td>
        <td class="col-items">${escapeHtml(item.productName)}</td>
        <td class="col-qty">${escapeHtml(item.quantity)}</td>
        <td class="col-unit">${escapeHtml(item.unit || "Piece")}</td>
        <td class="col-price">${escapeHtml(formatMoney(item.unitPrice ?? 0))}</td>
        <td class="col-amount">${escapeHtml(formatMoney(item.lineTotal ?? 0))}</td>
      </tr>`
  );
  const emptyCount = Math.max(0, minRows - order.items.length);
  const emptyRows = Array.from({ length: emptyCount }, () => `
      <tr>
        <td class="col-sn">&nbsp;</td>
        <td class="col-items">&nbsp;</td>
        <td class="col-qty">&nbsp;</td>
        <td class="col-unit">&nbsp;</td>
        <td class="col-price">&nbsp;</td>
        <td class="col-amount">&nbsp;</td>
      </tr>`
  );

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(order.orderNumber)}</title>
  <link rel="preconnect" href="https://api.fontshare.com" crossorigin="anonymous" />
  <link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; font-family: "Satoshi", Arial, Helvetica, sans-serif; }
    body {
      font-family: "Satoshi", Arial, Helvetica, sans-serif;
      color: #0F172A;
      margin: 0;
      padding: 36px 42px;
      background: #fff;
    }
    .page {
      max-width: 780px;
      margin: 0 auto;
    }
    .no-print-bar {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 12px;
    }
    .print-btn {
      padding: 8px 16px;
      background: #00529B;
      color: #fff;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
    }
    .brand-left {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand-logo {
      height: 68px;
      width: auto;
      object-fit: contain;
    }
    .brand-title {
      font-size: 28px;
      font-weight: 800;
      line-height: 1.05;
      letter-spacing: -0.02em;
      color: #111827;
    }
    .brand-iso {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #111827;
      margin-top: 4px;
    }
    .tagline {
      display: inline-block;
      background: #00529B;
      color: #fff;
      font-size: 12px;
      font-weight: 500;
      padding: 6px 14px;
    }
    .header-right {
      text-align: right;
    }
    .invoice-title {
      font-size: 46px;
      font-weight: 800;
      color: #00529B;
      line-height: 1;
      margin: 0 0 8px;
      letter-spacing: 0.02em;
    }
    .company-meta {
      font-size: 12px;
      line-height: 1.65;
      color: #1F2937;
    }
    .color-bar {
      display: flex;
      gap: 4px;
      margin: 14px 0 28px;
    }
    .bar-blue {
      height: 5px;
      flex: 4;
      background: #00529B;
    }
    .bar-red {
      height: 5px;
      flex: 1;
      background: #D11A2A;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 28px;
      margin-bottom: 28px;
      font-size: 13px;
    }
    .meta-col {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .meta-row {
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .meta-label {
      font-weight: 700;
      color: #0F172A;
      white-space: nowrap;
      min-width: 78px;
    }
    .meta-value {
      flex: 1;
      border-bottom: 1px solid #94B8D7;
      padding: 0 4px 3px;
      color: #0F172A;
      min-height: 18px;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 22px;
    }
    table.items thead th {
      background: #00529B;
      color: #fff;
      font-size: 13px;
      font-weight: 700;
      padding: 11px 10px;
      text-align: left;
      border: 1px solid #00529B;
    }
    table.items tbody td {
      border: 1px solid #94B8D7;
      padding: 10px;
      font-size: 13px;
      color: #0F172A;
      height: 36px;
    }
    .col-sn { width: 48px; text-align: center; }
    .col-items { text-align: left; }
    .col-qty { width: 64px; text-align: center; }
    .col-unit { width: 82px; text-align: center; }
    .col-price { width: 120px; text-align: right; }
    .col-amount { width: 126px; text-align: right; }
    .summary-row {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 20px;
      align-items: start;
      margin-bottom: 42px;
    }
    .notes-box {
      background: #EBF3FA;
      padding: 14px 16px;
      min-height: 82px;
      font-size: 12px;
      color: #1E293B;
      line-height: 1.5;
    }
    .notes-title {
      font-weight: 700;
      font-size: 13px;
      margin-bottom: 4px;
      color: #0F172A;
    }
    .total-box {
      display: flex;
      width: 100%;
      margin-top: 8px;
    }
    .total-label {
      flex: 1;
      background: #00529B;
      color: #fff;
      font-weight: 700;
      font-size: 15px;
      padding: 16px 18px;
      display: flex;
      align-items: center;
    }
    .total-value {
      flex: 1;
      background: #EBF3FA;
      color: #0F172A;
      font-weight: 800;
      font-size: 16px;
      padding: 16px 18px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
    }
    .footer {
      text-align: center;
      margin-top: 24px;
    }
    .footer-logo {
      height: 54px;
      width: auto;
      object-fit: contain;
      margin-bottom: 10px;
    }
    .footer-note {
      font-size: 11.5px;
      color: #1F2937;
      margin: 0 0 6px;
    }
    .footer-contact {
      font-size: 12.5px;
      font-weight: 700;
      color: #00529B;
      margin: 0 0 14px;
    }
    .website-bar {
      background: #D11A2A;
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      padding: 8px 16px;
      border-radius: 6px;
      text-align: center;
    }
    @media print {
      body { padding: 18px 24px; }
      .no-print-bar { display: none; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="no-print-bar">
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>

    <div class="header">
      <div class="brand-left">
        <div class="brand-row">
          <img src="${escapeHtml(companyLogoUrl)}" alt="Robo-Tech Nepal" class="brand-logo" />
          <div>
            <div class="brand-title">ROBO-TECH<br/>NEPAL</div>
            <div class="brand-iso">ISO 9001:2015 CERTIFIED COMPANY</div>
          </div>
        </div>
        <div class="tagline">One-stop solutions for all kinds of robotics and science kits</div>
      </div>

      <div class="header-right">
        <h1 class="invoice-title">INVOICE</h1>
        <div class="company-meta">
          REG: 288780/078/079<br/>
          VAT: 610264229<br/>
          ADDRESS: Koteshwor, Narephat
        </div>
      </div>
    </div>

    <div class="color-bar">
      <div class="bar-blue"></div>
      <div class="bar-red"></div>
    </div>

    <div class="meta-grid">
      <div class="meta-col">
        <div class="meta-row">
          <span class="meta-label">Invoice to:</span>
          <span class="meta-value">${escapeHtml(order.customerName || "")}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Address</span>
          <span class="meta-value">${escapeHtml(order.addressLine || "")}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Phone</span>
          <span class="meta-value">${escapeHtml(order.customerPhone || "")}</span>
        </div>
      </div>

      <div class="meta-col">
        <div class="meta-row">
          <span class="meta-label">Invoice no.</span>
          <span class="meta-value">${escapeHtml(order.invoiceNumber || order.orderNumber)}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Invoice date</span>
          <span class="meta-value">${escapeHtml(invoiceDate)}</span>
        </div>
      </div>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th class="col-sn">SN</th>
          <th class="col-items">Items</th>
          <th class="col-qty">Qty</th>
          <th class="col-unit">Unit</th>
          <th class="col-price">Unit price</th>
          <th class="col-amount">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${filledRows.join("")}
        ${emptyRows.join("")}
      </tbody>
    </table>

    <div class="summary-row">
      <div class="notes-box">
        <div class="notes-title">Notes</div>
        <div>${escapeHtml(notesText)}</div>
      </div>

      <div class="total-box">
        <div class="total-label">Total (NPR)</div>
        <div class="total-value">${escapeHtml(formatMoney(order.grandTotal))}</div>
      </div>
    </div>

    <div class="footer">
      <img src="${escapeHtml(storeLogoUrl)}" alt="Robotech Store" class="footer-logo" />
      <p class="footer-note">This is a computer-generated invoice bill. It may contain errors. Please contact us if you notice any mistakes.</p>
      <p class="footer-contact">For any queries, call 9823728849 or visit our store in Koteshwor.</p>
      <div class="website-bar">Website: www.robotechstore.com</div>
    </div>
  </div>
</body>
</html>`);
  win.document.close();
}

export function openPrintableProfilePdf(profile: {
  fullName: string;
  email: string;
  address?: string | null;
  phone?: string | null;
  school?: string | null;
  totalOrders: number;
  totalCarts: number;
  totalInquiries: number;
  totalPayments: number;
  joinDate: string;
}) {
  const win = window.open("", "_blank", "width=760,height=860");
  if (!win) return;
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Profile - ${escapeHtml(profile.fullName)}</title>
  <link rel="preconnect" href="https://api.fontshare.com" crossorigin="anonymous" />
  <link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; font-family: "Satoshi", Arial, Helvetica, sans-serif; }
    body { font-family: "Satoshi", Arial, Helvetica, sans-serif; color: #0F172A; padding: 36px; }
    h1 { color: #0F172A; margin: 0 0 6px; }
    .card { border: 1px solid #CBD5E1; border-radius: 12px; padding: 24px; margin-top: 20px; }
    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E2E8F0; font-size: 14px; }
    .row:last-child { border-bottom: none; }
    .label { color: #64748B; }
    .val { font-weight: 600; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:center;">
    <div>
      <h1>${escapeHtml(profile.fullName)}</h1>
      <div style="font-size:13px;color:#475569;">Robotech-Store Customer Profile</div>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:8px 14px;background:#2563EB;color:#fff;border:none;border-radius:8px;cursor:pointer;">Print / Save PDF</button>
  </div>
  <div class="card">
    <div class="row"><span class="label">Name</span><span class="val">${escapeHtml(profile.fullName)}</span></div>
    <div class="row"><span class="label">Email</span><span class="val">${escapeHtml(profile.email)}</span></div>
    <div class="row"><span class="label">Address</span><span class="val">${escapeHtml(profile.address || "-")}</span></div>
    <div class="row"><span class="label">Phone number</span><span class="val">${escapeHtml(profile.phone || "-")}</span></div>
    <div class="row"><span class="label">School</span><span class="val">${escapeHtml(profile.school || "-")}</span></div>
    <div class="row"><span class="label">Total orders</span><span class="val">${escapeHtml(profile.totalOrders)}</span></div>
    <div class="row"><span class="label">Total carts</span><span class="val">${escapeHtml(profile.totalCarts)}</span></div>
    <div class="row"><span class="label">Total service inquiries</span><span class="val">${escapeHtml(profile.totalInquiries)}</span></div>
    <div class="row"><span class="label">Total payments</span><span class="val">${escapeHtml(formatMoney(profile.totalPayments))}</span></div>
    <div class="row"><span class="label">Join date</span><span class="val">${escapeHtml(profile.joinDate)}</span></div>
  </div>
</body>
</html>`);
  win.document.close();
}
