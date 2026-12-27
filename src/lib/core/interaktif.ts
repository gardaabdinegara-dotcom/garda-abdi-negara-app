// Materi interaktif: satu pelajaran HTML untuk satu modul. Hak bukanya mengikuti status modulnya.
import { INTERAKTIF } from "./interaktif-data";

export interface Interaktif {
  id: string;
  modul: string;
  /** Nomor bagian modul yang dilatih, mulai 1. */
  bagian: number;
  judul: string;
  ket: string;
  langkah: number;
  soal: number;
}

const BY_ID = new Map(INTERAKTIF.map((p) => [p.id, p]));
export const cariInteraktif = (id: string): Interaktif | null => BY_ID.get(id) ?? null;
export const interaktifModul = (modul: string) => INTERAKTIF.filter((p) => p.modul === modul);
export const gambarInteraktif = (id: string) => `/brand/interaktif/${id}.webp`;
