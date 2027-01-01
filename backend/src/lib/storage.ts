import crypto from "crypto";
import path from "path";

export interface StorageUploadResult {
  path: string;
  publicUrl: string;
  bucket: string;
}

export class StorageService {
  private readonly allowedFolders = new Map<string, string>([
    ["components", "components"],
    ["categories", "categories"],
    ["qr", "qr"],
    ["social", "social"],
    ["institutes", "institutes"],
    ["avatars", "avatars"],
    ["paymentscreenshots", "paymentScreenshots"],
    ["general", "general"],
  ]);

  public sanitizeFolder(folder?: string): string {
    const cleaned = (folder || "general").trim().toLowerCase();
    return this.allowedFolders.get(cleaned) ?? "general";
  }

  public buildObjectPath(originalname: string, folder?: string): string {
    const safeFolder = this.sanitizeFolder(folder);
    const base =
      path
        .basename(originalname, path.extname(originalname))
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48) || "image";
    const unique = crypto.randomBytes(6).toString("hex");
    return `${safeFolder}/${base}-${unique}.webp`;
  }

  public isConfigured(): boolean {
    return Boolean(
      process.env.S3_ENDPOINT?.trim() &&
        process.env.S3_REGION?.trim() &&
        process.env.S3_ACCESS_KEY_ID?.trim() &&
        process.env.S3_SECRET_ACCESS_KEY?.trim() &&
        (process.env.S3_BUCKET?.trim() || process.env.SUPABASE_STORAGE_BUCKET?.trim())
    );
  }

  private sha256Hex(data: Buffer | string): string {
    return crypto.createHash("sha256").update(data).digest("hex");
  }

  private hmac(key: Buffer | string, data: string): Buffer {
    return crypto.createHmac("sha256", key).update(data).digest();
  }

  private encodeS3Path(key: string): string {
    return key
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  }

  public derivePublicObjectUrl(s3Endpoint: string, bucket: string, objectPath: string): string {
    const parsed = new URL(s3Endpoint);
    const publicHost = parsed.host.replace(".storage.supabase.co", ".supabase.co");
    return `${parsed.protocol}//${publicHost}/storage/v1/object/public/${encodeURIComponent(bucket)}/${this.encodeS3Path(objectPath)}`;
  }

  public async uploadWebp(
    fileBuffer: Buffer,
    originalname: string,
    folder?: string
  ): Promise<StorageUploadResult> {
    const endpoint = process.env.S3_ENDPOINT?.trim().replace(/\/+$/, "");
    const region = process.env.S3_REGION?.trim();
    const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
    const bucket = (process.env.S3_BUCKET || process.env.SUPABASE_STORAGE_BUCKET || "robotech media").trim();

    if (!endpoint || !region || !accessKeyId || !secretAccessKey || !bucket) {
      throw new Error(
        "Supabase S3 Storage is not configured. Set S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_BUCKET in backend/.env."
      );
    }

    const objectPath = this.buildObjectPath(originalname, folder);
    const endpointUrl = new URL(endpoint);
    const canonicalUri = `${endpointUrl.pathname.replace(/\/+$/, "")}/${encodeURIComponent(bucket)}/${this.encodeS3Path(objectPath)}`;
    const uploadUrl = `${endpointUrl.protocol}//${endpointUrl.host}${canonicalUri}`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = this.sha256Hex(fileBuffer);
    const host = endpointUrl.host;
    const contentType = "image/webp";

    const canonicalHeaders =
      `content-type:${contentType}\n` +
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

    const canonicalRequest = [
      "PUT",
      canonicalUri,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      this.sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = this.hmac(`AWS4${secretAccessKey}`, dateStamp);
    const kRegion = this.hmac(kDate, region);
    const kService = this.hmac(kRegion, "s3");
    const kSigning = this.hmac(kService, "aws4_request");
    const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate,
        Authorization: authorization,
      },
      body: new Uint8Array(fileBuffer),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Supabase S3 upload failed (${res.status}): ${body || res.statusText}`);
    }

    return {
      path: objectPath,
      bucket,
      publicUrl: this.derivePublicObjectUrl(endpoint, bucket, objectPath),
    };
  }
}

export const storageService = new StorageService();
