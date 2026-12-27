import "dotenv/config";

const API_BASE = (process.env.MONITOR_API_URL || "http://localhost:4000").replace(/\/+$/, "");
const WEB_BASE = (process.env.MONITOR_WEB_URL || "http://localhost:3000").replace(/\/+$/, "");
const WEBHOOK_URL = process.env.MONITOR_WEBHOOK_URL || "";
const TIMEOUT_MS = Number(process.env.MONITOR_TIMEOUT_MS || 8000);

interface CheckResult {
  kind: "api" | "web" | "image";
  target: string;
  ok: boolean;
  status: number | string;
  ms: number;
  note?: string;
}

async function probe(kind: CheckResult["kind"], url: string): Promise<CheckResult> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: "manual" });
    return {
      kind,
      target: url,
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      ms: Date.now() - start,
    };
  } catch (err) {
    return {
      kind,
      target: url,
      ok: false,
      status: "ERR",
      ms: Date.now() - start,
      note: (err as Error).message,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function collectImageUrls(cms: Record<string, unknown> | null, catalog: Record<string, unknown> | null): string[] {
  const urls = new Set<string>();

  const pushUrl = (value: unknown) => {
    if (typeof value !== "string" || !value.trim()) return;
    if (value.startsWith("http://") || value.startsWith("https://")) {
      urls.add(value);
    } else if (value.startsWith("/")) {
      urls.add(`${WEB_BASE}${value}`);
    }
  };

  if (cms) {
    for (const q of (cms.paymentQrs as { qrImageUrl?: string }[] | undefined) ?? []) pushUrl(q.qrImageUrl);
    for (const s of (cms.socialIcons as { iconUrl?: string }[] | undefined) ?? []) pushUrl(s.iconUrl);
    for (const i of (cms.institutes as { logoUrl?: string }[] | undefined) ?? []) pushUrl(i.logoUrl);
  }
  if (catalog) {
    for (const p of (catalog.products as { media?: { url?: string }[]; category?: { iconUrl?: string } }[] | undefined) ?? []) {
      pushUrl(p.category?.iconUrl);
      for (const m of p.media ?? []) pushUrl(m.url);
    }
  }

  return Array.from(urls);
}

async function notifyWebhook(summary: string, failures: CheckResult[]) {
  if (!WEBHOOK_URL || failures.length === 0) return;
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `${summary}\n${failures.map((f) => `- [${f.kind}] ${f.target} -> ${f.status}`).join("\n")}`,
      }),
    });
  } catch {
    // Do not mask original check failures
  }
}

async function main() {
  const apiPaths = [
    "/api/health",
    "/api/catalog/products",
    "/api/catalog/categories",
    "/api/cms/overview",
  ];
  const webPaths = [
    "/",
    "/login",
    "/register",
    "/dashboard",
    "/admin",
    "/admin/catalog/components",
    "/admin/cms",
  ];

  const [apiResults, webResults, cmsData, catalogData] = await Promise.all([
    Promise.all(apiPaths.map((p) => probe("api", `${API_BASE}${p}`))),
    Promise.all(webPaths.map((p) => probe("web", `${WEB_BASE}${p}`))),
    fetchJson<Record<string, unknown>>(`${API_BASE}/api/cms/overview`),
    fetchJson<Record<string, unknown>>(`${API_BASE}/api/catalog/products`),
  ]);

  const imageUrls = collectImageUrls(cmsData, catalogData);
  const imageResults = await Promise.all(imageUrls.map((u) => probe("image", u)));

  const all = [...apiResults, ...webResults, ...imageResults];
  const failures = all.filter((r) => !r.ok);

  const report = {
    checkedAt: new Date().toISOString(),
    apiBase: API_BASE,
    webBase: WEB_BASE,
    totalChecks: all.length,
    passed: all.length - failures.length,
    failed: failures.length,
    failures,
  };

  console.log(JSON.stringify(report, null, 2));

  if (failures.length > 0) {
    await notifyWebhook(
      `Robotech Store Monitor Alert: ${failures.length}/${all.length} checks failed`,
      failures
    );
    process.exitCode = 1;
  }
}

void main();
