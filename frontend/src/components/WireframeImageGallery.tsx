"use client";

import { useEffect, useState } from "react";
import { Package } from "lucide-react";

export function WireframeImageGallery({
  images,
  alt,
}: {
  images: string[];
  alt: string;
}) {
  const validImages = Array.from(new Set(images.filter(Boolean)));
  const [active, setActive] = useState(validImages[0] || "");

  useEffect(() => {
    setActive(validImages[0] || "");
  }, [images.join("|")]);

  const showThumbs = validImages.length > 1;
  const sideThumbs = showThumbs ? validImages.slice(0, 2) : [];
  const bottomThumbs = showThumbs ? validImages.slice(2, 5) : [];

  const renderThumb = (url: string, idx: number) => (
    <button
      key={`${url}-${idx}`}
      type="button"
      onClick={() => setActive(url)}
      className={`rounded-xl border-2 overflow-hidden bg-white flex items-center justify-center transition-all ${
        active === url
          ? "border-brand-primary ring-2 ring-brand-primary/20"
          : "border-slate-200 hover:border-slate-400"
      }`}
    >
      <img src={url} alt={`${alt} ${idx + 1}`} className="h-full w-full object-cover" />
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-12 gap-3">
        <div
          className={`${
            sideThumbs.length > 0 ? "col-span-9" : "col-span-12"
          } aspect-square rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden`}
        >
          {active ? (
            <img src={active} alt={alt} className="h-full w-full object-contain p-2" />
          ) : (
            <Package className="h-16 w-16 text-slate-300" />
          )}
        </div>
        {sideThumbs.length > 0 && (
          <div className={`col-span-3 grid gap-3 ${sideThumbs.length > 1 ? "grid-rows-2" : "grid-rows-1"}`}>
            {sideThumbs.map((url, i) => renderThumb(url, i))}
          </div>
        )}
      </div>

      {bottomThumbs.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {bottomThumbs.map((url, i) => (
            <div key={`bot-${i}`} className="aspect-[4/3]">
              {renderThumb(url, i + 2)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
