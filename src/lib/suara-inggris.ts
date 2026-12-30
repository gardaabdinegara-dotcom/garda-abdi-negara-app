// Membacakan naskah bahasa Inggris dengan suara bawaan perangkat (Web Speech API). Tidak ada berkas audio
// dan tidak ada layanan berbayar. Hanya dipakai di browser.

export type JenisSuara = "perempuan" | "laki-laki";
export interface Ucapan {
  teks: string;
  /** Urutan giliran bicara di naskah. */
  baris: number;
  siapa: string;
  suara: JenisSuara;
}

/** Suara mainan bawaan macOS dan iOS yang tidak cocok untuk latihan. */
const LUCU = /albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|good news|jester|organ|superstar|trinoids|whisper|zarvox|junior|ralph|grandma|grandpa|rocko|shelley|\bflo\b|eddy|reed|sandy|\bfred\b/i;
const PEREMPUAN = /female|zira|hazel|susan|samantha|karen|moira|tessa|fiona|victoria|allison|\bava\b|serena|\bkate\b|aria|jenny|sonia|libby|michelle|\bana\b|emma|heera|catherine|linda|nicky|martha|google us english/i;
const LAKI = /\bmale\b|david|\bmark\b|george|daniel|\balex\b|\bguy\b|ryan|brian|andrew|christopher|\beric\b|james|ravi|arthur|aaron|oliver|richard|\bsean\b|rishi|gordon/i;

type SuaraMinimal = Pick<SpeechSynthesisVoice, "name" | "lang" | "localService">;

export const jenisSuara = (nama: string): JenisSuara | null => (PEREMPUAN.test(nama) ? "perempuan" : LAKI.test(nama) ? "laki-laki" : null);

/** Suara Inggris yang layak dipakai; yang tersimpan di perangkat dan berlogat Amerika didahulukan. */
export function saringSuara<T extends SuaraMinimal>(semua: readonly T[]): T[] {
  const nilai = (v: T) => (v.localService ? 4 : 0) + (/en[-_]US/i.test(v.lang) ? 2 : /en[-_]GB/i.test(v.lang) ? 1 : 0);
  return semua.filter((v) => /^en([-_]|$)/i.test(v.lang) && !LUCU.test(v.name)).sort((a, b) => nilai(b) - nilai(a));
}

/** Sepasang suara perempuan dan laki-laki. Kalau hanya ada satu suara, keduanya sama dan dibedakan nadanya. */
export function pasangan<T extends SuaraMinimal>(suara: readonly T[]): Record<JenisSuara, T | null> {
  const cari = (j: JenisSuara) => suara.find((v) => jenisSuara(v.name) === j) ?? null;
  const lain = (x: T | null) => suara.find((v) => v !== x && !jenisSuara(v.name)) ?? suara[0] ?? null;
  const laki = cari("laki-laki");
  const perempuan = cari("perempuan") ?? lain(laki);
  return { perempuan, "laki-laki": laki ?? lain(perempuan) };
}

/** Dibacakan per kalimat, supaya bisa dijeda dan tidak terpotong di Chrome (batasnya sekitar 15 detik). */
export const pecahKalimat = (teks: string): string[] => (teks.match(/[^.!?]+[.!?]*/g) ?? [teks]).map((x) => x.trim()).filter(Boolean);

export class PembacaNaskah {
  suara: SpeechSynthesisVoice[] = [];
  pilih: Record<JenisSuara, SpeechSynthesisVoice | null> = { perempuan: null, "laki-laki": null };
  lambat = false;
  jalan = false;
  /** Kalimat yang sedang atau akan dibacakan. */
  posisi = 0;
  kini: Ucapan | null = null;
  galat = "";
  siap = false;
  ada = true;

  private daftar: Ucapan[] = [];
  private giliran = 0;
  private versi = 0;
  private pendengar = new Set<() => void>();
  private jedaUcap: ReturnType<typeof setTimeout> | undefined;
  private penjaga: ReturnType<typeof setTimeout> | undefined;
  private sendiri = new Set<JenisSuara>();
  /** Disimpan supaya tidak dibuang browser sebelum selesai diucapkan. */
  private ucapan: SpeechSynthesisUtterance | null = null;

  langganan = (f: () => void) => {
    this.pendengar.add(f);
    return () => {
      this.pendengar.delete(f);
    };
  };
  nomorVersi = () => this.versi;
  private kabari() {
    this.versi++;
    for (const f of this.pendengar) f();
  }

  /** Mulai memantau suara perangkat. Mengembalikan fungsi pembersih. */
  pasang() {
    const mesin = window.speechSynthesis as SpeechSynthesis | undefined;
    if (!mesin || !("SpeechSynthesisUtterance" in window)) {
      this.ada = false;
      this.siap = true;
      this.kabari();
      return () => {};
    }
    const muat = () => {
      this.suara = saringSuara(mesin.getVoices());
      const bawaan = pasangan(this.suara);
      for (const j of ["perempuan", "laki-laki"] as const) if (!this.sendiri.has(j) || !this.suara.includes(this.pilih[j]!)) this.pilih[j] = bawaan[j];
      if (this.suara.length) this.siap = true;
      this.kabari();
    };
    const sembunyi = () => {
      if (document.hidden && this.jalan) this.jeda();
    };
    muat();
    // Daftar suara sering baru tersedia sesaat setelah halaman terbuka.
    const lagi = setTimeout(() => {
      this.siap = true;
      muat();
    }, 1500);
    mesin.addEventListener?.("voiceschanged", muat);
    document.addEventListener("visibilitychange", sembunyi);
    return () => {
      clearTimeout(lagi);
      mesin.removeEventListener?.("voiceschanged", muat);
      document.removeEventListener("visibilitychange", sembunyi);
      this.hentikan();
    };
  }

  private hentikan() {
    this.giliran++;
    this.jalan = false;
    this.kini = null;
    this.ucapan = null;
    clearTimeout(this.jedaUcap);
    clearTimeout(this.penjaga);
    window.speechSynthesis?.cancel();
  }

  jeda() {
    this.hentikan();
    this.kabari();
  }

  keAwal() {
    this.hentikan();
    this.posisi = 0;
    this.galat = "";
    this.kabari();
  }

  aturLambat(ya: boolean) {
    this.lambat = ya;
    // Di tengah pembacaan, kalimat yang sedang dibaca diulang dengan kecepatan baru.
    if (this.jalan) this.mulai(this.daftar, this.posisi);
    else this.kabari();
  }

  aturSuara(j: JenisSuara, v: SpeechSynthesisVoice) {
    this.pilih[j] = v;
    this.sendiri.add(j);
    this.keAwal();
  }

  mulai(daftar: Ucapan[], dari: number) {
    this.hentikan();
    const giliran = this.giliran;
    this.daftar = daftar;
    this.posisi = dari;
    this.galat = "";
    this.jalan = true;
    const masih = () => giliran === this.giliran;
    const gagal = () => {
      if (!masih()) return;
      this.hentikan();
      this.galat = "Suaranya belum keluar. Naikkan volume media, lalu tekan putar lagi.";
      this.kabari();
    };
    const lanjut = () => {
      if (!masih()) return;
      const k = daftar[this.posisi];
      if (!k) {
        this.hentikan();
        this.posisi = 0;
        return this.kabari();
      }
      const v = this.pilih[k.suara];
      const u = new SpeechSynthesisUtterance(k.teks);
      if (v) u.voice = v;
      u.lang = v?.lang.replace("_", "-") ?? "en-US";
      u.rate = this.lambat ? 0.72 : 0.94;
      // Nada digeser hanya kalau suaranya tidak cocok dengan pembicaranya.
      u.pitch = v && jenisSuara(v.name) === k.suara ? 1 : k.suara === "perempuan" ? 1.18 : 0.72;
      u.onstart = () => {
        if (!masih()) return;
        clearTimeout(this.penjaga);
        this.kini = k;
        this.kabari();
      };
      u.onend = () => {
        if (!masih() || this.ucapan !== u) return;
        this.ucapan = null;
        clearTimeout(this.penjaga);
        this.posisi++;
        this.jedaUcap = setTimeout(lanjut, daftar[this.posisi] && daftar[this.posisi]!.baris !== k.baris ? 420 : 140);
      };
      u.onerror = gagal;
      this.ucapan = u;
      this.penjaga = setTimeout(gagal, 6000);
      window.speechSynthesis.speak(u);
    };
    this.jedaUcap = setTimeout(lanjut, 80);
    this.kabari();
  }
}
