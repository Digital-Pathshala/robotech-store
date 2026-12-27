import multer from "multer";
import path from "path";
import sharp from "sharp";

export class UploadService {
  private readonly allowedImageMimes = new Set([
    "image/webp",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/gif",
    "image/avif",
    "image/bmp",
    "image/tiff",
  ]);

  private readonly allowedImageExts = new Set([
    ".webp",
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".avif",
    ".bmp",
    ".tiff",
  ]);

  public readonly webpImageUpload: multer.Multer;

  constructor() {
    this.webpImageUpload = multer({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: 4 * 1024 * 1024, // 4MB
      },
      fileFilter: (_req, file, cb) => {
        if (this.isSupportedImage(file.mimetype, file.originalname)) {
          cb(null, true);
          return;
        }
        cb(new Error("Unsupported image format. Allowed: JPG, JPEG, PNG, WebP, GIF, AVIF, BMP, TIFF."));
      },
    });
  }

  public isValidWebpImage(mimetype: string, originalname: string): boolean {
    const ext = path.extname(originalname).toLowerCase();
    return mimetype === "image/webp" && ext === ".webp";
  }

  public isSupportedImage(mimetype: string, originalname: string): boolean {
    const ext = path.extname(originalname).toLowerCase();
    return this.allowedImageMimes.has(mimetype.toLowerCase()) && this.allowedImageExts.has(ext);
  }

  public async convertBufferToWebp(
    input: Buffer,
    folder = "general"
  ): Promise<{ buffer: Buffer; originalFormat: string }> {
    const normalizedFolder = folder.trim().toLowerCase();
    const isSharpGraphic =
      normalizedFolder === "qr" ||
      normalizedFolder === "social" ||
      normalizedFolder === "categories";

    const pipeline = sharp(input, { failOn: "error" }).rotate();
    const metadata = await pipeline.metadata();

    const webpBuffer = await pipeline
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp(
        isSharpGraphic
          ? { quality: 92, nearLossless: true, effort: 4 }
          : { quality: 88, smartSubsample: true, effort: 4 }
      )
      .toBuffer();

    return {
      buffer: webpBuffer,
      originalFormat: metadata.format || "unknown",
    };
  }
}

export const uploadService = new UploadService();
