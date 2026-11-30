// Menyimpan hasil latihan psikotes. Skor tidak dipercaya dari HP: server menghitung ulang dari data per bagian.
import type { OperationContext, OperationOutcome } from "../data/coordinator";
import { AppError, type Row, type Tables } from "../data/types";
import { localClock } from "./akademik";
import { DEFAULT_SETTINGS } from "../data/schema";
import { hitungHasil, isDurasi, isJenis, PRESET, type Bagian, type DurasiLatihan, type HasilLatihan, type JenisLatihan } from "./latihan";
import { nilaiSudoku, TINGKAT_SUDOKU } from "./sudoku";
import { created, find, forbidden } from "./table-ops";
import { linkedStudentIds, toStudent, type Actor } from "./types";
import { num, str } from "../data/rows";

/**
 * Tab yang dibaca saat menyimpan. Latihan_Psikotes sengaja tidak dibaca: tab itu diperlakukan seperti log
 * (hanya ditambah satu baris lewat appendCells), jadi menyimpan tetap ringan walau riwayat latihan sudah ribuan baris
 * dan banyak siswa menyimpan bersamaan.
 */
export const LATIHAN_TABLES = ["Pengaturan", "Siswa"] as const;

export interface LatihanInput {
  jenis: string;
  durasi: string;
  /** Waktu mulai (ISO). */
  mulai: string;
  /** Lama mengerjakan dalam detik. */
  detik: number;
  /** Jumlah benar & dijawab per kolom/interval. */
  seri: Bagian[];
  /** Sudoku: soal dan isian akhir; server menilai ulang dari sini (seri dari HP diabaikan). */
  sudoku?: SudokuSimpan;
}

/** Soal dan isian Sudoku (81 angka, 0 = kosong) serta mode tampilan huruf/angka. */
export interface SudokuSimpan {
  huruf: boolean;
  soal: { soal: string; isian: string }[];
}

export interface Latihan extends HasilLatihan {
  latihan_id: string;
  siswa_id: string;
  jenis: JenisLatihan;
  durasi: DurasiLatihan;
  tanggal: string;
  mulai: string;
  detik: number;
  seri: Bagian[];
  /** Hanya Sudoku. */
  sudoku?: SudokuSimpan;
}

/**
 * Membaca seri dari teks JSON [[benar, jawab], ...]; data rusak menjadi kosong.
 * Sudoku menyimpan [benar, jawab, kosong, soal, isian, "H"|"A"] per soal.
 */
export function parseSeri(text: unknown): Bagian[] {
  try {
    const raw = JSON.parse(String(text || "[]")) as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.map((x) => {
      if (!Array.isArray(x)) return { benar: 0, jawab: 0 };
      const b = { benar: Number(x[0]) || 0, jawab: Number(x[1]) || 0 };
      return typeof x[2] === "number" ? { ...b, kosong: x[2] } : b;
    });
  } catch {
    return [];
  }
}

/** Soal dan isian Sudoku dari seri_json; null bila tidak ada atau rusak. */
export function parseSudoku(text: unknown): SudokuSimpan | null {
  try {
    const raw = JSON.parse(String(text || "[]")) as unknown;
    if (!Array.isArray(raw) || raw.length === 0) return null;
    const soal: SudokuSimpan["soal"] = [];
    for (const x of raw) {
      if (!Array.isArray(x) || typeof x[3] !== "string" || typeof x[4] !== "string") return null;
      soal.push({ soal: x[3], isian: x[4] });
    }
    return { huruf: Array.isArray(raw[0]) && raw[0][5] === "H", soal };
  } catch {
    return null;
  }
}

export function toLatihan(row: Row): Latihan {
  const jenis = isJenis(row.jenis) ? row.jenis : "kraepelin";
  const seri = parseSeri(row.seri_json);
  const detik = num(row.detik, 0);
  const sudoku = jenis === "sudoku" ? parseSudoku(row.seri_json) : null;
  return {
    ...(sudoku ? { sudoku } : {}),
    ...hitungHasil(jenis, seri, detik),
    latihan_id: str(row.latihan_id),
    siswa_id: str(row.siswa_id),
    jenis,
    durasi: isDurasi(row.durasi) ? row.durasi : "standar",
    tanggal: str(row.tanggal),
    mulai: str(row.mulai),
    detik,
    seri,
  };
}

/** Siswa menyimpan satu latihan. Batas kewajaran mencegah data aneh masuk ke spreadsheet. */
export function saveLatihan(t: Tables, input: LatihanInput, ctx: OperationContext, actor: Actor): OperationOutcome {
  if (actor.user.peran !== "SISWA") throw forbidden("Hasil latihan hanya disimpan untuk akun siswa.");
  const siswaId = linkedStudentIds(actor, "SISWA")[0];
  if (!siswaId) throw new AppError("Akun ini belum ditautkan ke data siswa. Hubungi admin.");
  const student = find(t, "Siswa", "siswa_id", siswaId);
  if (!student || !toStudent(student.row).aktif) throw new AppError("Data siswa tidak aktif.");
  if (!isJenis(input.jenis)) throw new AppError("Jenis latihan tidak dikenal.");
  if (!isDurasi(input.durasi)) throw new AppError("Durasi latihan tidak dikenal.");
  const preset = PRESET[input.jenis][input.durasi];
  let seri: Bagian[];
  let seriJson: unknown[];
  if (input.jenis === "sudoku") {
    // Nilai Sudoku dihitung ulang dari soal dan isian; jumlah benar dari HP tidak dipakai.
    const daftar = (input.sudoku?.soal ?? []).slice(0, preset.bagian);
    if (daftar.length === 0) throw new AppError("Data Sudoku tidak terbaca.");
    const nilai = daftar.map((q) => nilaiSudoku(q.soal, q.isian));
    if (nilai.some((n) => n.kosong < TINGKAT_SUDOKU[input.durasi as DurasiLatihan].minKosong)) throw new AppError("Soal Sudoku tidak wajar.");
    seri = nilai.map((n) => ({ benar: n.benar, jawab: n.jawab, kosong: n.kosong }));
    if (seri.every((x) => x.jawab === 0)) throw new AppError("Belum ada jawaban untuk disimpan.");
    const mode = input.sudoku?.huruf ? "H" : "A";
    seriJson = nilai.map((n, i) => [n.benar, n.jawab, n.kosong, daftar[i]!.soal, daftar[i]!.isian, mode]);
  } else {
    seri = (input.seri ?? []).slice(0, preset.bagian);
    if (seri.length === 0) throw new AppError("Belum ada jawaban untuk disimpan.");
    for (const s of seri) {
      if (!Number.isInteger(s.benar) || !Number.isInteger(s.jawab) || s.benar < 0 || s.jawab < s.benar || s.jawab > 400) {
        throw new AppError("Data latihan tidak wajar.");
      }
    }
    seriJson = seri.map((s) => [s.benar, s.jawab]);
  }
  const batasDetik = preset.bagian * preset.detik + 30;
  const detik = Math.round(Number(input.detik));
  if (!Number.isFinite(detik) || detik < 5 || detik > batasDetik) throw new AppError("Lama latihan tidak wajar.");
  const hasil = hitungHasil(input.jenis, seri, detik);
  const zona = str((t.Pengaturan ?? []).find((r) => r.key === "zona_waktu")?.value ?? DEFAULT_SETTINGS.zona_waktu) || "Asia/Jakarta";
  const mulai = Number.isFinite(Date.parse(input.mulai)) ? new Date(input.mulai).toISOString() : ctx.now;
  const row = {
    latihan_id: ctx.newId("LAT"),
    siswa_id: siswaId,
    jenis: input.jenis,
    durasi: input.durasi,
    tanggal: localClock(zona, ctx.now).date,
    mulai,
    detik,
    dijawab: hasil.dijawab,
    benar: hasil.benar,
    salah: hasil.salah,
    kecepatan: hasil.kecepatan,
    ketelitian: hasil.ketelitian,
    stabilitas: hasil.stabilitas,
    performa: hasil.performa,
    skor: hasil.skor,
    seri_json: JSON.stringify(seriJson),
    ...created(ctx),
  };
  (t.Latihan_Psikotes ??= []).push(row);
  return { entityType: "Latihan_Psikotes", entityId: row.latihan_id, message: `Hasil latihan disimpan. Skor ${hasil.skor}.`, after: row };
}
