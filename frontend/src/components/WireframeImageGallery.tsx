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
  const validImages = images.filter(Boolean);
  const [active, setActive] = useState(validImages[0] || "");

  useEffect(() => {
    setActive(validImages[0] || "");
  }, [images.join("|")]);

  const sideThumbs = validImages.slice(0, 2);
  const bottomThumbs = validImages.slice(2, 5);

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
        <div className="col-span-9 aspect-square rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden">
          {active ? (
            <img src={active} alt={alt} className="h-full w-full object-contain p-2" />
          ) : (
            <Package className="h-16 w-16 text-slate-300" />
          )}
        </div>
        <div className="col-span-3 grid grid-rows-2 gap-3">
          {[0, 1].map((i) =>
            sideThumbs[i] ? (
              renderThumb(sideThumbs[i], i)
            ) : (
              <div
                key={`side-empty-${i}`}
                className="rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center"
              >
                <Package className="h-6 w-6 text-slate-300" />
              </div>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) =>
          bottomThumbs[i] ? (
            <div key={`bot-${i}`} className="aspect-[4/3]">
              {renderThumb(bottomThumbs[i], i + 2)}
            </div>
          ) : (
            <div
              key={`bot-empty-${i}`}
              className="aspect-[4/3] rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center"
            >
              <Package className="h-6 w-6 text-slate-300" />
            </div>
          )
        )}
      </div>
    </div>
  );
}
