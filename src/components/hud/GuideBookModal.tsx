"use client";

import { useEffect, useState } from "react";
import { BookOpen, X } from "lucide-react";

const chapters = [
  {
    title: "Globe 3D & Profil Negara",
    body: [
      "Putar globe dengan drag, lalu zoom untuk menelusuri kawasan dan negara. Gunakan kotak pencarian di header untuk menemukan negara, kota, selat, atau ticker yang didukung.",
      "Pilih negara pada globe untuk membuka profil makro dan berita terkait. Panel intelijen merangkum konteks negara, indikator yang tersedia, sumber, serta sinyal risiko.",
      "Gunakan tab GLOBE RADAR untuk kembali ke peta. Data yang tidak tersedia atau sedang offline ditandai apa adanya, bukan diisi dengan angka perkiraan.",
    ],
  },
  {
    title: "Jalur Laut & Warna Kapal",
    body: [
      "Tab MARITIME INTEL menampilkan koridor strategis Malaka, Hormuz, Suez, Bab el-Mandeb, dan Panama. Pilih koridor untuk melihat ringkasan aktivitas serta berita maritim.",
      "Warna marker kapal: oranye = crude tanker, cyan = container, hijau = LNG carrier, dan kuning = bulk carrier. Pesawat ditampilkan dengan simbol/warna berbeda.",
      "Ketersediaan posisi AIS dan statistik koridor bergantung pada cakupan sumber. Perhatikan label live, modeled, dan catatan sumber sebelum menarik kesimpulan.",
    ],
  },
  {
    title: "Markets, Macro & Sesi Bursa",
    body: [
      "MARKETS & MACRO mengelompokkan energi, logam, saham AS dan suku bunga, serta FX dan aset digital. Harga, perubahan harian, dan sparkline berasal dari quote yang tersedia.",
      "Strip katalis menghitung waktu menuju rilis CPI, NFP, dan inventori minyak EIA. Jadwal merupakan kalender perkiraan UTC; periksa jadwal resmi sebelum pengambilan keputusan.",
      "Quick Asset & FX Converter menerima nominal seperti “1 BTC”, “1000 USD”, atau “10 oz Gold”, lalu mengestimasi nilai USD dan IDR dari quote yang dimuat.",
      "Sesi Tokyo, London, dan New York di header dihitung dari waktu UTC ke zona waktu lokal masing-masing, termasuk perubahan daylight saving. Jamnya indikatif dan tidak menyesuaikan semua hari libur atau jeda perdagangan.",
    ],
  },
  {
    title: "Prediction Markets & Fear/Greed",
    body: [
      "Prediction Markets menampilkan probabilitas YES dari event yang tersedia. Probabilitas adalah harga pasar, bukan kepastian; volume dan likuiditas memengaruhi kualitas sinyal.",
      "Crypto Fear & Greed adalah indeks sentimen historis yang dipublikasikan Alternative.me. Jika penyedia gagal, panel menampilkan status tidak tersedia dan tidak mengganti data dengan nilai rekaan.",
      "Badge Risk-On/Risk-Off adalah pembacaan ringkas berdasarkan perubahan harian VIX, Gold, dan Bitcoin. Gunakan sebagai petunjuk, bukan rekomendasi atau prediksi.",
    ],
  },
  {
    title: "On-Chain Whale Tracker",
    body: [
      "WHALE TRACKER mengamati transaksi Bitcoin publik yang nilai estimasinya melampaui $500.000. Nilai USD menggunakan harga BTC yang dimuat saat data diproses.",
      "Label ukuran: WHALE mulai $500K, MEGA WHALE mulai $5M, dan MEGALODON mulai $25M. Filter ukuran membantu menyaring tape transaksi.",
      "Transaksi publik tidak mengungkap pemilik atau arah aliran dana dengan sendirinya. Label alamat watchlist bersifat belum terverifikasi; saldo alamat bukan bukti kepemilikan institusi.",
    ],
  },
  {
    title: "News Terminal & Copy Brief",
    body: [
      "NEWS TERMINAL menyediakan filter kategori berita dan tag aset terdampak. Clustering sumber terkait membantu menemukan liputan berulang atas cerita yang sama.",
      "Pilih berita untuk membaca ringkasan publik, sentimen, aset yang terpetakan, serta membuka tautan sumber. Konten yang tidak tersedia tetap dapat dibaca di situs penerbit.",
      "Gunakan COPY BRIEF untuk menyalin headline atau ringkasan transaksi beserta konteks aset dan tautan AETHER TERMINAL. Tempelkan hasilnya ke kanal komunitas pilihan Anda.",
    ],
  },
];

export default function GuideBookModal({ onClose }: { onClose: () => void }) {
  const [chapterIndex, setChapterIndex] = useState(0);
  const chapter = chapters[chapterIndex];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
              <p className="font-mono text-[8px] tracking-[0.16em] text-sky-300">AETHER TERMINAL // FIELD GUIDE</p>
              <h2 id="guide-book-title" className="mt-1 text-[14px] font-medium text-slate-100">PANDUAN PENGGUNA</h2>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup Guide Book" className="grid h-8 w-8 place-items-center border border-neutral-800 text-slate-400 hover:text-white">
            <X size={14} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 md:grid-cols-[210px_minmax(0,1fr)]">
          <nav aria-label="Bab panduan" className="custom-scrollbar flex gap-1 overflow-x-auto border-b border-neutral-800 p-2 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:p-3">
            {chapters.map((item, index) => (
              <button
                key={item.title}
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
            <p className="font-mono text-[8px] tracking-[0.16em] text-slate-600">BAB {chapterIndex + 1} / 6</p>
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
              <button type="button" disabled={chapterIndex === chapters.length - 1} onClick={() => setChapterIndex((index) => Math.min(chapters.length - 1, index + 1))} className="border border-sky-400/25 px-3 py-2 font-mono text-[8px] text-sky-200 disabled:opacity-30">
                BAB BERIKUTNYA
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
