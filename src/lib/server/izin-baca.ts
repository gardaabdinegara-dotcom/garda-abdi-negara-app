import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { readSessionToken, SESSION_COOKIE, signFor } from "../auth/session";
import { bacaPdf } from "./ruang-belajar";

/** Modul terbuka paling lama segini dengan satu izin; setelahnya halaman dimuat ulang untuk izin baru. */
const LAMA_IZIN = 4 * 3600_000;

const pemegang = async () => readSessionToken((await cookies()).get(SESSION_COOKIE)?.value)?.u ?? null;
const tanda = (modul: string, user: string, sampai: string) => signFor("baca-modul", `${modul}:${user}:${sampai}`);

/**
 * Izin membaca satu modul, dibuat halaman pembaca setelah hak dan status modul diperiksa.
 * Potongan isi cukup memeriksa izin ini, jadi puluhan potongan tidak ikut membebani Google Sheets.
 */
export async function buatIzinBaca(modul: string, now = Date.now()): Promise<string> {
  const sampai = String(now + LAMA_IZIN);
  return `${sampai}.${tanda(modul, (await pemegang()) ?? "", sampai)}`;
}

export async function izinBacaSah(modul: string, izin: string | null, now = Date.now()): Promise<boolean> {
  const user = await pemegang();
  const [sampai, given] = (izin ?? "").split(".");
  if (!user || !sampai || !given || !(Number(sampai) > now)) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(tanda(modul, user, sampai));
  return a.length === b.length && timingSafeEqual(a, b);
}

const simpanan = new Map<string, Promise<{ ukuran: number; versi: string }>>();

/** Ukuran dan sidik isi PDF. Sidik ikut di alamat potongan, jadi HP mengambil ulang hanya kalau PDF-nya diganti. */
export function infoPdf(modul: string) {
  let info = simpanan.get(modul);
  if (!info) {
    info = bacaPdf(modul).then((isi) => ({ ukuran: isi.length, versi: createHash("sha1").update(isi).digest("hex").slice(0, 12) }));
    info.catch(() => simpanan.delete(modul));
    simpanan.set(modul, info);
  }
  return info;
}
