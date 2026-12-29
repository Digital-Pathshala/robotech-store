"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Upload, X } from "lucide-react";
import { ALLOWED_IMAGE_TYPES, MAX_WEBP_BYTES, uploadWebpFile } from "@/lib/api-client";

interface AlertDialog {
  title: string;
  message: string;
}

export function WebpImageUploader({
  folder,
  value,
  onChange,
  maxFiles = 1,
  label,
}: {
  folder: "components" | "categories" | "qr" | "social" | "institutes" | "avatars" | "general";
  value: string[];
  onChange: (urls: string[]) => void;
  maxFiles?: number;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [popup, setPopup] = useState<AlertDialog | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    if (value.length + files.length > maxFiles) {
      setPopup({
        title: "Image Upload Limit Exceeded",
        message:
          maxFiles === 1
            ? "Only 1 image can be uploaded for this field. Please remove the existing image first if you want to replace it."
            : `You can upload a maximum of ${maxFiles} images. You currently have ${value.length} uploaded, so you can only add ${Math.max(0, maxFiles - value.length)} more.`,
      });
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const uploadedUrls: string[] = [];
    setUploading(true);
    try {
      for (const file of files) {
        if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
          setPopup({
            title: "Unsupported File Format",
            message: `"${file.name}" is not a supported image format. You can upload JPG, JPEG, PNG, WebP, GIF, AVIF, BMP, or TIFF images — they are automatically converted to high-quality WebP.`,
          });
          break;
        }
        if (file.size > MAX_WEBP_BYTES) {
          const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
          setPopup({
            title: "File Size Limit Exceeded",
            message: `"${file.name}" is ${sizeMb} MB, which exceeds the maximum allowed size of 4 MB. Please compress the image or choose a smaller .webp file.`,
          });
          break;
        }
        const res = await uploadWebpFile(file, folder);
        uploadedUrls.push(res.publicUrl);
      }

      if (uploadedUrls.length > 0) {
        onChange([...value, ...uploadedUrls].slice(0, maxFiles));
      }
    } catch (err) {
      setPopup({
        title: "Image Upload Failed",
        message: (err as Error).message || "Could not upload the image. Please try again.",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const removeAt = (index: number) => {
    onChange(value.filter((_, idx) => idx !== index));
  };

  const canAddMore = value.length < maxFiles;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{label ?? (maxFiles === 1 ? "Single image — auto-converted to WebP (max 4 MB)" : `Up to ${maxFiles} images — auto-converted to WebP (max 4 MB each)`)}</span>
        <span className="font-semibold text-brand-navy">
          {value.length} / {maxFiles}
        </span>
      </div>

      {canAddMore && (
        <label className="block border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-500 cursor-pointer hover:border-brand-primary bg-brand-bg transition-colors">
          <Upload className="h-5 w-5 mx-auto mb-2 text-brand-primary" />
          <p className="font-semibold text-brand-navy">
            {uploading ? "Converting & uploading image..." : "Click to upload image"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            JPG, PNG, WebP, GIF, AVIF · Stored as high-quality WebP · Max 4 MB {maxFiles > 1 ? `· Limit: ${maxFiles} images` : ""}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp,.tiff"
            multiple={maxFiles > 1}
            disabled={uploading}
            onChange={(e) => void handleFiles(e.target.files)}
            className="hidden"
          />
        </label>
      )}

      {value.length > 0 && (
        <div className="flex flex-wrap gap-4">
          {value.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative w-[3in] h-[3in] max-w-full rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm"
            >
              <img
                src={url}
                alt={`Uploaded preview ${idx + 1}`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove image ${idx + 1}`}
                className="absolute top-2 right-2 h-7 w-7 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
              {maxFiles > 1 && idx === 0 && (
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-brand-amber text-brand-navy text-[10px] font-bold">
                  Primary
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Proper English Validation Popup Dialog */}
      {popup && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-brand-navy">{popup.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{popup.message}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPopup(null)}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700"
              >
                OK, Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
