import type { PDFDocumentProxy } from "pdfjs-dist";
import { acak, HEADER_PEMBACA, UKURAN_POTONG } from "./core/acak";

export interface SumberModul {
  id: string;
  ukuran: number;
  versi: string;
  izin: string;
}

const BATAS_WAKTU = 45_000;
const COBA = 3;
const SEKALIGUS = 4;

let mesin: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | undefined;

/** Mesin pembaca PDF, diunduh sekali lalu disimpan browser. Versi "legacy" dipakai supaya HP lama tetap bisa. */
export function siapkanMesin() {
  mesin ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
    return pdfjs;
  });
  // Unduhan yang gagal tidak boleh diingat, supaya tombol "Coba lagi" benar-benar mencoba lagi.
  mesin.catch(() => (mesin = undefined));
  return mesin;
}

/**
 * Mengambil isi modul per potongan. Potongan yang dibutuhkan halaman di layar didahulukan;
 * saat jalur kosong, sisanya diambil satu per satu supaya halaman berikutnya sudah siap.
 */
export class PemuatModul {
  private readonly jumlah: number;
  private readonly ada = new Map<number, Uint8Array>();
  private readonly tunggu = new Map<number, ((isi: Uint8Array) => void)[]>();
  private readonly jalan = new Set<number>();
  private readonly gagal = new Set<number>();
  private readonly batal = new AbortController();
  private latar = false;
  diterima = 0;

  constructor(
    private readonly sumber: SumberModul,
    private readonly saat: { gagal: (pesan: string) => void; terima?: () => void },
  ) {
    this.jumlah = Math.ceil(sumber.ukuran / UKURAN_POTONG);
  }

  async ambil(mulai: number, akhir: number): Promise<Uint8Array> {
    const hasil = new Uint8Array(akhir - mulai);
    const nomor: number[] = [];
    for (let n = Math.floor(mulai / UKURAN_POTONG); n * UKURAN_POTONG < akhir; n++) nomor.push(n);
    await Promise.all(
      nomor.map(async (n) => {
        const isi = await this.potong(n);
        const awal = n * UKURAN_POTONG;
        const dari = Math.max(mulai, awal);
        hasil.set(isi.subarray(dari - awal, Math.min(akhir, awal + isi.length) - awal), dari - mulai);
      }),
    );
    return hasil;
  }

  /** Dipanggil setelah modul tampil: sisa isi mulai diambil di latar. */
  lanjutkanDiLatar() {
    this.latar = true;
    this.kerjakan();
  }

  ulang() {
    this.gagal.clear();
    this.kerjakan();
  }

  hentikan() {
    this.batal.abort();
  }

  private potong(n: number): Promise<Uint8Array> {
    const isi = this.ada.get(n);
    if (isi) return Promise.resolve(isi);
    return new Promise((selesai) => {
      this.tunggu.set(n, [...(this.tunggu.get(n) ?? []), selesai]);
      this.kerjakan();
    });
  }

  private kerjakan() {
    if (this.batal.signal.aborted) return;
    for (const n of this.tunggu.keys()) {
      if (this.jalan.size >= SEKALIGUS) return;
      if (!this.jalan.has(n) && !this.gagal.has(n)) void this.unduh(n);
    }
    if (!this.latar || this.jalan.size || this.gagal.size) return;
    for (let n = 0; n < this.jumlah; n++) if (!this.ada.has(n)) return void this.unduh(n);
  }

  private async unduh(n: number) {
    this.jalan.add(n);
    try {
      const isi = await this.minta(n);
      this.ada.set(n, isi);
      this.diterima += isi.length;
      this.saat.terima?.();
      for (const selesai of this.tunggu.get(n) ?? []) selesai(isi);
      this.tunggu.delete(n);
    } catch (error) {
      this.gagal.add(n);
      // Potongan latar yang gagal tidak perlu mengganggu; dicoba lagi saat halamannya dibuka.
      if (!this.batal.signal.aborted && this.tunggu.has(n)) this.saat.gagal(error instanceof PesanServer ? error.message : "Koneksi terputus. Periksa internetmu, lalu coba lagi.");
      else this.latar = false;
    } finally {
      this.jalan.delete(n);
      if (!this.tunggu.has(n)) this.gagal.delete(n);
      this.kerjakan();
    }
  }

  private async minta(n: number): Promise<Uint8Array> {
    for (let ke = 1; ; ke++) {
      const waktu = new AbortController();
      const stop = () => waktu.abort();
      const jam = setTimeout(stop, BATAS_WAKTU);
      this.batal.signal.addEventListener("abort", stop);
      try {
        const res = await fetch(`/baca/${this.sumber.id}/berkas?v=${this.sumber.versi}&potong=${n}`, { headers: { [HEADER_PEMBACA]: this.sumber.izin }, signal: waktu.signal });
        if (res.status >= 400 && res.status < 500) throw new PesanServer((res.headers.get("content-type") ?? "").startsWith("text/plain") ? await res.text() : "Modul gagal dimuat.");
        if (!res.ok) throw new Error(`Server menjawab ${res.status}`);
        const isi = new Uint8Array(await res.arrayBuffer());
        if (isi.length !== Math.min(UKURAN_POTONG, this.sumber.ukuran - n * UKURAN_POTONG)) throw new Error("Potongan tidak utuh");
        return acak(isi, n * UKURAN_POTONG);
      } catch (error) {
        if (error instanceof PesanServer || this.batal.signal.aborted || ke >= COBA) throw error;
        await new Promise((r) => setTimeout(r, 800 * ke));
      } finally {
        clearTimeout(jam);
        this.batal.signal.removeEventListener("abort", stop);
      }
    }
  }
}

class PesanServer extends Error {}

export async function bukaModul(sumber: SumberModul, pemuat: PemuatModul): Promise<PDFDocumentProxy> {
  // Potongan awal dan akhir selalu dibutuhkan, jadi diminta bersamaan dengan mesin pembacanya.
  void pemuat.ambil(0, 1);
  void pemuat.ambil(sumber.ukuran - 1, sumber.ukuran);
  const pdfjs = await siapkanMesin();
  class Jalur extends pdfjs.PDFDataRangeTransport {
    override requestDataRange(mulai: number, akhir: number) {
      void pemuat.ambil(mulai, akhir).then((isi) => this.onDataRange(mulai, isi));
    }
  }
  return pdfjs.getDocument({ range: new Jalur(sumber.ukuran, null), rangeChunkSize: 32 * 1024, disableAutoFetch: true, disableStream: true }).promise;
}
