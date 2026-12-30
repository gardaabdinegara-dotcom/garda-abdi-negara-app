// Latihan menyimak: naskah dibacakan suara bawaan perangkat, jawaban siswa disimpan di tab Pengaturan
// (kunci `dengar_siswa:<siswa_id>`), jadi tidak ada tab atau kolom baru di spreadsheet.
import type { OperationContext, OperationOutcome } from "../data/coordinator";
import { AppError, type Tables } from "../data/types";
import { benarNaskah, type JawabanDengar, type NaskahDengar, type PaketDengar } from "../dengar-hitung";
import { DENGAR } from "./dengar-data";
import { ownStudentIds } from "./permissions";
import { bacaJson, canBacaModul, objek, tulis } from "./ruang-belajar";
import { forbidden, notFound } from "./table-ops";
import type { Actor } from "./types";

export type { JawabanDengar, PaketDengar } from "../dengar-hitung";

export const paketDengar = (modulId: string): PaketDengar | null => (Object.hasOwn(DENGAR, modulId) ? DENGAR[modulId]! : null);
export const dengarKey = (siswaId: string) => `dengar_siswa:${siswaId}`;

const sah = (n: NaskahDengar | undefined, paket: PaketDengar, jawaban: unknown): jawaban is number[] =>
  Boolean(n?.soal.length) && Array.isArray(jawaban) && jawaban.length === n!.soal.length && jawaban.every((x, i) => Number.isInteger(x) && x >= 0 && x < paket.soal[n!.soal[i]! - 1]!.pilihan.length);

export function bacaJawabanDengar(t: Tables, siswaId: string, modulId: string): JawabanDengar {
  const paket = paketDengar(modulId);
  if (!paket) return {};
  const raw = objek(objek(bacaJson(t, dengarKey(siswaId)))[modulId]);
  return Object.fromEntries(paket.naskah.filter((n) => sah(n, paket, raw[n.nomor])).map((n) => [n.nomor, raw[n.nomor] as number[]]));
}

export interface HasilDengar {
  benar: number;
  dikerjakan: number;
  total: number;
}

export function hasilDengar(paket: PaketDengar, jawaban: JawabanDengar): HasilDengar {
  const hasil = { benar: 0, dikerjakan: 0, total: paket.soal.length };
  for (const n of paket.naskah) {
    const j = jawaban[n.nomor];
    if (!j || !n.soal.length) continue;
    hasil.dikerjakan += n.soal.length;
    hasil.benar += benarNaskah(paket, n, j);
  }
  return hasil;
}

/** Menyimpan jawaban satu naskah. Mengerjakan lagi mengganti jawaban lama. */
export function simpanJawabanDengar(t: Tables, input: { modul: string; nomor: string; jawaban: readonly number[] }, ctx: OperationContext, actor: Actor): OperationOutcome {
  const siswaId = actor.user.peran === "SISWA" ? ownStudentIds(actor)[0] : undefined;
  const paket = paketDengar(input.modul);
  if (!paket) throw notFound("Latihan menyimak");
  if (!siswaId || !canBacaModul(t, actor, input.modul)) throw forbidden("Latihan ini belum dibuka untukmu.");
  const n = paket.naskah.find((x) => x.nomor === input.nomor);
  if (!sah(n, paket, input.jawaban)) throw new AppError("Jawab semua soalnya dulu.");
  const semua = objek(bacaJson(t, dengarKey(siswaId)));
  const baru = { ...bacaJawabanDengar(t, siswaId, input.modul), [input.nomor]: [...input.jawaban] };
  return tulis(t, dengarKey(siswaId), { ...semua, [input.modul]: baru }, "Nilai tersimpan.", ctx);
}
