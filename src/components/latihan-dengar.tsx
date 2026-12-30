"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { simpanDengar } from "@/app/actions/ruang-belajar";
import { benarNaskah, type JawabanDengar, type NaskahDengar, type PaketDengar } from "@/lib/dengar-hitung";
import { UJI_SISWA_FIELD } from "@/lib/core/uji-siswa";
import { PembacaNaskah, pecahKalimat, type JenisSuara, type Ucapan } from "@/lib/suara-inggris";
import { Icon } from "./icon";
import { useUjiSiswaId } from "./uji-siswa-context";
import "./latihan-dengar.css";

const HURUF = "ABCDE";
/** Pindah tampilan tanpa memuat ulang data; tombol kembali HP tetap berfungsi. */
const buka = (nomor: string | null) => {
  window.history.pushState(null, "", nomor ? `?naskah=${nomor}` : window.location.pathname);
  window.scrollTo(0, 0);
};
const lama = (n: NaskahDengar) => {
  const kata = n.kalimat.reduce((a, k) => a + k.teks.split(/\s+/).length, 0);
  return kata < 30 ? "kurang dari 15 detik" : `kira-kira ${Math.round(kata / 2.4 / 5) * 5} detik`;
};

type Simpan = { status: "menyimpan" | "tersimpan" | "gagal"; pesan: string; kirim: () => void };

export function LatihanDengar({ modul, judul, paket, awal, siswa }: { modul: string; judul: string; paket: PaketDengar; awal: JawabanDengar; siswa: boolean }) {
  const nomor = useSearchParams().get("naskah");
  const ujiId = useUjiSiswaId();
  const [pembaca] = useState(() => new PembacaNaskah());
  useSyncExternalStore(pembaca.langganan, pembaca.nomorVersi, () => 0);
  useEffect(() => pembaca.pasang(), [pembaca]);
  /** Jawaban yang sudah dicek. Naskah tanpa soal dicatat sebagai daftar kosong. */
  const [cek, setCek] = useState<JawabanDengar>(awal);
  const [simpan, setSimpan] = useState<Record<string, Simpan>>({});
  const n = paket.naskah.find((x) => x.nomor === nomor);

  useEffect(() => {
    pembaca.keAwal();
  }, [pembaca, nomor]);

  function periksa(naskah: NaskahDengar, jawaban: number[]) {
    setCek((c) => ({ ...c, [naskah.nomor]: jawaban }));
    if (!siswa || !naskah.soal.length) return;
    const data = new FormData();
    data.set("operation_id", crypto.randomUUID());
    data.set("modul", modul);
    data.set("nomor", naskah.nomor);
    data.set("jawaban", jawaban.join(","));
    if (ujiId) data.set(UJI_SISWA_FIELD, ujiId);
    const tandai = (status: Simpan["status"], pesan: string) => setSimpan((s) => ({ ...s, [naskah.nomor]: { status, pesan, kirim } }));
    async function kirim() {
      tandai("menyimpan", "Menyimpan nilai...");
      try {
        const hasil = await simpanDengar(data);
        tandai(hasil.ok ? "tersimpan" : "gagal", hasil.message);
      } catch {
        tandai("gagal", "Nilai belum tersimpan. Periksa sinyalmu.");
      }
    }
    void kirim();
  }

  if (n) {
    const berikut = paket.naskah[paket.naskah.indexOf(n) + 1] ?? null;
    return <Pemutar key={n.nomor} n={n} paket={paket} pembaca={pembaca} dicek={cek[n.nomor] ?? null} berikut={berikut} simpan={simpan[n.nomor] ?? null} siswa={siswa} periksa={(j) => periksa(n, j)} ulangi={() => setCek(({ [n.nomor]: _lama, ...sisa }) => sisa)} />;
  }

  const latihan = paket.naskah.filter((x) => x.soal.length);
  const selesai = latihan.filter((x) => cek[x.nomor]);
  const dikerjakan = selesai.reduce((a, x) => a + x.soal.length, 0);
  const benar = selesai.reduce((a, x) => a + benarNaskah(paket, x, cek[x.nomor]!), 0);
  const total = paket.soal.length;
  const grup: [string, string, NaskahDengar[]][] = [
    ["Pemanasan", "Contoh dari materi, tanpa soal. Coba tulis yang kamu dengar, lalu cocokkan.", paket.naskah.filter((x) => !x.soal.length)],
    ["Dasar", "Percakapan dua kalimat.", latihan.slice(0, 8)],
    ["Sedang", "Percakapan panjang, pengumuman, dan pesan suara.", latihan.slice(8, 14)],
    ["Sulit", "Diskusi, cerita, dan kuliah singkat.", latihan.slice(14)],
  ];
  return (
    <div className="page rb-page dg">
      <p className="crumbs">
        <Link href={`/materi/${modul}`}>← {judul}</Link>
      </p>
      <div>
        <h1>Latihan menyimak</h1>
        <p className="muted">Baca soalnya dulu, dengarkan, lalu jawab. Naskahnya terbuka setelah jawabanmu dicek.{siswa ? "" : " Kamu sedang mencoba, jadi nilainya tidak disimpan."}</p>
      </div>
      <section className="dg-skor">
        <div>
          <b>{dikerjakan ? `${benar} dari ${dikerjakan} benar` : `${total} soal menunggu`}</b>
          <p>{dikerjakan ? `${dikerjakan} dari ${total} soal sudah dicek` : "Mulai dari yang paling pendek"}</p>
        </div>
        <progress className="rb-batang" value={dikerjakan} max={total} aria-label="Soal yang sudah dicek" />
      </section>
      {grup.map(([nama, ket, isi]) => (
        <section key={nama}>
          <h2>{nama}</h2>
          <p className="muted">{ket}</p>
          <ul className="dg-rak">
            {isi.map((x) => {
              const j = cek[x.nomor];
              const b = j ? benarNaskah(paket, x, j) : 0;
              return (
                <li key={x.nomor}>
                  <button type="button" onClick={() => buka(x.nomor)}>
                    <span className="n">{x.nomor}</span>
                    <span className="dg-isi">
                      <b lang="en">{x.judul}</b>
                      <small>
                        {x.soal.length ? `${x.soal.length} soal, ` : ""}
                        {lama(x)}
                      </small>
                    </span>
                    {j ? <span className={`rb-tanda${b === x.soal.length ? " is-ok" : ""}`}>{x.soal.length ? `${b} dari ${x.soal.length} benar` : "Selesai"}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Pemutar({ n, paket, pembaca, dicek, berikut, simpan, siswa, periksa, ulangi }: { n: NaskahDengar; paket: PaketDengar; pembaca: PembacaNaskah; dicek: number[] | null; berikut: NaskahDengar | null; simpan: Simpan | null; siswa: boolean; periksa: (jawaban: number[]) => void; ulangi: () => void }) {
  const [pilih, setPilih] = useState<(number | null)[]>(() => dicek ?? n.soal.map(() => null));
  const [kali, setKali] = useState(0);
  const antre = useMemo<Ucapan[]>(() => n.kalimat.flatMap((k, baris) => pecahKalimat(k.teks).map((teks) => ({ teks, baris, siapa: k.pembicara, suara: n.pembicara.find((p) => p.nama === k.pembicara)!.suara as JenisSuara }))), [n]);
  const { jalan, posisi, kini, galat, siap, ada } = pembaca;
  const adaSuara = ada && pembaca.suara.length > 0;
  const lengkap = pilih.every((x) => x !== null);

  const kabar = !siap
    ? "Menyiapkan suara..."
    : !adaSuara
      ? "Suara bahasa Inggris belum ada di perangkat ini."
      : galat
        ? galat
        : jalan
          ? "Sedang dibacakan"
          : posisi > 0
            ? "Dijeda. Tekan putar untuk meneruskan."
            : !kali
              ? n.soal.length && !dicek
                ? "Baca soalnya dulu, baru tekan putar."
                : "Tekan putar untuk mulai."
              : dicek
                ? "Putar lagi sambil membaca naskahnya."
                : kali === 1
                  ? "Sudah sekali. Boleh sekali lagi."
                  : `Sudah ${kali} kali. Usahakan cukup dua kali.`;

  function tekanPutar() {
    if (jalan) return pembaca.jeda();
    const dari = posisi < antre.length ? posisi : 0;
    if (dari === 0) setKali((k) => k + 1);
    pembaca.mulai(antre, dari);
  }

  function tekanCek() {
    pembaca.keAwal();
    periksa(pilih.map(Number));
    document.getElementById("dg-kerja")?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="page rb-page dg">
      <p className="crumbs">
        <button type="button" className="dg-kembali" onClick={() => buka(null)}>
          ← Semua naskah
        </button>
      </p>
      <div>
        <p className="muted">Naskah {n.nomor}</p>
        <h1 lang="en">{n.judul}</h1>
      </div>
      <div className="dg-dua">
        <div className="dg-kiri">
          <section className="dg-alat" aria-label="Pemutar naskah">
            <div className="dg-orang">
              {n.pembicara.map((p) => (
                <div key={p.nama} className={kini?.siapa === p.nama ? "is-bicara" : undefined}>
                  <i aria-hidden="true">
                    <u />
                    <u />
                    <u />
                    <u />
                  </i>
                  {p.nama}
                </div>
              ))}
            </div>
            <div className="dg-jalan" aria-hidden="true">
              {antre.map((_, i) => (
                <i key={i} className={i < posisi || (jalan && i === posisi) ? "is-lewat" : undefined} />
              ))}
            </div>
            <div className="dg-kendali">
              <button type="button" className="dg-kecil" onClick={() => pembaca.keAwal()}>
                <Icon name="ulang" />
                Awal
              </button>
              <button type="button" className="dg-putar" onClick={tekanPutar} disabled={!adaSuara} aria-label={jalan ? "Jeda" : "Putar"}>
                <Icon name={jalan ? "jeda" : "putar"} />
              </button>
              <button type="button" className="dg-kecil" aria-pressed={pembaca.lambat} onClick={() => pembaca.aturLambat(!pembaca.lambat)}>
                Pelan
              </button>
            </div>
            <p className="dg-kabar" role="status">
              {kabar}
            </p>
          </section>
          {siap && !adaSuara ? <PasangSuara ada={ada} /> : adaSuara ? <PilihSuara pembaca={pembaca} /> : null}
        </div>
        <section className="card dg-kerja" id="dg-kerja">
          {n.soal.map((no, i) => {
            const q = paket.soal[no - 1]!;
            return (
              <fieldset key={no} className={`dg-soal${dicek ? " is-dicek" : ""}`}>
                <legend>
                  <small>Soal {no}</small>
                  <span lang="en">{q.tanya}</span>
                </legend>
                {q.pilihan.map((o, x) => {
                  const hasil = !dicek ? "" : x === q.kunci ? "benar" : x === dicek[i] ? "salah" : "";
                  return (
                    <label key={o} className={hasil ? `is-${hasil}` : undefined}>
                      <input type="radio" name={`soal-${no}`} checked={(dicek ?? pilih)[i] === x} disabled={Boolean(dicek)} onChange={() => setPilih((p) => p.map((v, k) => (k === i ? x : v)))} />
                      <i aria-hidden="true">{HURUF[x]}</i>
                      <span lang="en">{o}</span>
                      {hasil ? <em>{hasil === "benar" ? "Benar" : "Pilihanmu"}</em> : null}
                    </label>
                  );
                })}
                {dicek ? (
                  <p className="dg-bahas">
                    {q.bahas} <span className="muted">Bagian {q.bagian} di modul.</span>
                  </p>
                ) : null}
              </fieldset>
            );
          })}
          {!n.soal.length && !dicek ? (
            <div>
              <h2>Tulis yang kamu dengar</h2>
              <p className="muted">Dengarkan sekali untuk isinya. Putar lagi sambil menulis di buku, lalu buka naskahnya dan cocokkan.</p>
            </div>
          ) : null}
          {dicek ? (
            <div className="dg-naskah">
              <h2>Naskahnya</h2>
              {adaSuara ? <p className="muted">Ketuk satu baris untuk mendengarnya lagi.</p> : null}
              <ul>
                {n.kalimat.map((k, b) => (
                  <li key={b}>
                    <button type="button" className={kini?.baris === b ? "is-kini" : undefined} disabled={!adaSuara} onClick={() => pembaca.mulai(antre.filter((a) => a.baris === b), 0)}>
                      <small>{k.pembicara}</small>
                      <span lang="en">{k.teks}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted dg-kata">{n.kata}</p>
            </div>
          ) : null}
          {dicek && siswa && simpan ? (
            <p className={`dg-simpan is-${simpan.status}`} role="status">
              {simpan.pesan}
              {simpan.status === "gagal" ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={simpan.kirim}>
                  Simpan lagi
                </button>
              ) : null}
            </p>
          ) : null}
          <div className="dg-bawah">
            {!dicek ? (
              <button type="button" className="btn" disabled={!lengkap} onClick={tekanCek}>
                {n.soal.length ? "Cek jawaban" : "Buka naskah"}
              </button>
            ) : (
              <>
                <button type="button" className="btn" onClick={() => buka(berikut?.nomor ?? null)}>
                  {berikut ? "Naskah berikutnya" : "Lihat hasil"}
                </button>
                {n.soal.length ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      pembaca.keAwal();
                      setPilih(n.soal.map(() => null));
                      setKali(0);
                      ulangi();
                      window.scrollTo(0, 0);
                    }}
                  >
                    Kerjakan lagi
                  </button>
                ) : null}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function PasangSuara({ ada }: { ada: boolean }) {
  return (
    <div className="dg-pasang">
      <b>{ada ? "Suara bahasa Inggris belum ada" : "Browser ini belum bisa membacakan naskah"}</b>
      {ada ? (
        <>
          Di HP Android, pasang dulu, gratis:
          <ol>
            <li>Buka Setelan HP, cari &quot;text-to-speech&quot;.</li>
            <li>Pilih mesin dari Google, lalu pasang data suara English.</li>
            <li>Buka lagi halaman ini.</li>
          </ol>
        </>
      ) : (
        "Buka Ruang Garda dengan Chrome, atau minta temanmu membacakan naskah di bagian belakang modul."
      )}
    </div>
  );
}

function PilihSuara({ pembaca }: { pembaca: PembacaNaskah }) {
  const { suara, pilih } = pembaca;
  const satu = pilih.perempuan === pilih["laki-laki"];
  return (
    <details className="card dg-suara">
      <summary>
        <Icon name="dengar" />
        Suara
        <span>{satu ? "satu suara, dua nada" : "dua suara"}</span>
      </summary>
      <div>
        {(["perempuan", "laki-laki"] as const).map((j) => (
          <label key={j}>
            Suara {j}
            <select value={suara.indexOf(pilih[j]!)} onChange={(e) => pembaca.aturSuara(j, suara[Number(e.target.value)]!)}>
              {suara.map((v, i) => (
                <option key={v.voiceURI + i} value={i}>
                  {v.name.replace(/^Microsoft /, "").replace(/ - English.*/, "")} ({v.lang.replace("_", "-")})
                </option>
              ))}
            </select>
          </label>
        ))}
        <p className="muted">{satu ? "Perangkat ini hanya memakai satu suara Inggris, jadi laki-laki dan perempuan dibedakan dari tinggi nadanya." : "Pilihan suara mengikuti yang terpasang di perangkat ini."}</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() =>
            pembaca.mulai(
              [
                { teks: "Hello, this is the first voice.", baris: 0, siapa: "", suara: "perempuan" },
                { teks: "And this is the second voice.", baris: 1, siapa: "", suara: "laki-laki" },
              ],
              0,
            )
          }
        >
          Coba kedua suara
        </button>
      </div>
    </details>
  );
}
