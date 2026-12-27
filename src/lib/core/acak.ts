/**
 * Isi PDF diacak ringan saat dikirim, supaya berkas yang tersimpan dari jalur jaringan atau pengunduh otomatis
 * tidak bisa dibuka begitu saja. Ini penghalang, bukan pengaman: kuncinya ikut di aplikasi.
 * Memanggilnya dua kali mengembalikan isi semula. `mulai` adalah letak potongan di dalam berkas utuh.
 */
export function acak(isi: Uint8Array, mulai = 0): Uint8Array<ArrayBuffer> {
  const hasil = new Uint8Array(isi.length);
  for (let i = 0; i < isi.length; i++) hasil[i] = isi[i]! ^ (0x5a + ((mulai + i) % 97));
  return hasil;
}

/** Izin membaca dari halaman pembaca modul. Alamat yang dibuka langsung tidak membawanya. */
export const HEADER_PEMBACA = "x-pembaca-modul";

/** Isi modul dikirim per potongan sebesar ini, supaya halaman pertama tidak menunggu seluruh berkas. */
export const UKURAN_POTONG = 64 * 1024;
