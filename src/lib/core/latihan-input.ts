// Validasi kiriman hasil latihan dari HP. Batas kewajaran per jenis/durasi diperiksa lagi di saveLatihan.
import { z } from "zod";
import { DURASI_LATIHAN, JENIS_LATIHAN, type Bagian } from "./latihan";
import type { SudokuSimpan } from "./latihan-simpan";

const seri = z
  .string()
  .max(4000, "Data latihan terlalu panjang.")
  .transform((text, ctx): Bagian[] => {
    try {
      const raw = JSON.parse(text) as unknown;
      if (Array.isArray(raw) && raw.length >= 1 && raw.length <= 60 && raw.every((x) => Array.isArray(x) && x.length === 2 && x.every(Number.isInteger))) {
        return (raw as [number, number][]).map(([benar, jawab]) => ({ benar, jawab }));
      }
    } catch {
      // jatuh ke pesan di bawah
    }
    ctx.addIssue({ code: "custom", message: "Data latihan tidak terbaca." });
    return z.NEVER;
  });

/** Sudoku: {"huruf": boolean, "soal": [{"soal": "81 angka", "isian": "81 angka"}]}. Dinilai ulang di server. */
const sudoku = z
  .string()
  .max(4000, "Data Sudoku terlalu panjang.")
  .optional()
  .transform((text, ctx): SudokuSimpan | undefined => {
    if (!text) return undefined;
    try {
      const raw = JSON.parse(text) as { huruf?: unknown; soal?: unknown };
      const soal = Array.isArray(raw.soal) ? raw.soal : [];
      const teks = (v: unknown) => typeof v === "string" && /^[0-9]{81}$/.test(v);
      if (typeof raw.huruf === "boolean" && soal.length >= 1 && soal.length <= 10 && soal.every((q) => q && teks(q.soal) && teks(q.isian))) {
        return { huruf: raw.huruf, soal: soal.map((q) => ({ soal: String(q.soal), isian: String(q.isian) })) };
      }
    } catch {
      // jatuh ke pesan di bawah
    }
    ctx.addIssue({ code: "custom", message: "Data Sudoku tidak terbaca." });
    return z.NEVER;
  });

export const latihanInput = z.object({
  jenis: z.enum(JENIS_LATIHAN, { message: "Jenis latihan tidak dikenal." }),
  durasi: z.enum(DURASI_LATIHAN, { message: "Durasi latihan tidak dikenal." }),
  mulai: z.string().max(40).default(""),
  detik: z.coerce.number().int().min(5).max(4000),
  seri,
  sudoku,
});
