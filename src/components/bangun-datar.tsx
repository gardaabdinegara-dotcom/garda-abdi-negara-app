// Sepuluh bangun datar untuk Pauli bangun datar, sesuai kunci dari kertas klien (nomor 1 sampai 10).
// SVG garis yang mengikuti warna teks; tanpa hook, jadi aman dipakai di server dan di HP.

export const NAMA_BANGUN: Record<number, string> = {
  1: "persegi",
  2: "segitiga",
  3: "persegi panjang",
  4: "elips",
  5: "segi enam bertitik",
  6: "jajar genjang",
  7: "hati",
  8: "trapesium",
  9: "segitiga terbalik",
  10: "lingkaran bertitik",
};

export const NILAI_BANGUN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

function Bentuk({ nilai }: { nilai: number }) {
  switch (nilai) {
    case 1:
      return <rect x="10" y="10" width="20" height="20" />;
    case 2:
      return <path d="M20 7 33 32H7z" />;
    case 3:
      return <rect x="5" y="12" width="30" height="16" />;
    case 4:
      return <ellipse cx="20" cy="20" rx="15" ry="9" />;
    case 5:
      return (
        <>
          <path d="M34 20 27 32H13L6 20 13 8h14z" />
          <circle className="bd-isi" cx="20" cy="20" r="2.6" />
        </>
      );
    case 6:
      return <path d="M13 11h22l-8 18H5z" />;
    case 7:
      return <path d="M20 33C9 25 5 18 9 12c3.5-5 9.5-4 11 1 1.5-5 7.5-6 11-1 4 6 0 13-11 21z" />;
    case 8:
      return <path d="M14 11h12l8 18H6z" />;
    case 9:
      return <path d="M7 8h26L20 33z" />;
    case 10:
      return (
        <>
          <circle cx="20" cy="20" r="13" />
          <circle className="bd-isi" cx="20" cy="20" r="2.6" />
        </>
      );
    default:
      return null;
  }
}

export function BangunDatar({ nilai, className = "bd" }: { nilai: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <Bentuk nilai={nilai} />
    </svg>
  );
}

/** Tabel kunci: bangun datar dan nomornya, dua baris lima kolom. */
export function KunciBangun({ besar = false }: { besar?: boolean }) {
  return (
    <div className={besar ? "bd-kunci is-besar" : "bd-kunci"} role="img" aria-label={NILAI_BANGUN.map((n) => `${NAMA_BANGUN[n]} ${n}`).join(", ")}>
      {NILAI_BANGUN.map((n) => (
        <div key={n}>
          <BangunDatar nilai={n} />
          <span>{n}</span>
        </div>
      ))}
    </div>
  );
}
