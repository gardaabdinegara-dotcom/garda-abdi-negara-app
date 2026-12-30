// Bentuk data dan hitungan latihan menyimak yang dipakai server dan browser. Jangan mengimpor naskah atau kunci dari sini.

export interface NaskahDengar {
  /** "C1" dan seterusnya untuk pemanasan tanpa soal, "1" dan seterusnya untuk soal latihan. */
  nomor: string;
  judul: string;
  /** Nomor soal (mulai 1) yang memakai naskah ini. */
  soal: number[];
  pembicara: { nama: string; suara: string }[];
  kalimat: { pembicara: string; teks: string }[];
  kata: string;
}

export interface SoalDengar {
  tanya: string;
  pilihan: string[];
  /** Urutan pilihan yang benar, mulai 0. */
  kunci: number;
  bahas: string;
  bagian: number;
}

export interface PaketDengar {
  naskah: NaskahDengar[];
  soal: SoalDengar[];
}

/** Jawaban per nomor naskah, urut mengikuti daftar soalnya. */
export type JawabanDengar = Record<string, number[]>;

export const benarNaskah = (paket: Pick<PaketDengar, "soal">, n: NaskahDengar, jawaban: readonly number[]) => n.soal.filter((q, i) => paket.soal[q - 1]!.kunci === jawaban[i]).length;
