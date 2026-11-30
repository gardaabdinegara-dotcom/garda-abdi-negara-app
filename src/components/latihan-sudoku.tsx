"use client";

// Layar Sudoku (penuh layar, untuk HP): persiapan, mengerjakan soal satu per satu dengan waktu per soal, lalu hasil.
// Soal dibuat di HP dan selalu punya satu jawaban pasti; server menilai ulang dari soal dan isian saat menyimpan.
// Waktu dihitung dari jam (Date.now dan performance.now), jadi tetap berjalan saat layar tersembunyi.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { DURASI_LABEL, DURASI_LATIHAN, hitungHasil, PRESET, type Bagian, type DurasiLatihan } from "@/lib/core/latihan";
import { buatKiriman, idOperasi, jamMundur, keteranganDurasi, type KirimanLatihan } from "@/lib/core/latihan-soal";
import { buatSoal, HURUF_SUDOKU, labelSudoku, sekelompok, teksPapan, TINGKAT_SUDOKU, type Papan } from "@/lib/core/sudoku";
import { Icon } from "./icon";
import { AksiHasil, buatAudio, bunyi, KUNCI_SUARA, StatusSimpan, ucap, useJagaLatihan, type Aba, type Simpan } from "./latihan-kerja";
import { IKON_LATIHAN } from "./latihan-hasil";
import { kirimLatihan, simpanTertunda } from "./latihan-tertunda";
import { SudokuHasil, type DataSudoku } from "./sudoku-hasil";
import { useUjiSiswaId } from "./uji-siswa-context";

const KUNCI_HURUF = "rg-sudoku-huruf";
const NILAI = [1, 2, 3, 4, 5, 6, 7, 8, 9];

interface Soal {
  soal: Papan;
  jawaban: Papan;
}

interface Mulai {
  durasi: DurasiLatihan;
  soal: Soal[];
  d0: number;
  p0: number;
  mulai: string;
}

const kosongPertama = (p: readonly number[]) => p.findIndex((v) => v === 0);

const IkonX = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

// ---------------------------------------------------------------- Mesin Sudoku

function MesinSudoku({
  awal,
  huruf,
  coba,
  aba,
  onSelesai,
}: {
  awal: Mulai;
  huruf: boolean;
  coba: boolean;
  aba: React.RefObject<Aba>;
  /** `dibuka`: banyak soal yang sudah dibuka (soal yang belum dibuka tidak dinilai). */
  onSelesai: (isian: Papan[], dibuka: number, ms: number) => void;
}) {
  const testId = useUjiSiswaId();
  const n = awal.soal.length;
  const detikSoal = PRESET.sudoku[awal.durasi].detik;
  const [isian, setIsian] = useState<Papan[]>(() => awal.soal.map((s) => [...s.soal]));
  const isianRef = useRef(isian);
  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  /** Waktu (ms sejak mulai) saat tiap soal dibuka. */
  const mulaiSoal = useRef<number[]>([0]);
  const [pilih, setPilihState] = useState(() => kosongPertama(awal.soal[0]!.soal));
  const pilihRef = useRef(pilih);
  const setPilih = useCallback((p: number) => {
    pilihRef.current = p;
    setPilihState(p);
  }, []);
  const [lewatMs, setLewatMs] = useState(0);
  const [isyarat, setIsyarat] = useState<string | null>("Mulai!");
  const habis = useRef(false);
  const onSelesaiRef = useRef(onSelesai);
  const timerIsyarat = useRef<number | null>(null);

  useJagaLatihan();

  useEffect(() => {
    onSelesaiRef.current = onSelesai;
  }, [onSelesai]);

  const lewat = useCallback(() => Math.max(Date.now() - awal.d0, performance.now() - awal.p0), [awal]);

  const tampilkanIsyarat = useCallback((teks: string) => {
    setIsyarat(teks);
    if (timerIsyarat.current !== null) window.clearTimeout(timerIsyarat.current);
    timerIsyarat.current = window.setTimeout(() => setIsyarat(null), 900);
  }, []);

  useEffect(() => {
    timerIsyarat.current = window.setTimeout(() => setIsyarat(null), 700);
    return () => {
      if (timerIsyarat.current !== null) window.clearTimeout(timerIsyarat.current);
    };
  }, []);

  const selesai = useCallback((ms: number) => {
    if (habis.current) return;
    habis.current = true;
    onSelesaiRef.current(isianRef.current, idxRef.current + 1, ms);
  }, []);

  /** Membuka soal berikutnya pada waktu `ms`. */
  const maju = useCallback(
    (ms: number) => {
      const i = idxRef.current + 1;
      idxRef.current = i;
      mulaiSoal.current[i] = ms;
      setIdx(i);
      setPilih(kosongPertama(awal.soal[i]!.soal));
      tampilkanIsyarat(`Soal ${i + 1}!`);
      const a = aba.current;
      if (a.suara) {
        bunyi(a.ctx, 760, 0.14);
        ucap("Soal berikutnya");
      }
      try {
        navigator.vibrate?.(80);
      } catch {
        // getar hanya pelengkap
      }
    },
    [aba, awal, setPilih, tampilkanIsyarat],
  );

  // Detak tampilan. Bila layar sempat tersembunyi, soal yang waktunya sudah habis langsung dilewati.
  const langkah = useCallback(() => {
    if (habis.current) return;
    const ms = lewat();
    for (;;) {
      const batas = mulaiSoal.current[idxRef.current]! + detikSoal * 1000;
      if (ms < batas) break;
      if (idxRef.current >= n - 1) {
        selesai(batas);
        return;
      }
      maju(batas);
    }
    setLewatMs(Math.floor(ms / 250) * 250);
  }, [detikSoal, lewat, maju, n, selesai]);

  useEffect(() => {
    langkah();
    const id = window.setInterval(langkah, 250);
    const susul = () => void langkah();
    document.addEventListener("visibilitychange", susul);
    window.addEventListener("focus", susul);
    window.addEventListener("pageshow", susul);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", susul);
      window.removeEventListener("focus", susul);
      window.removeEventListener("pageshow", susul);
    };
  }, [langkah]);

  const isi = useCallback(
    (v: number) => {
      if (habis.current) return;
      const i = idxRef.current;
      const p = pilihRef.current;
      if (p < 0 || awal.soal[i]!.soal[p] !== 0) return;
      const baru = isianRef.current.map((papan, k) => (k === i ? papan.map((x, j) => (j === p ? v : x)) : papan));
      isianRef.current = baru;
      setIsian(baru);
    },
    [awal],
  );

  const geser = useCallback(
    (dBaris: number, dKolom: number) => {
      const p = Math.max(0, pilihRef.current);
      setPilih(((Math.floor(p / 9) + dBaris + 9) % 9) * 9 + (((p % 9) + dKolom + 9) % 9));
    },
    [setPilih],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const arah: Record<string, [number, number]> = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] };
      if (arah[k]) {
        e.preventDefault();
        geser(...arah[k]!);
        return;
      }
      if (k === "backspace" || k === "delete" || k === "0") {
        e.preventDefault();
        isi(0);
        return;
      }
      const v = huruf ? "abcdefghi".indexOf(k) + 1 : /^[1-9]$/.test(k) ? Number(k) : 0;
      if (v > 0 && k.length === 1) {
        e.preventDefault();
        isi(v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [geser, huruf, isi]);

  const papan = isian[idx]!;
  const soal = awal.soal[idx]!.soal;
  const terisi = papan.filter(Boolean).length;
  const kosongSisa = 81 - terisi;
  const terakhir = idx >= n - 1;
  const sisaSoal = Math.max(0, mulaiSoal.current[idx]! + detikSoal * 1000 - lewatMs);
  const total = n * detikSoal * 1000;
  const sudah = idx * detikSoal * 1000 + Math.max(0, lewatMs - mulaiSoal.current[idx]!);

  const lanjut = () => {
    const teks = terakhir
      ? kosongSisa
        ? `Masih ada ${kosongSisa} kotak kosong. Selesai sekarang?`
        : "Selesai dan lihat hasil?"
      : kosongSisa
        ? `Masih ada ${kosongSisa} kotak kosong. Lanjut ke soal berikutnya? Soal ini tidak bisa dibuka lagi.`
        : "Lanjut ke soal berikutnya? Soal ini tidak bisa dibuka lagi.";
    if (!window.confirm(teks)) return;
    if (terakhir) selesai(lewat());
    else maju(lewat());
  };

  const akhiri = () => {
    if (!window.confirm("Akhiri latihan sekarang? Isian sejauh ini dinilai; soal yang belum dibuka tidak dihitung.")) return;
    selesai(lewat());
  };

  return (
    <div className="kj-run kj-run-sudoku">
      <header className="kj-top">
        <button type="button" className="kj-akhiri" onClick={akhiri}>
          <IkonX />
          Akhiri
        </button>
        <div className="kj-top-t">
          <b>Sudoku · {huruf ? "Huruf" : "Angka"}</b>
          <small className="n">Terisi {terisi} dari 81 · jangan keluar dari layar</small>
        </div>
        {coba || testId ? <span className="badge badge-warning">{testId ? "Mode Uji Siswa" : "Mode coba"}</span> : null}
      </header>
      <div className="kj-hud">
        <div className="kj-time" role="timer" aria-live="off">
          <span className="sr-only">Sisa waktu soal ini</span>
          <b className="n">{jamMundur(sisaSoal)}</b>
          <span className="n">Total {jamMundur(sisaSoal + (n - 1 - idx) * detikSoal * 1000)}</span>
        </div>
        <meter className="kj-meter" min={0} max={total} value={Math.min(sudah, total)} aria-label="Waktu latihan yang sudah berjalan" />
        <div className="kj-pos">
          <span>Soal</span>
          <b className="n">
            {idx + 1} / {n}
          </b>
        </div>
      </div>
      <div className="sd-area">
        <div className="sd-grid" role="group" aria-label={`Papan soal ${idx + 1}`}>
          {papan.map((v, i) => {
            const tetap = soal[i] !== 0;
            const kelas = [`c${(i % 9) + 1}`, `r${Math.floor(i / 9) + 1}`, tetap ? "is-tetap" : "", i === pilih ? "is-pilih" : pilih >= 0 && sekelompok(i, pilih) ? "is-sorot" : ""]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={i}
                type="button"
                className={kelas}
                aria-pressed={i === pilih}
                aria-label={`Baris ${Math.floor(i / 9) + 1} kolom ${(i % 9) + 1}, ${v ? labelSudoku(v, huruf) : "kosong"}${tetap ? " (dari soal)" : ""}`}
                onClick={() => setPilih(i)}
              >
                {labelSudoku(v, huruf)}
              </button>
            );
          })}
        </div>
        <div className="sd-bawah">
          <p>Ketuk kotak, lalu ketuk {huruf ? "huruf" : "angka"}. Isian bisa diganti selama waktu berjalan.</p>
          <button type="button" className="btn btn-sm btn-secondary" onClick={lanjut}>
            {terakhir ? "Selesai" : "Soal berikutnya"}
          </button>
        </div>
      </div>
      <div className="kj-pad sd-pad" role="group" aria-label={huruf ? "Pilih huruf" : "Pilih angka"}>
        {NILAI.map((v) => (
          <button key={v} type="button" onClick={() => isi(v)}>
            {labelSudoku(v, huruf)}
          </button>
        ))}
        <button type="button" className="sd-hapus" onClick={() => isi(0)}>
          <IkonX />
          Hapus
        </button>
      </div>
      <div className={`kj-cue${isyarat ? " is-on" : ""}`} aria-live="assertive">
        {isyarat ?? ""}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Layar utama: persiapan, mesin, hasil

export function KerjakanSudoku({
  durasiAwal,
  coba,
  pemilik,
  kembali,
  modeBanner,
}: {
  durasiAwal: DurasiLatihan;
  coba: boolean;
  pemilik: string;
  kembali: string;
  modeBanner?: React.ReactNode;
}) {
  const testId = useUjiSiswaId();
  const [fase, setFase] = useState<"siap" | "jalan" | "hasil">("siap");
  const [durasi, setDurasi] = useState(durasiAwal);
  const [huruf, setHuruf] = useState(true);
  const [suara, setSuara] = useState(true);
  const [awal, setAwal] = useState<Mulai | null>(null);
  const [percobaan, setPercobaan] = useState(0);
  const [hasil, setHasil] = useState<{ data: DataSudoku; durasi: DurasiLatihan; kiriman: KirimanLatihan | null } | null>(null);
  const [simpan, setSimpan] = useState<Simpan>({ status: "coba" });
  const [pesan, setPesan] = useState("");
  const aba = useRef<Aba>({ ctx: null, suara: true });
  const [, mulaiKirim] = useTransition();

  useEffect(() => {
    try {
      if (window.localStorage.getItem(KUNCI_SUARA) === "0") setSuara(false);
      if (window.localStorage.getItem(KUNCI_HURUF) === "0") setHuruf(false);
    } catch {
      // pakai bawaan
    }
  }, []);

  const simpanPilihan = (kunci: string, on: boolean) => {
    try {
      window.localStorage.setItem(kunci, on ? "1" : "0");
    } catch {
      // abaikan
    }
  };

  const pilihDurasi = (d: DurasiLatihan) => {
    setDurasi(d);
    try {
      window.history.replaceState(window.history.state, "", `?durasi=${d}`);
    } catch {
      // alamat tidak wajib ikut berubah
    }
  };

  const mulai = () => {
    if (suara && !aba.current.ctx) aba.current.ctx = buatAudio();
    aba.current.suara = suara;
    if (suara) {
      const ctx = aba.current.ctx;
      bunyi(ctx, 660, 0.12);
      window.setTimeout(() => bunyi(ctx, 880, 0.16), 130);
      ucap("Mulai");
    }
    const t = TINGKAT_SUDOKU[durasi];
    const soal = Array.from({ length: PRESET.sudoku[durasi].bagian }, () => buatSoal(Math.random, t.berikan));
    setAwal({ durasi, soal, d0: Date.now(), p0: performance.now(), mulai: new Date().toISOString() });
    setPercobaan((n) => n + 1);
    setPesan("");
    setHasil(null);
    setFase("jalan");
    window.scrollTo(0, 0);
  };

  const kirim = useCallback((k: KirimanLatihan) => {
    setSimpan({ status: "menyimpan" });
    mulaiKirim(async () => {
      const r = await kirimLatihan(k);
      setSimpan(r.ok ? { status: "tersimpan", alamat: r.alamat } : { status: "gagal", pesan: r.message });
    });
  }, []);

  const selesai = useCallback(
    (isian: Papan[], dibuka: number, ms: number) => {
      const a = aba.current;
      if (a.suara) {
        bunyi(a.ctx, 392, 0.28);
        ucap("Berhenti");
      }
      if (!awal) return;
      const soal = awal.soal.slice(0, dibuka);
      const seri: Bagian[] = soal.map((s, i) => {
        let kosong = 0;
        let jawab = 0;
        let benar = 0;
        s.soal.forEach((v, j) => {
          if (v) return;
          kosong++;
          const x = isian[i]![j]!;
          if (!x) return;
          jawab++;
          if (x === s.jawaban[j]) benar++;
        });
        return { benar, jawab, kosong };
      });
      const preset = PRESET.sudoku[awal.durasi];
      const detik = Math.min(preset.bagian * preset.detik, Math.round(Math.max(0, ms) / 1000));
      const dijawab = seri.reduce((n, b) => n + b.jawab, 0);
      if (dijawab === 0 || detik < 5) {
        setPesan(dijawab === 0 ? "Latihan dihentikan. Belum ada kotak yang diisi, jadi tidak ada hasil yang dinilai." : "Latihan dihentikan sebelum 5 detik, jadi tidak ada hasil yang dinilai.");
        setFase("siap");
        return;
      }
      const sudoku = { huruf, soal: soal.map((s, i) => ({ soal: teksPapan(s.soal), isian: teksPapan(isian[i]!) })) };
      const data: DataSudoku = { ...hitungHasil("sudoku", seri, detik), detik, sudoku };
      window.scrollTo(0, 0);
      if (coba) {
        setHasil({ data, durasi: awal.durasi, kiriman: null });
        setSimpan({ status: "coba" });
        setFase("hasil");
        return;
      }
      const kiriman = buatKiriman({
        operationId: idOperasi(),
        jenis: "sudoku",
        durasi: awal.durasi,
        mulai: awal.mulai,
        pemilik,
        dibuat: new Date().toISOString(),
        ujiSiswa: testId,
        ringkas: { seri, detik },
        sudoku,
      });
      // Ditulis ke HP dulu: bila pengiriman terputus atau layar tertutup, hasil masih bisa dikirim dari menu.
      simpanTertunda(kiriman);
      setHasil({ data, durasi: awal.durasi, kiriman });
      setFase("hasil");
      kirim(kiriman);
    },
    [awal, coba, huruf, kirim, pemilik, testId],
  );

  useEffect(() => {
    if (simpan.status !== "menyimpan") return;
    const tahan = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [simpan.status]);

  if (fase === "jalan" && awal) return <MesinSudoku key={percobaan} awal={awal} huruf={huruf} coba={coba} aba={aba} onSelesai={selesai} />;

  if (fase === "hasil" && hasil) {
    const k = hasil.kiriman;
    const kirimUlang = () => {
      if (k) kirim(k);
    };
    return (
      <div className="kj-layar">
        {modeBanner}
        <header className="kj-top">
          <Link className="kj-back" href={kembali} aria-label="Kembali ke menu latihan">
            <Icon name="back" />
          </Link>
          <div className="kj-top-t">
            <b>Hasil Sudoku</b>
            <small>
              Baru saja · {DURASI_LABEL[hasil.durasi]} · {hasil.data.sudoku.soal.length} soal · {hasil.data.sudoku.huruf ? "Huruf" : "Angka"}
            </small>
          </div>
        </header>
        <main className="kj-isi kj-siap">
          <SudokuHasil
            data={hasil.data}
            status={<StatusSimpan simpan={simpan} bisaKirim={Boolean(k)} uji={Boolean(testId)} onKirim={kirimUlang} />}
            aksi={<AksiHasil coba={coba} simpan={simpan} bisaKirim={Boolean(k)} kembali={kembali} onUlang={() => setFase("siap")} onKirim={kirimUlang} />}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="kj-layar">
      {modeBanner}
      <header className="kj-top">
        <Link className="kj-back" href={kembali} aria-label="Kembali ke menu latihan">
          <Icon name="back" />
        </Link>
        <div className="kj-top-t">
          <b>Sudoku</b>
          <small>{coba ? "Mode coba" : "Latihan psikotes"}</small>
        </div>
      </header>
      <main className="kj-isi kj-siap">
        {pesan ? (
          <p className="notice notice-warning" role="status">
            {pesan}
          </p>
        ) : null}
        {coba ? <p className="notice notice-warning">Mode coba: hasil tidak disimpan.</p> : null}
        <section className="card lt-card" aria-labelledby="sd-cara-h">
          <span className="lt-ico lt-ico-sudoku" aria-hidden="true">
            {IKON_LATIHAN.sudoku}
          </span>
          <h2 id="sd-cara-h">Cara mengerjakan</h2>
          <ul className="kj-cara">
            <li>Isi semua kotak kosong. Setiap baris, kolom, dan kotak 3×3 harus berisi 1 sampai 9 (atau A sampai I) tepat satu kali.</li>
            <li>Ketuk kotak, lalu ketuk angka atau huruf di bawah. Isian boleh dihapus dan diganti selama waktu masih berjalan.</li>
            <li>Seperti di kertas: tidak ada tanda benar atau salah sampai latihan selesai.</li>
            <li>Setiap soal punya waktu sendiri. Saat waktu habis, soal berikutnya dibuka.</li>
            <li className="kj-cara-laptop">Di laptop bisa juga memakai keyboard: angka 1 sampai 9 atau huruf A sampai I, Backspace untuk menghapus, dan tombol panah untuk pindah kotak.</li>
          </ul>
        </section>
        <section className="card lt-card" aria-labelledby="sd-mode-h">
          <h2 id="sd-mode-h">Isi dengan</h2>
          <div className="lt-seg" role="group" aria-labelledby="sd-mode-h">
            <button
              type="button"
              aria-pressed={!huruf}
              onClick={() => {
                setHuruf(false);
                simpanPilihan(KUNCI_HURUF, false);
              }}
            >
              Angka 1 sampai 9
            </button>
            <button
              type="button"
              aria-pressed={huruf}
              onClick={() => {
                setHuruf(true);
                simpanPilihan(KUNCI_HURUF, true);
              }}
            >
              Huruf {HURUF_SUDOKU[0]} sampai {HURUF_SUDOKU[8]}
            </button>
          </div>
          <p className="lt-sub">Tes TNI AL sekarang memakai huruf.</p>
        </section>
        <section className="card lt-card" aria-labelledby="sd-durasi-h">
          <h2 id="sd-durasi-h">Durasi</h2>
          <div className="lt-seg" role="group" aria-labelledby="sd-durasi-h">
            {DURASI_LATIHAN.map((d) => (
              <button key={d} type="button" aria-pressed={durasi === d} onClick={() => pilihDurasi(d)}>
                {DURASI_LABEL[d]}
              </button>
            ))}
          </div>
          <p className="lt-sub">
            <b>
              {keteranganDurasi("sudoku", durasi)} · soal {TINGKAT_SUDOKU[durasi].nama}
            </b>
          </p>
        </section>
        <label className="kj-suara">
          <input
            type="checkbox"
            checked={suara}
            onChange={(e) => {
              setSuara(e.target.checked);
              simpanPilihan(KUNCI_SUARA, e.target.checked);
            }}
          />
          <span>
            <b>Bunyi aba-aba</b>
            <small>Bunyi dan suara saat soal berganti dan waktu habis.</small>
          </span>
        </label>
      </main>
      <footer className="kj-foot">
        <button type="button" className="btn btn-block kj-mulai" onClick={mulai}>
          Mulai latihan
        </button>
      </footer>
    </div>
  );
}
