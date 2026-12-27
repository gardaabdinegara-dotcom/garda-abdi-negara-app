import Link from "next/link";
import { gambarInteraktif, type Interaktif } from "@/lib/core/interaktif";
import { MAPEL, modulLanjut, modulProgram, persenModul, PROGRAM, sampulModul, WAJAH_MAPEL, type Modul, type StatusModul } from "@/lib/core/ruang-belajar";
import type { RuangBelajar } from "@/lib/server/ruang-belajar";
import { Icon } from "./icon";
import "./ruang-belajar.css";

export const Segera = () => <span className="rb-tanda">Segera hadir</span>;

export function Sampul({ modul, utama = false }: { modul: Modul; utama?: boolean }) {
  return (
    <span className="rb-sampul">
      <img src={sampulModul(modul.id)} alt="" width={300} height={424} loading={utama ? "eager" : "lazy"} />
      <b>
        <small>
          {MAPEL[modul.mapel]} {modul.no}
        </small>
        {/* Kata panjang boleh dipenggal di sampul yang sempit. */}
        {modul.judul.replace("Keanekaragaman", "Keaneka\u00adragaman")}
      </b>
    </span>
  );
}

export function Batang({ nilai, label }: { nilai: number; label: string }) {
  return <progress className="rb-batang" value={nilai} max={100} aria-label={label} />;
}

/** Satu modul di rak: sampul, lalu status baca atau tanda "Segera hadir". */
export function KartuModul({ modul, status, persen }: { modul: Modul; status: StatusModul; persen: number }) {
  const segera = status !== "buka";
  return (
    <Link href={`/materi/${modul.id}`} prefetch={false} className={`rb-modul${segera ? " is-segera" : ""}`}>
      <Sampul modul={modul} />
      <span className="rb-modul-ket">{segera ? <Segera /> : persen === 100 ? <span className="rb-tanda is-ok">Selesai</span> : persen ? <span className="n">{persen}% dibaca</span> : "Belum dibaca"}</span>
      {!segera && persen > 0 && persen < 100 ? <Batang nilai={persen} label={`${modul.judul}: ${persen}% dibaca`} /> : null}
    </Link>
  );
}

/** Satu pelajaran interaktif. Halamannya di luar kerangka aplikasi, jadi dibuka dengan tautan biasa. */
export function KartuInteraktif({ pelajaran, modul, buka }: { pelajaran: Interaktif; modul: Modul; buka: boolean }) {
  const isi = (
    <>
      <img src={gambarInteraktif(pelajaran.id)} alt="" width={480} height={300} loading="lazy" />
      <b>{pelajaran.judul}</b>
      <span>{pelajaran.ket}</span>
      {buka ? (
        <small>
          Modul {modul.no}, {pelajaran.langkah} langkah
        </small>
      ) : (
        <Segera />
      )}
    </>
  );
  return buka ? (
    <a href={`/interaktif/${pelajaran.id}`} className="rb-coba">
      {isi}
    </a>
  ) : (
    <article className="rb-coba is-segera">{isi}</article>
  );
}

export function KartuSegera({ judul, teks, href, tombol }: { judul: string; teks: string; href: string; tombol: string }) {
  return (
    <section className="rb-segera">
      <div>
        <h2>{judul}</h2>
        <p>{teks}</p>
      </div>
      <Link href={href} className="rb-tombol-kuning">
        {tombol}
      </Link>
    </section>
  );
}

/** Kartu utama Beranda siswa: pilih program, atau lanjutkan modul terakhir. */
export function LanjutBelajar({ ruang, sapa, info, chips }: { ruang: RuangBelajar; sapa: string; info: string; chips: { icon: React.ComponentProps<typeof Icon>["name"]; label: string; href: string }[] }) {
  const program = ruang.program[0];
  const modul = program ? modulLanjut(program, ruang.konten, ruang.progres) : null;
  const persen = modul ? persenModul(modul, ruang.progres) : 0;
  const mulai = modul && persen === 0;
  return (
    <section className={`rb-hero${modul ? "" : " is-polos"}`} aria-label="Lanjut belajar">
      <div>
        <p>{sapa}</p>
        {modul ? (
          <>
            <h1>{modul.judul}</h1>
            <p>
              {mulai ? "Mulai" : persen === 100 ? "Baca lagi" : "Lanjutkan"} {MAPEL[modul.mapel]} modul {modul.no} untuk {PROGRAM[program!].nama}
            </p>
            {persen ? (
              <>
                <Batang nilai={persen} label={`${persen}% selesai`} />
                <p className="n">{persen}% selesai</p>
              </>
            ) : null}
          </>
        ) : program ? (
          <>
            <h1>Modul {PROGRAM[program].nama} sedang disiapkan</h1>
            <p>Sambil menunggu, latihan psikotes sudah bisa dikerjakan.</p>
          </>
        ) : (
          <>
            <h1>Pilih program tujuanmu</h1>
            <p>Modul, peraga, dan tryout akan mengikuti pilihanmu.</p>
          </>
        )}
        <div className="rb-hero-aksi">
          <Link href={modul ? `/materi/${modul.id}` : program ? "/latihan" : "/program-saya"} className="hero-action">
            {modul ? (mulai ? "Mulai belajar" : "Lanjut belajar") : program ? "Buka latihan" : "Pilih program"}
            <Icon name="arrow" />
          </Link>
          <Link href="/akademik" className="hero-chip">
            <Icon name="check" />
            {info}
          </Link>
          {chips.map((chip) => (
            <Link key={chip.label} href={chip.href} className="hero-chip">
              <Icon name={chip.icon} />
              {chip.label}
            </Link>
          ))}
        </div>
      </div>
      {modul ? <Sampul modul={modul} utama /> : null}
    </section>
  );
}

/** Daftar mapel program aktif dan ajakan tryout di Beranda siswa. */
export function MapelProgram({ ruang }: { ruang: RuangBelajar }) {
  const program = ruang.program[0];
  if (!program) return null;
  return (
    <>
      <section className="rb-blok">
        <div className="row spread">
          <h2 className="section-title">Mapel untuk {PROGRAM[program].nama}</h2>
          <Link href="/materi" className="rb-tautan">
            Lihat semua modul
          </Link>
        </div>
        <div className="rb-mapel">
          {PROGRAM[program].mapel.map((mapel) => {
            const semua = modulProgram(program, mapel).filter((m) => ruang.konten[m.id] !== "sembunyi");
            if (!semua.length) return null;
            const buka = semua.filter((m) => ruang.konten[m.id] === "buka");
            const persen = Math.round(buka.reduce((sum, m) => sum + persenModul(m, ruang.progres), 0) / semua.length);
            return (
              <Link key={mapel} href={`/materi?mapel=${mapel}`} className="rb-mapel-kartu">
                <img src={sampulModul(WAJAH_MAPEL[mapel])} alt="" width={74} height={88} loading="lazy" />
                <span>
                  <b>{MAPEL[mapel]}</b>
                  <small>{buka.length ? `${buka.length} dari ${semua.length} modul dibuka` : `${semua.length} modul`}</small>
                  {buka.length ? <Batang nilai={persen} label={`${MAPEL[mapel]}: ${persen}% selesai`} /> : <Segera />}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
      <KartuSegera judul={`Tryout ${PROGRAM[program].nama}`} teks="Soalnya sedang disusun. Kamu akan melihatnya di sini begitu dibuka." href="/tryout" tombol="Lihat tryout" />
    </>
  );
}
