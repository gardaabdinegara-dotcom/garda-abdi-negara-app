// Sudoku 9×9 untuk latihan psikotes: pembuat soal (satu jawaban pasti), pemecah, dan penilaian.
// Murni (tanpa DOM, tanpa jam). HP membuat soal; server memecahkan ulang soal yang dikirim untuk menghitung nilai,
// jadi jumlah benar tidak dipercaya dari HP. Papan = 81 angka baris demi baris, 0 = kotak kosong.
import { AppError } from "../data/types";
import type { DurasiLatihan } from "./latihan";
import { acakUrutan, type Acak } from "./latihan-soal";

export type Papan = number[];

export const HURUF_SUDOKU = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;

/** Tingkat soal per durasi: banyak angka yang sudah tersedia, dan batas minimal kotak kosong saat diperiksa server. */
export const TINGKAT_SUDOKU: Record<DurasiLatihan, { nama: string; berikan: number; minKosong: number }> = {
  singkat: { nama: "mudah", berikan: 40, minKosong: 38 },
  standar: { nama: "sedang", berikan: 32, minKosong: 46 },
  asli: { nama: "sulit", berikan: 28, minKosong: 50 },
};

const BARIS = Array.from({ length: 81 }, (_, i) => Math.floor(i / 9));
const KOLOM = Array.from({ length: 81 }, (_, i) => i % 9);
const KOTAK = Array.from({ length: 81 }, (_, i) => Math.floor(BARIS[i]! / 3) * 3 + Math.floor(KOLOM[i]! / 3));
const SEMUA = 0b1111111110; // bit 1 sampai 9

const jumlahBit = (m: number) => {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
};

/** Teks tampilan satu nilai: "5" atau "E" (mode huruf). 0 = kosong. */
export const labelSudoku = (v: number, huruf: boolean) => (v >= 1 && v <= 9 ? (huruf ? HURUF_SUDOKU[v - 1]! : String(v)) : "");

export const teksPapan = (p: readonly number[]) => p.join("");
export const papanDariTeks = (s: string): Papan => [...s].map(Number);
export const sahTeks = (s: unknown): s is string => typeof s === "string" && /^[0-9]{81}$/.test(s);

/** Sel lain di baris, kolom, atau kotak 3×3 yang sama (untuk sorotan di layar). */
export const sekelompok = (a: number, b: number) => BARIS[a] === BARIS[b] || KOLOM[a] === KOLOM[b] || KOTAK[a] === KOTAK[b];

/**
 * Mencari jawaban dengan backtracking (sel dengan pilihan paling sedikit dulu). Berhenti setelah `batas` jawaban,
 * jadi `batas: 2` cukup untuk memastikan jawabannya tunggal. `acak` mengacak urutan coba (untuk membuat papan baru).
 */
export function cariJawaban(papan: readonly number[], batas = 2, acak?: Acak): { jumlah: number; jawaban: Papan | null } {
  const p = [...papan];
  const baris = new Array<number>(9).fill(0);
  const kolom = new Array<number>(9).fill(0);
  const kotak = new Array<number>(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = p[i]!;
    if (!v) continue;
    const bit = 1 << v;
    if (v < 1 || v > 9 || baris[BARIS[i]!]! & bit || kolom[KOLOM[i]!]! & bit || kotak[KOTAK[i]!]! & bit) return { jumlah: 0, jawaban: null };
    baris[BARIS[i]!]! |= bit;
    kolom[KOLOM[i]!]! |= bit;
    kotak[KOTAK[i]!]! |= bit;
  }
  let jumlah = 0;
  let jawaban: Papan | null = null;
  const NILAI = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  const cari = (): boolean => {
    let sel = -1;
    let calon = 0;
    let paling = 10;
    for (let i = 0; i < 81; i++) {
      if (p[i]) continue;
      const m = SEMUA & ~(baris[BARIS[i]!]! | kolom[KOLOM[i]!]! | kotak[KOTAK[i]!]!);
      const n = jumlahBit(m);
      if (n < paling) {
        paling = n;
        sel = i;
        calon = m;
        if (n <= 1) break;
      }
    }
    if (sel === -1) {
      jumlah++;
      jawaban ??= [...p];
      return jumlah >= batas;
    }
    if (paling === 0) return false;
    for (const v of acak ? acakUrutan(NILAI, acak) : NILAI) {
      const bit = 1 << v;
      if (!(calon & bit)) continue;
      p[sel] = v;
      baris[BARIS[sel]!]! |= bit;
      kolom[KOLOM[sel]!]! |= bit;
      kotak[KOTAK[sel]!]! |= bit;
      if (cari()) return true;
      p[sel] = 0;
      baris[BARIS[sel]!]! &= ~bit;
      kolom[KOLOM[sel]!]! &= ~bit;
      kotak[KOTAK[sel]!]! &= ~bit;
    }
    return false;
  };
  cari();
  return { jumlah, jawaban };
}

/** Papan penuh yang sah, acak. */
export function papanPenuh(acak: Acak): Papan {
  return cariJawaban(new Array<number>(81).fill(0), 1, acak).jawaban!;
}

/**
 * Soal dengan tepat `berikan` angka tersedia dan satu jawaban pasti. Kotak dikosongkan satu per satu dalam urutan acak;
 * bila jawabannya jadi tidak tunggal, kotak itu dikembalikan. Bila belum tercapai, papan baru dicoba.
 */
export function buatSoal(acak: Acak, berikan: number): { soal: Papan; jawaban: Papan } {
  let terbaik: { soal: Papan; jawaban: Papan; isi: number } | null = null;
  for (let coba = 0; coba < 12; coba++) {
    const jawaban = papanPenuh(acak);
    const soal = [...jawaban];
    let isi = 81;
    for (const i of acakUrutan(Array.from({ length: 81 }, (_, k) => k), acak)) {
      if (isi <= berikan) break;
      const v = soal[i]!;
      soal[i] = 0;
      if (cariJawaban(soal, 2).jumlah === 1) isi--;
      else soal[i] = v;
    }
    if (isi <= berikan) return { soal, jawaban };
    if (!terbaik || isi < terbaik.isi) terbaik = { soal, jawaban, isi };
  }
  return { soal: terbaik!.soal, jawaban: terbaik!.jawaban };
}

export interface NilaiSudoku {
  kosong: number;
  /** Kotak kosong yang sudah diisi. */
  jawab: number;
  benar: number;
  jawaban: Papan;
}

/**
 * Nilai satu soal dari teks soal dan isian (masing-masing 81 angka, 0 = kosong). Angka bawaan soal harus tetap,
 * dan soal harus punya tepat satu jawaban. Kesalahan dilempar sebagai AppError (pesan untuk siswa).
 */
export function nilaiSudoku(soal: string, isian: string): NilaiSudoku {
  if (!sahTeks(soal) || !sahTeks(isian)) throw new AppError("Data Sudoku tidak terbaca.");
  const s = papanDariTeks(soal);
  const x = papanDariTeks(isian);
  if (s.some((v, i) => v !== 0 && x[i] !== v)) throw new AppError("Data Sudoku tidak wajar.");
  const r = cariJawaban(s, 2);
  if (r.jumlah !== 1 || !r.jawaban) throw new AppError("Soal Sudoku tidak sah.");
  let kosong = 0;
  let jawab = 0;
  let benar = 0;
  for (let i = 0; i < 81; i++) {
    if (s[i]) continue;
    kosong++;
    if (!x[i]) continue;
    jawab++;
    if (x[i] === r.jawaban[i]) benar++;
  }
  return { kosong, jawab, benar, jawaban: r.jawaban };
}
