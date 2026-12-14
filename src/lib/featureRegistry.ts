export type FeatureRegistryEntry = {
  id: string;
  title: string;
  body: readonly string[];
};

export const FEATURE_REGISTRY: readonly FeatureRegistryEntry[] = [
  {
    id: "globe-country-profile",
    title: "Globe 3D & Profil Negara",
    body: [
      "Putar globe dengan drag, lalu zoom untuk menelusuri kawasan dan negara. Gunakan kotak pencarian di header untuk menemukan negara, kota, selat, atau ticker yang didukung.",
      "Pilih negara pada globe untuk membuka profil makro dan berita terkait. Panel intelijen merangkum konteks negara, indikator yang tersedia, sumber, serta sinyal risiko.",
      "Gunakan tab GLOBE RADAR untuk kembali ke peta. Data yang tidak tersedia atau sedang offline ditandai apa adanya, bukan diisi dengan angka perkiraan.",
    ],
  },
  {
    id: "maritime-corridors",
    title: "Jalur Laut & 4 Warna Kapal",
    body: [
      "Tab MARITIME INTEL menampilkan lima koridor strategis: Malaka, Hormuz, Suez, Bab el-Mandeb, dan Panama. Tombol pill di bagian atas drawer mengganti koridor terpilih serta memusatkan peta.",
      "Warna kapal: oranye = crude tanker, cyan = container, hijau = LNG carrier, dan kuning = bulk carrier. Pesawat ditampilkan dengan simbol/warna berbeda.",
      "Digitraffic menyediakan posisi AIS terpisah untuk perairan Finlandia; data tersebut tidak menambah hitungan lima koridor strategis. Ketersediaan statistik koridor bergantung pada sumber AIS khususnya.",
    ],
  },
  {
    id: "markets-macro",
    title: "Markets, Macro & Fear/Greed",
    body: [
      "MARKETS & MACRO mengelompokkan energi, logam, saham AS dan suku bunga, serta FX dan aset digital. Harga, perubahan harian, dan sparkline berasal dari quote yang tersedia.",
      "Fear & Greed menampilkan indeks sentimen crypto Alternative.me. Nilai ini bukan ukuran kepastian arah harga; bila sumber gagal, aplikasi menampilkan data tidak tersedia.",
      "Quick Asset & FX Converter menerima nominal seperti “1 BTC”, “1000 USD”, atau “10 oz Gold”, lalu mengestimasi nilai USD dan IDR dari quote yang dimuat.",
      "Panel Prediction Markets membaca probabilitas YES sebagai harga pasar, bukan kepastian. Gunakan volume dan likuiditas sebagai konteks, bukan sebagai jaminan hasil.",
      "Sesi Tokyo, London, dan New York dihitung dari waktu UTC ke zona waktu lokal masing-masing termasuk perubahan daylight saving. Jamnya indikatif dan tidak mencakup semua hari libur atau jeda perdagangan.",
    ],
  },
  {
    id: "economic-calendar",
    title: "Economic Calendar & Bank Sentral",
    body: [
      "ECONOMIC CALENDAR mengelompokkan rilis makro AS, Indonesia, dan China serta menyediakan filter dampak dan kawasan. Waktu ditampilkan dalam UTC dan WIB bila jadwal tersedia.",
      "Kolom previous dan forecast hanya diisi ketika ada sumber data yang tersedia. Jadwal indikatif perlu diverifikasi terhadap kalender resmi bank sentral atau lembaga statistik sebelum digunakan.",
      "Panel menampilkan yield Treasury dari chart Yahoo Finance serta snapshot suku bunga acuan yang diberi label referensi. Snapshot bukan data live; verifikasi ke bank sentral sebelum digunakan.",
    ],
  },
  {
    id: "crypto-derivatives",
    title: "Crypto Derivatives & Funding Rate",
    body: [
      "CRYPTO DERIVATIVES merangkum kapitalisasi pasar dan dominasi Bitcoin dari CoinGecko, serta kontrak perpetual OKX berdasarkan volume 24 jam. Funding live tersedia untuk 15 kontrak teratas; baris lain dapat menampilkan estimasi basis mark-to-index yang bukan ramalan funding.",
      "Funding rate positif/negatif menunjukkan pembayaran periodik antar posisi long dan short; angka tersebut bukan sinyal mandiri untuk membuka posisi. Open interest adalah kontrak terbuka, bukan volume transaksi.",
      "Top Movers membandingkan perubahan 24 jam aset yang dikembalikan provider. Rate limit atau data parsial ditandai melalui status feed dan tidak diisi dengan angka simulasi.",
    ],
  },
  {
    id: "whale-tracker",
    title: "On-Chain Whale Tracker",
    body: [
      "WHALE TRACKER mengamati transaksi Bitcoin publik yang nilai estimasinya melampaui $500.000. Klasifikasi: WHALE mulai $500K, MEGA WHALE mulai $5M, dan MEGALODON mulai $25M.",
      "Filter ukuran menyaring transaksi pada tape. Nilai USD merupakan estimasi dari jumlah output dan harga BTC/USD saat data diproses.",
      "Label exchange hanya dipasang bila alamat input/output cocok dengan alamat publik yang dikonfigurasi. Identifikasi alamat terbatas dan tidak membuktikan pemilik atau maksud transaksi.",
    ],
  },
  {
    id: "news-terminal",
    title: "News Terminal & Copy Brief",
    body: [
      "NEWS TERMINAL menyediakan filter kategori, toggle dampak tinggi, badge aset terdampak, serta cluster sumber terkait untuk meninjau liputan berita.",
      "Pilih berita untuk membaca ringkasan publik, sentimen, aset yang terpetakan, dan membuka sumber. Ketersediaan teks lengkap bergantung pada feed dan hak penggunaan konten.",
      "COPY BRIEF menyalin headline/ringkasan atau nominal transaksi, aset, dan tautan AETHER TERMINAL ke clipboard untuk dibagikan ke komunitas.",
    ],
  },
  {
    id: "quant-lab",
    title: "QUANT LAB // Portfolio",
    body: [
      "QUANT LAB menghitung statistik dari harga historis harian Yahoo Finance setelah semua aset diselaraskan pada tanggal UTC yang sama. Tanggal tanpa observasi bersama dibuang.",
      "Masukkan ticker, bobot portofolio yang berjumlah satu, horizon 1 bulan–30 tahun, dan tingkat bebas risiko tahunan. Hasil Monte Carlo bersifat deterministik untuk seed yang sama, tetapi bukan ramalan atau jaminan hasil.",
      "Volatilitas, Sharpe, Sortino, drawdown, VaR/CVaR historis, dan kuantil simulasi bergantung pada panjang serta kualitas data historis yang tersedia.",
    ],
  },
  {
    id: "quantum-readiness",
    title: "QUANTUM READINESS // Crypto Audit",
    body: [
      "Tab QUANTUM READINESS menampilkan acuan NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), dan FIPS 205 (SLH-DSA), beserta bobot pemeriksaan algoritma tanda tangan, migrasi, paparan public key ledger, dan dependensi kustodian.",
      "Skor tetap tidak dinilai sampai bukti implementasi dapat diverifikasi. Metadata rilis publik GitHub adalah informasi status repositori, bukan bukti audit kriptografi.",
    ],
  },
];
