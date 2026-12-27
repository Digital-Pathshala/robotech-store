import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { pricingService } from "../lib/pricing.js";
import { uploadService } from "../lib/upload.js";
import { CaptchaService, captchaService } from "../lib/captcha.js";
import { storageService } from "../lib/storage.js";
import { invoiceService } from "../lib/invoice.js";
import { errorHandler } from "../lib/async-handler.js";
import { addressService } from "../lib/addresses.js";

test("pricingService.resolveUnitPrice picks matching bulk quantity tier", () => {
  const tiers = [
    { minQty: 5, maxQty: 19, unitPrice: 200 },
    { minQty: 20, maxQty: null, unitPrice: 180 },
  ];
  assert.equal(pricingService.resolveUnitPrice(220, 2, tiers), 220);
  assert.equal(pricingService.resolveUnitPrice(220, 5, tiers), 200);
  assert.equal(pricingService.resolveUnitPrice(220, 19, tiers), 200);
  assert.equal(pricingService.resolveUnitPrice(220, 25, tiers), 180);
});

test("pricingService.calculateLineItem applies discount percentage accurately", () => {
  const line = pricingService.calculateLineItem({
    productId: "p1",
    productName: "HC-SR04 Ultrasonic Sensor",
    unitPrice: 220,
    discountPercent: 10,
    quantity: 3,
  });
  assert.equal(line.grossTotal, 660);
  assert.equal(line.discountAmount, 66);
  assert.equal(line.lineTotal, 594);
});

test("pricingService.calculateOrderTotals computes subtotal, discount, delivery, VAT, and grand total", () => {
  const totals = pricingService.calculateOrderTotals(
    [
      { productId: "p1", productName: "Arduino Uno R3", unitPrice: 4000, discountPercent: 5, quantity: 3 },
      { productId: "p2", productName: "IR Line Sensor", unitPrice: 150, discountPercent: 0, quantity: 2 },
    ],
    { deliveryCharge: 100, vatPercent: 13 }
  );
  assert.equal(totals.subtotal, 12300);
  assert.equal(totals.discountTotal, 600);
  assert.equal(totals.vatAmount, 1521);
  assert.equal(totals.grandTotal, 13321);
});

test("uploadService.isValidWebpImage strictly enforces image/webp MIME and .webp extension", () => {
  assert.equal(uploadService.isValidWebpImage("image/webp", "sensor.webp"), true);
  assert.equal(uploadService.isValidWebpImage("image/webp", "SENSOR.WEBP"), true);
  assert.equal(uploadService.isValidWebpImage("image/png", "sensor.png"), false);
  assert.equal(uploadService.isValidWebpImage("image/jpeg", "sensor.webp"), false);
  assert.equal(uploadService.isValidWebpImage("image/webp", "sensor.jpg"), false);
});

test("captchaService rate limit triggers after MAX_FREE_LOGIN_ATTEMPTS", () => {
  assert.equal(captchaService.shouldRequireCaptcha(CaptchaService.MAX_FREE_LOGIN_ATTEMPTS - 1), false);
  assert.equal(captchaService.shouldRequireCaptcha(CaptchaService.MAX_FREE_LOGIN_ATTEMPTS), true);
  assert.equal(captchaService.shouldRequireCaptcha(CaptchaService.MAX_FREE_LOGIN_ATTEMPTS + 2), true);
  assert.equal(captchaService.verifyQuizAnswer("5V", " 5v "), true);
  assert.equal(captchaService.verifyQuizAnswer("5V", "12V"), false);
});

test("storageService path helpers sanitize folders and enforce .webp extension", () => {
  assert.equal(storageService.sanitizeFolder("qr"), "qr");
  assert.equal(storageService.sanitizeFolder("../etc"), "general");
  const objectPath = storageService.buildObjectPath("My Sensor Photo!.WEBP", "products");
  assert.match(objectPath, /^products\/my-sensor-photo-[0-9a-f]{12}\.webp$/);
});

test("invoiceService CSV escapes quotes and neutralizes formula injection", () => {
  assert.equal(invoiceService.csvEscape("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(invoiceService.csvEscape(`Arduino "Uno"`), `"Arduino ""Uno"""`);
  const csv = invoiceService.buildOrderInvoiceCsv({
    orderNumber: "RT-123456",
    invoiceNumber: "INV-123456",
    createdAt: "2026-12-22T00:00:00.000Z",
    status: "CONFIRMED",
    paymentMethod: "ESEWA",
    customerName: "Aayush",
    customerEmail: "aayush@example.com",
    customerPhone: "9877777777",
    addressLine: "Itahari-2",
    subtotal: 2900,
    discountTotal: 200,
    deliveryCharge: 0,
    vatAmount: 0,
    grandTotal: 2700,
    items: [{ productName: "Line Follower Kit", quantity: 1, unitPrice: 2900, discountPercent: 0, lineTotal: 2900 }],
  });
  assert.ok(csv.includes(`"RT-123456"`));
  assert.ok(csv.includes(`"Grand Total (Rs)","2700"`));
});

test("uploadService.convertBufferToWebp genuinely re-encodes PNG into valid WebP bytes", async () => {
  assert.equal(uploadService.isSupportedImage("image/png", "photo.png"), true);
  assert.equal(uploadService.isSupportedImage("image/jpeg", "photo.jpg"), true);
  assert.equal(uploadService.isSupportedImage("application/pdf", "doc.pdf"), false);

  const png = await sharp({
    create: { width: 16, height: 16, channels: 4, background: { r: 37, g: 99, b: 235, alpha: 1 } },
  })
    .png()
    .toBuffer();

  const { buffer, originalFormat } = await uploadService.convertBufferToWebp(png, "products");
  assert.equal(originalFormat, "png");
  assert.equal(buffer.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(buffer.subarray(8, 12).toString("ascii"), "WEBP");
});

test("errorHandler.mapErrorToHttp maps Prisma and upload errors to friendly HTTP codes", () => {
  const dup = errorHandler.mapErrorToHttp({ code: "P2002", meta: { target: ["slug"] } });
  assert.equal(dup.status, 409);
  assert.match(dup.error, /already exists/i);

  const missing = errorHandler.mapErrorToHttp({ code: "P2025" });
  assert.equal(missing.status, 404);

  const dbDown = errorHandler.mapErrorToHttp({ code: "P1001" });
  assert.equal(dbDown.status, 503);

  const tooLarge = errorHandler.mapErrorToHttp({ name: "MulterError", code: "LIMIT_FILE_SIZE" });
  assert.equal(tooLarge.status, 413);

  const unknown = errorHandler.mapErrorToHttp(new Error("Internal SQL failure password=secret"));
  assert.equal(unknown.status, 500);
  assert.doesNotMatch(unknown.error, /secret|SQL/i);
});

test("errorHandler.asyncHandler forwards rejected async errors to next()", async () => {
  const boom = new Error("async boom");
  let captured: unknown = null;
  const wrapped = errorHandler.asyncHandler(async () => {
    throw boom;
  });
  wrapped({} as never, {} as never, (err?: unknown) => {
    captured = err;
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(captured, boom);
});

test("addressService helpers support legacy text and enforce max 3 addresses", () => {
  assert.deepEqual(addressService.parseSavedAddresses("Itahari-2, Sunsari"), [
    { label: "Default", address: "Itahari-2, Sunsari" },
  ]);
  const serialized = addressService.serializeSavedAddresses([
    { label: "Home", address: "Itahari-2" },
    { label: "Lab", address: "Biratnagar" },
    { label: "Office", address: "Dharan" },
    { label: "Extra", address: "Kathmandu" },
  ]);
  const parsed = addressService.parseSavedAddresses(serialized);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].label, "Home");
  assert.equal(parsed[2].address, "Dharan");
});
