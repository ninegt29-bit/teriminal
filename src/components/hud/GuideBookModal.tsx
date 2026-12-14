"use client";

import { useEffect, useState } from "react";
import { BookOpen, X } from "lucide-react";
import { FEATURE_REGISTRY } from "@/lib/featureRegistry";

const RELEASE_CHANGELOG = {
  version: "v1.1",
  title: "WHAT'S NEW",
  items: [
    "Daftar 50 kontrak perpetual USDT teratas berdasarkan volume OKX, dengan filter koin dan estimasi basis terpisah dari funding.",
    "Yield Treasury dari Yahoo Finance dan panel suku bunga acuan dengan label sumber yang jelas.",
    "Klasifikasi arus whale berdasarkan alamat exchange publik yang dikonfigurasi.",
    "Overlay AIS Digitraffic untuk perairan Finlandia, terpisah dari hitungan koridor strategis.",
  ],
};

export default function GuideBookModal({ onClose }: { onClose: () => void }) {
  const [chapterIndex, setChapterIndex] = useState(0);
  const chapter = FEATURE_REGISTRY[chapterIndex] ?? FEATURE_REGISTRY[0];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!chapter) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-book-title"
        className="flex max-h-[min(760px,92vh)] w-full max-w-4xl flex-col border border-neutral-800 bg-black/95 shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <BookOpen size={15} className="text-sky-300" />
            <div>
              <p className="font-mono text-[8px] tracking-[0.16em] text-sky-300">AETHER TERMINAL // FIELD GUIDE {RELEASE_CHANGELOG.version}</p>
              <h2 id="guide-book-title" className="mt-1 text-[14px] font-medium text-slate-100">PANDUAN PENGGUNA</h2>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup Guide Book" className="grid h-8 w-8 place-items-center border border-neutral-800 text-slate-400 hover:text-white">
            <X size={14} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 md:grid-cols-[210px_minmax(0,1fr)]">
          <nav aria-label="Bab panduan" className="custom-scrollbar flex gap-1 overflow-x-auto border-b border-neutral-800 p-2 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:p-3">
            {FEATURE_REGISTRY.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-current={index === chapterIndex ? "step" : undefined}
                onClick={() => setChapterIndex(index)}
                className={`shrink-0 border px-2.5 py-2 text-left font-mono text-[8px] transition md:w-full ${
                  index === chapterIndex
                    ? "border-sky-400/30 bg-sky-400/5 text-sky-200"
                    : "border-transparent text-slate-500 hover:border-neutral-800 hover:text-slate-300"
                }`}
              >
                <span className="mr-1.5 text-slate-600">{String(index + 1).padStart(2, "0")}</span>
                <span className="whitespace-nowrap md:whitespace-normal">{item.title}</span>
              </button>
            ))}
          </nav>

          <article className="custom-scrollbar min-h-0 overflow-y-auto px-4 py-5 sm:px-7 sm:py-7">
            <section aria-label="What's new in version 1.1" className="mb-5 border border-sky-400/20 bg-[#050505] p-3">
              <p className="font-mono text-[8px] tracking-[0.14em] text-sky-300">
                {RELEASE_CHANGELOG.title} ({RELEASE_CHANGELOG.version})
              </p>
              <ul className="mt-2 space-y-1.5">
                {RELEASE_CHANGELOG.items.map((item) => (
                  <li key={item} className="text-[10px] leading-relaxed text-slate-400">· {item}</li>
                ))}
              </ul>
            </section>
            <p className="font-mono text-[8px] tracking-[0.16em] text-slate-600">
              BAB {chapterIndex + 1} / {FEATURE_REGISTRY.length}
            </p>
            <h3 className="mt-2 text-[18px] font-medium text-slate-100">{chapter.title}</h3>
            <div className="mt-5 space-y-4">
              {chapter.body.map((paragraph) => (
                <p key={paragraph} className="max-w-2xl text-[12px] leading-[1.9] text-slate-300 sm:text-[13px]">
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="mt-8 flex justify-between border-t border-neutral-800 pt-4">
              <button type="button" disabled={chapterIndex === 0} onClick={() => setChapterIndex((index) => Math.max(0, index - 1))} className="border border-neutral-800 px-3 py-2 font-mono text-[8px] text-slate-400 disabled:opacity-30">
                BAB SEBELUMNYA
              </button>
              <button type="button" disabled={chapterIndex === FEATURE_REGISTRY.length - 1} onClick={() => setChapterIndex((index) => Math.min(FEATURE_REGISTRY.length - 1, index + 1))} className="border border-sky-400/25 px-3 py-2 font-mono text-[8px] text-sky-200 disabled:opacity-30">
                BAB BERIKUTNYA
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
