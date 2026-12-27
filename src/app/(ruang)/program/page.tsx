import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { simpanKonten } from "@/app/actions/ruang-belajar";
import { ActionForm } from "@/components/form";
import { Batang, Segera } from "@/components/ruang-belajar";
import { Notice, PageHead } from "@/components/ui";
import { isMapel, isProgram, MAPEL, modulProgram, PROGRAM, PROGRAM_KEYS, sampulModul, type StatusModul } from "@/lib/core/ruang-belajar";
import { adaPdf, loadKontenOwner } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Program & konten" };

const PILIHAN: [StatusModul, string][] = [
  ["buka", "Buka"],
  ["segera", "Segera"],
  ["sembunyi", "Sembunyi"],
];

function Status({ sasaran, nama, kini }: { sasaran: string; nama: string; kini: StatusModul | null }) {
  return (
    <div className="rb-status" role="group" aria-label={`Status ${nama}`}>
      {PILIHAN.map(([status, label]) => (
        <button key={status} type="submit" name="atur" value={`${sasaran}=${status}`} className={`is-${status}`} aria-pressed={kini === status}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default async function ProgramPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireActor({ roles: ["OWNER", "ADMIN"] });
  const [{ konten, siswa }, params] = await Promise.all([loadKontenOwner(), searchParams]);
  const mapelDiminta = isMapel(params.mapel) ? params.mapel : null;
  // Tautan dari halaman modul hanya membawa mapel; pilih program pertama yang memuatnya.
  const program = isProgram(params.program) ? params.program : (PROGRAM_KEYS.find((p) => mapelDiminta && PROGRAM[p].mapel.includes(mapelDiminta)) ?? "akmil");
  const info = PROGRAM[program];
  const mapel = mapelDiminta && info.mapel.includes(mapelDiminta) ? mapelDiminta : info.mapel[0]!;
  const modul = modulProgram(program, mapel);
  const tanpaPdf = modul.filter((m) => konten[m.id] === "buka" && !adaPdf(m.id)).length;
  const belum = siswa.filter((s) => !s.program.length).length;
  return (
    <div className="page rb-page">
      <PageHead title="Program & konten" description={'Atur modul yang boleh dibuka siswa. Yang belum diatur otomatis bertanda "Segera hadir".'} />
      <nav className="rb-program-owner" aria-label="Pilih program">
        {PROGRAM_KEYS.map((p) => {
          const semua = modulProgram(p);
          const buka = semua.filter((m) => konten[m.id] === "buka").length;
          return (
            <Link key={p} href={`/program?program=${p}&mapel=${PROGRAM[p].mapel.includes(mapel) ? mapel : ""}`} aria-current={p === program ? "page" : undefined}>
              <b>{PROGRAM[p].nama}</b>
              <Batang nilai={Math.round((buka / semua.length) * 100)} label={`${PROGRAM[p].nama}: ${buka} dari ${semua.length} modul dibuka`} />
              <small className="n">
                {buka} dari {semua.length} modul dibuka, {siswa.filter((s) => s.program.includes(p)).length} siswa
              </small>
            </Link>
          );
        })}
      </nav>
      <section className="card rb-page">
        <div className="card-head">
          <div>
            <h2>Modul {info.nama}</h2>
            <p>Satu modul dipakai bersama. Membukanya di sini juga membukanya di program lain yang memakai mapel yang sama.</p>
          </div>
        </div>
        <nav className="rb-tab" aria-label="Pilih mapel">
          {info.mapel.map((m) => (
            <Link key={m} href={`/program?program=${program}&mapel=${m}`} aria-current={m === mapel ? "page" : undefined}>
              {MAPEL[m]}
            </Link>
          ))}
        </nav>
        {tanpaPdf ? <Notice tone="warning">{tanpaPdf} modul sudah dibuka tetapi PDF-nya belum ada di server ini. Siswa melihat daftar isinya, tetapi belum bisa membacanya.</Notice> : null}
        <ActionForm action={simpanKonten} operationId={randomUUID()}>
          <ul className="rb-atur">
            <li className="is-semua">
              <span>
                <b>Semua modul {MAPEL[mapel]}</b>
                <small>Mengubah seluruh modul mapel ini sekaligus</small>
              </span>
              <Status sasaran={`mapel:${mapel}`} nama={`semua modul ${MAPEL[mapel]}`} kini={null} />
            </li>
            {modul.map((m) => (
              <li key={m.id}>
                <Link href={`/materi/${m.id}`} prefetch={false}>
                  <img src={sampulModul(m.id)} alt="" width={44} height={52} loading="lazy" />
                  <span>
                    <b>{m.judul}</b>
                    <small>
                      {MAPEL[m.mapel]} modul {m.no}, {adaPdf(m.id) ? "PDF siap" : "PDF belum ada"}
                    </small>
                  </span>
                </Link>
                <Status sasaran={m.id} nama={m.judul} kini={konten[m.id]!} />
              </li>
            ))}
          </ul>
        </ActionForm>
      </section>
      <div className="rb-dua">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Program siswa</h2>
              <p>{siswa.length ? (belum ? `${belum} dari ${siswa.length} siswa belum punya program.` : "Semua siswa aktif sudah punya program.") : "Belum ada siswa aktif."}</p>
            </div>
          </div>
          <ul className="rb-siswa">
            {siswa.map((s) => (
              <li key={s.siswa_id}>
                <Link href={`/siswa/${s.siswa_id}#program`} prefetch={false}>
                  <span>
                    <b>{s.nama}</b>
                    <small>{s.program.length ? s.program.map((p) => PROGRAM[p].nama).join(", ") : "Belum dipilih"}</small>
                  </span>
                  <span className="rb-tautan">Atur</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>Peraga Interaktif dan tryout</h2>
          <p className="muted">Peraga ikut terbuka bersama modulnya, jadi tidak perlu diatur lagi.</p>
          <p>
            <Link href="/interaktif" className="rb-tautan">
              Coba semua Peraga Interaktif
            </Link>
          </p>
          <p className="muted">Tryout masih tampil di menu siswa dengan tanda ini.</p>
          <Segera />
          <p>
            <Link href="/tryout/contoh" className="rb-tautan">
              Lihat contoh layar ujian
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
