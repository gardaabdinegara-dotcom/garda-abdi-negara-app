import "server-only";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { bacaKonten, bacaProgramSiswa, bacaProgresMateri, canBacaModul, cariModul, type ProgramKey, type ProgresMateri, type StatusKonten } from "../core/ruang-belajar";
import { cariInteraktif } from "../core/interaktif";
import { ownStudentIds } from "../core/permissions";
import { toStudent, type Actor } from "../core/types";
import { dataDeps } from "./data";

const bacaPengaturan = cache(async () => (await dataDeps()).store.read("inti", ["Pengaturan"]));

export interface RuangBelajar {
  konten: StatusKonten;
  /** Program siswa; yang pertama sedang aktif. Kosong = belum memilih. */
  program: ProgramKey[];
  progres: ProgresMateri;
}

export async function loadRuangBelajar(actor: Actor): Promise<RuangBelajar> {
  const t = await bacaPengaturan();
  const id = actor.user.peran === "SISWA" ? ownStudentIds(actor)[0] : undefined;
  return { konten: bacaKonten(t), program: id ? bacaProgramSiswa(t, id) : [], progres: id ? bacaProgresMateri(t, id) : { terakhir: null, modul: {} } };
}

export const bolehBaca = async (actor: Actor, id: string) => canBacaModul(await bacaPengaturan(), actor, id);

export async function loadProgramSiswa(siswaId: string): Promise<ProgramKey[]> {
  return bacaProgramSiswa(await bacaPengaturan(), siswaId);
}

export async function loadKontenOwner() {
  const t = await (await dataDeps()).store.read("inti", ["Pengaturan", "Siswa"]);
  const siswa = t
    .Siswa!.map(toStudent)
    .filter((s) => s.aktif && !s.dihapus_pada)
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
    .map((s) => ({ siswa_id: s.siswa_id, nama: s.nama, kode: s.kode_siswa, program: bacaProgramSiswa(t, s.siswa_id) }));
  return { konten: bacaKonten(t), siswa };
}

// Berkasnya hanya dibungkus ke halaman yang memakainya (outputFileTracingIncludes di next.config.ts).
// PDF modul tidak disimpan di folder public: di situs hanya keluar lewat route yang memeriksa login.
const berkas = (id: string) => path.join(/* turbopackIgnore: true */ process.cwd(), "materi-pdf", `${id}.pdf`);
export const adaPdf = (id: string) => cariModul(id) !== null && existsSync(berkas(id));
export const bacaPdf = (id: string) => readFile(berkas(id));

/** Isi pelajaran interaktif. Namanya dicocokkan dulu dengan daftar, jadi alamat dari luar tidak bisa menunjuk berkas lain. */
export function bacaInteraktif(id: string): Promise<string> {
  const p = cariInteraktif(id);
  if (!p) return Promise.reject(new Error("Pelajaran tidak dikenal."));
  return readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "materi-interaktif", `${p.id}.html`), "utf8");
}
