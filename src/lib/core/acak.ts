/**
 * Isi PDF diacak ringan saat dikirim, supaya berkas yang tersimpan dari jalur jaringan atau pengunduh otomatis
 * tidak bisa dibuka begitu saja. Ini penghalang, bukan pengaman: kuncinya ikut di aplikasi.
 * Memanggilnya dua kali mengembalikan isi semula.
 */
export function acak(isi: Uint8Array): Uint8Array<ArrayBuffer> {
  const hasil = new Uint8Array(isi.length);
  for (let i = 0; i < isi.length; i++) hasil[i] = isi[i]! ^ (0x5a + (i % 97));
  return hasil;
}

/** Penanda bahwa permintaan datang dari pembaca modul, bukan dari alamat yang dibuka langsung. */
export const HEADER_PEMBACA = "x-pembaca-modul";
