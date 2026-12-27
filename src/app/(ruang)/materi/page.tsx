import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { KartuModul } from "@/components/ruang-belajar";
import { Empty, PageHead } from "@/components/ui";
import { canAturKonten, isMapel, MAPEL, modulProgram, persenModul, PROGRAM } from "@/lib/core/ruang-belajar";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Materi" };

export default async function MateriPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireActor();
  if (canAturKonten(actor)) redirect("/program");
  if (actor.user.peran !== "SISWA") redirect("/beranda");
  const [ruang, params] = await Promise.all([loadRuangBelajar(actor), searchParams]);
  const program = ruang.program[0];
  if (!program) redirect("/program-saya");
  const { nama, mapel } = PROGRAM[program];
  const pilih = isMapel(params.mapel) && mapel.includes(params.mapel) ? params.mapel : null;
  const tampil = modulProgram(program, pilih ?? undefined).filter((m) => ruang.konten[m.id] !== "sembunyi");
  const buka = tampil.filter((m) => ruang.konten[m.id] === "buka").length;
  return (
    <div className="page rb-page">
      <PageHead title={`Materi ${nama}`} description={`Setiap modul mulai dari dasar, lalu ditutup soal latihan dengan pembahasan. ${buka} dari ${tampil.length} modul sudah dibuka.`} />
      <nav className="rb-tab" aria-label="Pilih mapel">
        <Link href="/materi" aria-current={pilih ? undefined : "page"}>
          Semua mapel
        </Link>
        {mapel.map((m) => (
          <Link key={m} href={`/materi?mapel=${m}`} aria-current={pilih === m ? "page" : undefined}>
            {MAPEL[m]}
          </Link>
        ))}
      </nav>
      {tampil.length ? null : <Empty title="Belum ada modul">Modul mapel ini belum ditampilkan.</Empty>}
      {mapel.map((m) => {
        const rak = tampil.filter((x) => x.mapel === m);
        return rak.length ? (
          <section key={m} className="rb-blok">
            <h2 className="section-title">{MAPEL[m]}</h2>
            <div className="rb-rak">
              {rak.map((x) => (
                <KartuModul key={x.id} modul={x} status={ruang.konten[x.id]!} persen={persenModul(x, ruang.progres)} />
              ))}
            </div>
          </section>
        ) : null;
      })}
    </div>
  );
}
