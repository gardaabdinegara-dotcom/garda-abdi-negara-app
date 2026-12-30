// Ruang belajar per program: tujuh program di tiga instansi, daftar modul, status buka, program siswa, dan bagian yang sudah dibaca.
// Semuanya tersimpan di tab Pengaturan (kunci dan nilai), jadi tidak ada tab atau kolom baru di spreadsheet:
// - `konten_belajar`          : modul yang dibuka atau disembunyikan. Yang tidak tercatat berarti "segera hadir".
// - `program_siswa:<siswa_id>`: daftar program siswa, yang pertama sedang aktif.
// - `materi_siswa:<siswa_id>` : bagian modul yang sudah ditandai selesai.
// - `dengar_siswa:<siswa_id>` : jawaban latihan menyimak (lihat dengar.ts).
import type { OperationContext, OperationOutcome } from "../data/coordinator";
import { AppError, type Tables } from "../data/types";
import { MODUL } from "./modul-data";
import { ownStudentIds } from "./permissions";
import { find, forbidden, notFound, rows } from "./table-ops";
import type { Actor } from "./types";

export const MAPEL = {
  matematika: "Matematika",
  indonesia: "Bahasa Indonesia",
  inggris: "Bahasa Inggris",
  umum: "Pengetahuan Umum",
  kebangsaan: "Wawasan Kebangsaan",
  penalaran: "Penalaran",
  fisika: "Fisika",
  kimia: "Kimia",
  biologi: "Biologi",
  unhan: "Seleksi UNHAN",
} as const;
export type Mapel = keyof typeof MAPEL;

export interface Modul {
  id: string;
  mapel: Mapel;
  no: number;
  judul: string;
  /** Judul bagian dan satu kalimat isinya. */
  bagian: [string, string][];
  /** Halaman PDF tempat setiap bagian mulai. */
  halaman: number[];
}

/** Sampul yang mewakili satu mapel. */
export const WAJAH_MAPEL: Record<Mapel, string> = {
  matematika: "matematika-01-bilangan",
  indonesia: "indonesia-01-kalimat",
  inggris: "inggris-01-dasar",
  umum: "umum-01-geografi",
  kebangsaan: "kebangsaan-03-nkri",
  penalaran: "penalaran-03-logika",
  fisika: "fisika-03-energi",
  kimia: "kimia-04-larutan",
  biologi: "biologi-01-sel",
  unhan: "unhan-01-panduan",
};

export const PROGRAM_KEYS = ["akmil", "bintara-tni", "tamtama-tni", "akpol", "bintara-polri", "tamtama-polri", "unhan-s1"] as const;
export type ProgramKey = (typeof PROGRAM_KEYS)[number];

export const KELOMPOK = ["TNI", "Polri", "UNHAN"] as const;

export interface ProgramBelajar {
  nama: string;
  ket: string;
  kelompok: (typeof KELOMPOK)[number];
  tingkat: "akademi" | "bintara" | "tamtama";
  mapel: readonly Mapel[];
  sampul: readonly [string, string, string];
}

// Pembagian mapel mengikuti peta materi (26 Des 2026) dan belum dicocokkan dengan kisi-kisi resmi panitia.
const DASAR: readonly Mapel[] = ["matematika", "indonesia", "inggris", "umum", "kebangsaan"];
const POLRI: readonly Mapel[] = ["matematika", "inggris", "umum", "kebangsaan"];

export const PROGRAM: Record<ProgramKey, ProgramBelajar> = {
  akmil: { nama: "Akmil", ket: "Akademi Militer", kelompok: "TNI", tingkat: "akademi", mapel: [...DASAR, "penalaran", "fisika", "kimia", "biologi"], sampul: ["kimia-01-atom", "fisika-01-kinematika", "matematika-05-bangun"] },
  "bintara-tni": { nama: "Bintara TNI", ket: "Persiapan seleksi Bintara", kelompok: "TNI", tingkat: "bintara", mapel: DASAR, sampul: ["matematika-02-perbandingan", "umum-07-pertahanan", "kebangsaan-03-nkri"] },
  "tamtama-tni": { nama: "Tamtama TNI", ket: "Persiapan seleksi Tamtama", kelompok: "TNI", tingkat: "tamtama", mapel: DASAR, sampul: ["indonesia-01-kalimat", "kebangsaan-05-nusantara", "matematika-01-bilangan"] },
  akpol: { nama: "Akpol", ket: "Akademi Kepolisian", kelompok: "Polri", tingkat: "akademi", mapel: [...DASAR, "penalaran"], sampul: ["inggris-01-dasar", "penalaran-03-logika", "penalaran-04-gambar"] },
  "bintara-polri": { nama: "Bintara Polri", ket: "Persiapan seleksi Bintara", kelompok: "Polri", tingkat: "bintara", mapel: POLRI, sampul: ["inggris-02-tenses", "umum-06-kepolisian", "matematika-06-peluang"] },
  "tamtama-polri": { nama: "Tamtama Polri", ket: "Persiapan seleksi Tamtama", kelompok: "Polri", tingkat: "tamtama", mapel: POLRI, sampul: ["umum-02-sejarah", "kebangsaan-04-bhinneka", "matematika-03-aljabar"] },
  // Mapel mengikuti syarat rapor per prodi di penerimaan.idu.ac.id (30 Des 2026). Isi TKD-nya belum ada di sumber resmi.
  "unhan-s1": { nama: "UNHAN S1", ket: "Universitas Pertahanan RI", kelompok: "UNHAN", tingkat: "akademi", mapel: ["unhan", ...DASAR, "penalaran", "fisika", "kimia", "biologi"], sampul: ["unhan-01-panduan", "unhan-09-mental-ideologi", "unhan-11-kesamaptaan"] },
};

export const isProgram = (v: unknown): v is ProgramKey => (PROGRAM_KEYS as readonly unknown[]).includes(v);
export const isMapel = (v: unknown): v is Mapel => typeof v === "string" && Object.hasOwn(MAPEL, v);

/** Modul khusus instansi tertentu: Undang-Undang Kepolisian untuk Polri, pertahanan negara untuk TNI dan UNHAN. */
const KHUSUS: Record<string, readonly ProgramBelajar["kelompok"][]> = { "umum-06-kepolisian": ["Polri"], "umum-07-pertahanan": ["TNI", "UNHAN"] };

const BY_ID = new Map(MODUL.map((m) => [m.id, m]));
export const cariModul = (id: string): Modul | null => BY_ID.get(id) ?? null;
/** Modul UNHAN punya jumlah soal sendiri-sendiri, urut dari modul 1. */
const SOAL_UNHAN = [25, 25, 25, 30, 25, 20, 30, 25, 25, 12, 15];
/** Banyak soal latihan di akhir PDF modul. */
export const jumlahSoal = (m: Modul) => (m.mapel === "unhan" ? SOAL_UNHAN[m.no - 1]! : m.mapel === "penalaran" || m.id === "matematika-01-bilangan" ? 30 : 25);
export const sampulModul = (id: string) => `/brand/modul/${id}.webp`;
export const modulProgram = (p: ProgramKey, mapel?: Mapel): Modul[] =>
  PROGRAM[p].mapel
    .filter((m) => !mapel || m === mapel)
    .flatMap((m) => MODUL.filter((x) => x.mapel === m && (!KHUSUS[x.id] || KHUSUS[x.id]!.includes(PROGRAM[p].kelompok))));

// ---------------------------------------------------------------- Status konten

export type StatusModul = "buka" | "segera" | "sembunyi";
const STATUS: readonly StatusModul[] = ["buka", "segera", "sembunyi"];
export type StatusKonten = Record<string, StatusModul>;

export const KONTEN_KEY = "konten_belajar";
export const programKey = (siswaId: string) => `program_siswa:${siswaId}`;
export const materiKey = (siswaId: string) => `materi_siswa:${siswaId}`;

export function bacaJson(t: Tables, key: string): unknown {
  const text = String((t.Pengaturan ?? []).find((row) => row.key === key)?.value ?? "").trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const objek = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Status setiap modul. Tidak tercatat atau rusak = segera hadir, supaya tidak ada yang terbuka tanpa sengaja. */
export function bacaKonten(t: Tables): StatusKonten {
  const raw = objek(bacaJson(t, KONTEN_KEY));
  return Object.fromEntries(MODUL.map((m) => [m.id, STATUS.includes(raw[m.id] as StatusModul) ? (raw[m.id] as StatusModul) : "segera"]));
}

export function bacaProgramSiswa(t: Tables, siswaId: string): ProgramKey[] {
  const raw = bacaJson(t, programKey(siswaId));
  return Array.isArray(raw) ? [...new Set(raw.filter(isProgram))] : [];
}

export interface ProgresMateri {
  /** Modul yang terakhir ditandai. */
  terakhir: string | null;
  /** Nomor bagian (mulai 1) yang selesai, per modul. */
  modul: Record<string, number[]>;
}

export function bacaProgresMateri(t: Tables, siswaId: string): ProgresMateri {
  const raw = objek(bacaJson(t, materiKey(siswaId)));
  const modul: Record<string, number[]> = {};
  for (const [id, list] of Object.entries(objek(raw.modul))) {
    const m = cariModul(id);
    if (!m || !Array.isArray(list)) continue;
    const valid = [...new Set(list.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= m.bagian.length))].sort((a, b) => a - b);
    if (valid.length) modul[id] = valid;
  }
  return { terakhir: typeof raw.terakhir === "string" && cariModul(raw.terakhir) ? raw.terakhir : null, modul };
}

export const persenModul = (m: Modul, progres: ProgresMateri) => Math.round(((progres.modul[m.id]?.length ?? 0) / m.bagian.length) * 100);

/** Modul untuk "Lanjut belajar": terakhir dibaca bila belum selesai, lalu modul terbuka pertama yang belum selesai. */
export function modulLanjut(p: ProgramKey, konten: StatusKonten, progres: ProgresMateri): Modul | null {
  const buka = modulProgram(p).filter((m) => konten[m.id] === "buka");
  const belum = buka.filter((m) => persenModul(m, progres) < 100);
  return belum.find((m) => m.id === progres.terakhir) ?? belum.find((m) => persenModul(m, progres) > 0) ?? belum[0] ?? buka[0] ?? null;
}

// ---------------------------------------------------------------- Hak akses dan penyimpanan

export const canAturKonten = (actor: Actor) => actor.user.peran === "OWNER" || actor.user.peran === "ADMIN";

/** Siswa hanya membuka modul yang dibuka dan termasuk salah satu programnya. Owner dan admin boleh semua. */
export function canBacaModul(t: Tables, actor: Actor, modulId: string): boolean {
  if (!cariModul(modulId)) return false;
  if (canAturKonten(actor)) return true;
  if (actor.user.peran !== "SISWA" || bacaKonten(t)[modulId] !== "buka") return false;
  return ownStudentIds(actor).some((id) => bacaProgramSiswa(t, id).some((p) => modulProgram(p).some((m) => m.id === modulId)));
}

export function tulis(t: Tables, key: string, value: unknown, message: string, ctx: OperationContext): OperationOutcome {
  const list = rows(t, "Pengaturan");
  const index = list.findIndex((row) => row.key === key);
  const before = index >= 0 ? list[index]! : null;
  const after = { key, value: JSON.stringify(value), updated_at: ctx.now, updated_by: ctx.actorId };
  if (index >= 0) list[index] = after;
  else list.push(after);
  return { entityType: "Pengaturan", entityId: key, message, before, after };
}

const PESAN: Record<StatusModul, string> = { buka: "sudah dibuka untuk siswa", segera: "bertanda Segera hadir", sembunyi: "disembunyikan dari siswa" };

/** Sasaran: satu modul ("matematika-01-bilangan") atau satu mapel penuh ("mapel:matematika"). */
export function aturKonten(t: Tables, input: { sasaran: string; status: string }, ctx: OperationContext, actor: Actor): OperationOutcome {
  if (!canAturKonten(actor)) throw forbidden("Hanya owner atau admin yang dapat mengatur materi.");
  if (!STATUS.includes(input.status as StatusModul)) throw new AppError("Pilih status materi.");
  const status = input.status as StatusModul;
  const mapel = input.sasaran.startsWith("mapel:") ? input.sasaran.slice(6) : null;
  if (mapel !== null && !isMapel(mapel)) throw notFound("Mapel");
  const modul = mapel ? MODUL.filter((m) => m.mapel === mapel) : MODUL.filter((m) => m.id === input.sasaran);
  if (!modul.length) throw notFound("Modul");
  const konten = bacaKonten(t);
  for (const m of modul) konten[m.id] = status;
  const simpan = Object.fromEntries(Object.entries(konten).filter(([, s]) => s !== "segera"));
  const nama = mapel ? `Semua modul ${MAPEL[mapel as Mapel]}` : `${MAPEL[modul[0]!.mapel]} ${modul[0]!.no}, ${modul[0]!.judul},`;
  return tulis(t, KONTEN_KEY, simpan, `${nama} ${PESAN[status]}.`, ctx);
}

/** Owner menetapkan program seorang siswa (boleh lebih dari satu). Program aktif dipertahankan bila masih dipilih. */
export function aturProgramSiswa(t: Tables, input: { siswa_id: string; program: readonly string[] }, ctx: OperationContext, actor: Actor): OperationOutcome {
  if (!canAturKonten(actor)) throw forbidden("Hanya owner atau admin yang dapat mengatur program siswa.");
  const siswa = find(t, "Siswa", "siswa_id", input.siswa_id);
  if (!siswa || siswa.row.dihapus_pada) throw notFound("Siswa");
  if (!input.program.every(isProgram)) throw new AppError("Program tidak dikenal.");
  const pilih = PROGRAM_KEYS.filter((p) => input.program.includes(p));
  const aktif = bacaProgramSiswa(t, input.siswa_id)[0];
  const urut = aktif && pilih.includes(aktif) ? [aktif, ...pilih.filter((p) => p !== aktif)] : pilih;
  return tulis(t, programKey(input.siswa_id), urut, urut.length ? `Program disimpan: ${urut.map((p) => PROGRAM[p].nama).join(", ")}.` : "Program dikosongkan. Siswa akan diminta memilih.", ctx);
}

/** Siswa memilih program pertama kali, atau berganti di antara program yang sudah ditetapkan untuknya. */
export function pilihProgram(t: Tables, program: string, ctx: OperationContext, actor: Actor): OperationOutcome {
  const siswaId = actor.user.peran === "SISWA" ? ownStudentIds(actor)[0] : undefined;
  if (!siswaId) throw forbidden("Hanya siswa yang dapat memilih program.");
  if (!isProgram(program)) throw new AppError("Program tidak dikenal.");
  const punya = bacaProgramSiswa(t, siswaId);
  if (punya.length && !punya.includes(program)) throw forbidden("Programmu sudah ditetapkan. Minta pelatih bila ingin pindah.");
  return tulis(t, programKey(siswaId), [program, ...punya.filter((p) => p !== program)], `Program aktif: ${PROGRAM[program].nama}.`, ctx);
}

export function tandaiBagian(t: Tables, input: { modul: string; bagian: number; selesai: boolean }, ctx: OperationContext, actor: Actor): OperationOutcome {
  const siswaId = actor.user.peran === "SISWA" ? ownStudentIds(actor)[0] : undefined;
  if (!siswaId || !canBacaModul(t, actor, input.modul)) throw forbidden("Modul ini belum dibuka untukmu.");
  const m = cariModul(input.modul)!;
  if (!Number.isInteger(input.bagian) || input.bagian < 1 || input.bagian > m.bagian.length) throw notFound("Bagian modul");
  const progres = bacaProgresMateri(t, siswaId);
  const lain = (progres.modul[m.id] ?? []).filter((n) => n !== input.bagian);
  const baru = input.selesai ? [...lain, input.bagian].sort((a, b) => a - b) : lain;
  const { [m.id]: _lama, ...sisa } = progres.modul;
  return tulis(
    t,
    materiKey(siswaId),
    { terakhir: m.id, modul: baru.length ? { ...sisa, [m.id]: baru } : sisa },
    baru.length === m.bagian.length ? `Modul ${m.judul} selesai.` : `${baru.length} dari ${m.bagian.length} bagian selesai.`,
    ctx,
  );
}
