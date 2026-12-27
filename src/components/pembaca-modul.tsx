"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { tandaiBagianModul } from "@/app/actions/ruang-belajar";
import { acak, HEADER_PEMBACA } from "@/lib/core/acak";
import type { Modul } from "@/lib/core/ruang-belajar";
import { ActionForm } from "./form";
import { Icon } from "./icon";
import "./pembaca-modul.css";

const ZOOM = [1, 1.25, 1.5, 2, 2.5];
/** Batas titik gambar per halaman, supaya HP bermemori kecil tidak kehabisan memori. */
const MAKS_TITIK = 6_000_000;

async function bukaPdf(id: string, batal: AbortSignal): Promise<PDFDocumentProxy> {
  // Pembaca PDF hanya diunduh saat modul dibuka. Versi "legacy" dipakai supaya HP lama tetap bisa.
  const [pdfjs, res] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), fetch(`/baca/${id}/berkas`, { headers: { [HEADER_PEMBACA]: "1" }, signal: batal })]);
  if (!res.ok) throw new Error((res.headers.get("content-type") ?? "").startsWith("text/plain") ? await res.text() : "Modul gagal dimuat.");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs.getDocument({ data: acak(new Uint8Array(await res.arrayBuffer())) }).promise;
}

/** Satu halaman. Gambarnya dibuat saat hampir terlihat dan dibuang saat sudah jauh. */
function Halaman({ doc, no, total, lebar }: { doc: PDFDocumentProxy; no: number; total: number; lebar: number }) {
  const kotak = useRef<HTMLDivElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  const [dekat, setDekat] = useState(false);
  useEffect(() => {
    const pantau = new IntersectionObserver(([e]) => setDekat(e!.isIntersecting), { rootMargin: "120% 0px" });
    pantau.observe(kotak.current!);
    return () => pantau.disconnect();
  }, []);
  useEffect(() => {
    const c = kanvas.current!;
    if (!dekat || !lebar) return;
    let batal = false;
    let tugas: { cancel: () => void; promise: Promise<void> } | undefined;
    void (async () => {
      const page = await doc.getPage(no);
      if (batal) return;
      const asli = page.getViewport({ scale: 1 });
      const skala = Math.min((lebar / asli.width) * Math.min(window.devicePixelRatio || 1, 3), Math.sqrt(MAKS_TITIK / (asli.width * asli.height)));
      const viewport = page.getViewport({ scale: skala });
      // Digambar di kanvas terpisah dulu, supaya halaman tidak berkedip putih saat ukurannya diubah.
      const baru = document.createElement("canvas");
      baru.width = Math.round(viewport.width);
      baru.height = Math.round(viewport.height);
      tugas = page.render({ canvas: baru, viewport });
      await tugas.promise;
      if (batal) return;
      c.width = baru.width;
      c.height = baru.height;
      c.getContext("2d")!.drawImage(baru, 0, 0);
      baru.width = 0;
    })().catch((error: unknown) => {
      if (!batal) console.error(error);
    });
    return () => {
      batal = true;
      tugas?.cancel();
    };
  }, [doc, no, lebar, dekat]);
  useEffect(() => {
    if (!dekat && kanvas.current) kanvas.current.width = kanvas.current.height = 0;
  }, [dekat]);
  return (
    <div ref={kotak} className="pm-hal" data-hal={no} style={{ width: lebar || undefined }}>
      <canvas ref={kanvas} role="img" aria-label={`Halaman ${no} dari ${total}`} />
    </div>
  );
}

export function PembacaModul({ modul, mapel, selesai, siswa, userId, operationId }: { modul: Modul; mapel: string; selesai: number[]; siswa: boolean; userId: string; operationId: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [galat, setGalat] = useState("");
  const [coba, setCoba] = useState(0);
  const [hal, setHal] = useState(1);
  const [zoom, setZoom] = useState(0);
  const [ruang, setRuang] = useState(0);
  const [daftar, setDaftar] = useState(false);
  const panggung = useRef<HTMLDivElement>(null);
  const kunci = `baca:${userId}:${modul.id}`;

  useEffect(() => {
    const batal = new AbortController();
    let buka: PDFDocumentProxy | undefined;
    setGalat("");
    bukaPdf(modul.id, batal.signal).then(
      (d) => {
        buka = d;
        if (batal.signal.aborted) void d.loadingTask.destroy();
        else setDoc(d);
      },
      (error: unknown) => {
        if (batal.signal.aborted) return;
        console.error(error);
        setGalat(error instanceof TypeError ? "Koneksi terputus. Periksa internetmu, lalu coba lagi." : error instanceof Error ? error.message : "Modul gagal dimuat.");
      },
    );
    return () => {
      batal.abort();
      void buka?.loadingTask.destroy();
    };
  }, [modul.id, coba]);

  useEffect(() => {
    const ukur = new ResizeObserver(([e]) => setRuang(Math.floor(e!.contentRect.width)));
    ukur.observe(panggung.current!);
    return () => ukur.disconnect();
  }, []);

  const keHalaman = useCallback((n: number) => {
    const el = panggung.current?.querySelector(`[data-hal="${n}"]`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64 });
  }, []);

  // Lanjut di halaman terakhir, lalu catat halaman yang sedang dibaca di HP ini.
  const siap = Boolean(doc && ruang);
  useEffect(() => {
    if (!siap) return;
    let simpan = 1;
    try {
      simpan = Number(localStorage.getItem(kunci)) || 1;
    } catch {
      // Penyimpanan browser dimatikan: mulai dari depan.
    }
    if (simpan > 1) keHalaman(simpan);
    const pantau = new IntersectionObserver(
      (daftarHal) => {
        for (const e of daftarHal) {
          if (!e.isIntersecting) continue;
          const n = Number((e.target as HTMLElement).dataset.hal);
          setHal(n);
          try {
            localStorage.setItem(kunci, String(n));
          } catch {
            // Diabaikan: hanya kenyamanan.
          }
        }
      },
      { rootMargin: "-40% 0px -59% 0px" },
    );
    panggung.current!.querySelectorAll("[data-hal]").forEach((el) => pantau.observe(el));
    return () => pantau.disconnect();
  }, [siap, kunci, keHalaman]);

  // Mengubah ukuran mempertahankan halaman yang sedang dibaca.
  const ubahZoom = (arah: number) => {
    const n = hal;
    setZoom((z) => Math.min(ZOOM.length - 1, Math.max(0, z + arah)));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        keHalaman(n);
        // Lewati tepi kosong di kiri supaya tulisan langsung terlihat.
        const p = panggung.current;
        if (p && p.scrollWidth > p.clientWidth) p.scrollLeft = p.scrollWidth * 0.07;
      }),
    );
  };

  // Di layar sempit tepi kosong kiri kanan PDF dipotong, sehingga tulisannya lebih besar.
  const pas = ruang && ruang < 700 ? ruang * 1.14 : Math.min(ruang, 900);
  const lebar = Math.round(pas * ZOOM[zoom]!);
  const total = doc?.numPages ?? 0;
  const bagian = modul.halaman.reduce((n, mulai, i) => (mulai <= hal ? i + 1 : n), 0);
  const tuntas = new Set(selesai);

  return (
    <div className="pm" onContextMenu={(e) => e.preventDefault()}>
      <header className="pm-atas">
        <Link href={`/materi/${modul.id}`} className="pm-tombol" aria-label="Kembali ke halaman modul">
          <Icon name="x" />
        </Link>
        <div className="pm-judul">
          <small>
            {mapel} {modul.no}
          </small>
          <h1>{modul.judul}</h1>
        </div>
        <button type="button" className="pm-tombol" onClick={() => ubahZoom(-1)} disabled={!doc || zoom === 0} aria-label="Perkecil">
          <span aria-hidden="true">A−</span>
        </button>
        <button type="button" className="pm-tombol" onClick={() => ubahZoom(1)} disabled={!doc || zoom === ZOOM.length - 1} aria-label="Perbesar">
          <span aria-hidden="true">A+</span>
        </button>
      </header>

      <div ref={panggung} className={`pm-panggung${zoom ? " is-besar" : ""}`} aria-busy={!doc && !galat}>
        {doc ? (
          Array.from({ length: total }, (_, i) => <Halaman key={i} doc={doc} no={i + 1} total={total} lebar={i ? lebar : Math.min(lebar, Math.round(ruang * ZOOM[zoom]!))} />)
        ) : (
          <div className="pm-tunggu" role={galat ? "alert" : "status"}>
            <img src={`/brand/modul/${modul.id}.webp`} alt="" width={150} height={212} />
            <p>{galat || "Membuka modul..."}</p>
            {galat ? (
              <button type="button" className="btn" onClick={() => setCoba((n) => n + 1)}>
                Coba lagi
              </button>
            ) : null}
          </div>
        )}
      </div>

      <p className="pm-cetak">Modul ini hanya untuk dibaca di aplikasi Garda Abdi Negara.</p>

      <ActionForm action={tandaiBagianModul} operationId={operationId} className="pm-bawah">
        <input type="hidden" name="modul" value={modul.id} />
        {daftar ? (
          <nav className="pm-daftar" aria-label="Daftar isi modul">
            <ol>
              {modul.bagian.map(([judul], i) => (
                <li key={judul}>
                  <button
                    type="button"
                    aria-current={bagian === i + 1 ? "true" : undefined}
                    disabled={!doc}
                    onClick={() => {
                      setDaftar(false);
                      keHalaman(modul.halaman[i]!);
                    }}
                  >
                    <b className="n">{i + 1}</b>
                    <span>{judul}</span>
                    {tuntas.has(i + 1) ? <Icon name="check" /> : null}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className="pm-bar">
          <button type="button" className="pm-isi" aria-expanded={daftar} onClick={() => setDaftar(!daftar)}>
            <Icon name="book" />
            <span>
              <b>{bagian ? `${bagian}. ${modul.bagian[bagian - 1]![0]}` : "Daftar isi"}</b>
              <small className="n">{total ? `Halaman ${hal} dari ${total}` : "Memuat"}</small>
            </span>
          </button>
          {siswa && bagian ? (
            <button type="submit" name="bagian" value={`${bagian}=${tuntas.has(bagian) ? 0 : 1}`} className={`pm-selesai${tuntas.has(bagian) ? " is-ok" : ""}`} aria-pressed={tuntas.has(bagian)}>
              <Icon name="check" />
              {tuntas.has(bagian) ? "Selesai" : "Tandai selesai"}
            </button>
          ) : null}
        </div>
      </ActionForm>
    </div>
  );
}
