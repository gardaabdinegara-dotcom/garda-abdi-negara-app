import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { KartuInteraktif } from "@/components/ruang-belajar";
import { Empty, PageHead } from "@/components/ui";
import { interaktifModul } from "@/lib/core/interaktif";
import { MODUL } from "@/lib/core/modul-data";
import { canAturKonten, isMapel, MAPEL, modulProgram, PROGRAM, type Mapel } from "@/lib/core/ruang-belajar";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Peraga Interaktif" };

export default async function InteraktifPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireActor({ roles: ["SISWA", "OWNER", "ADMIN"] });
  const pengelola = canAturKonten(actor);
  const [ruang, params] = await Promise.all([loadRuangBelajar(actor), searchParams]);
  const program = ruang.program[0];
  if (!pengelola && !program) redirect("/program-saya");
  const semua = pengelola ? MODUL : modulProgram(program!).filter((m) => ruang.konten[m.id] !== "sembunyi");
  const kartu = semua.flatMap((modul) => interaktifModul(modul.id).map((p) => ({ p, modul, buka: pengelola || ruang.konten[modul.id] === "buka" })));
  // Mapel tanpa peraga, seperti Seleksi UNHAN, tidak diberi tab.
  const mapel = (pengelola ? (Object.keys(MAPEL) as Mapel[]) : PROGRAM[program!].mapel).filter((m) => kartu.some((k) => k.modul.mapel === m));
  const pilih = isMapel(params.mapel) && mapel.includes(params.mapel) ? params.mapel : null;
  const tampil = kartu.filter((k) => !pilih || k.modul.mapel === pilih);
  return (
    <div className="page rb-page">
      {pengelola ? (
        <p className="crumbs">
          <Link href="/program">← Program & konten</Link>
        </p>
      ) : null}
      <PageHead
        title={pengelola ? "Peraga Interaktif" : `Peraga Interaktif ${PROGRAM[program!].nama}`}
        description={
          pengelola
            ? `${kartu.length} peraga. Kamu bisa mencoba semuanya; siswa hanya bisa membuka yang modulnya sudah dibuka.`
            : `Coba sendiri konsepnya, lalu jawab soalnya. ${kartu.filter((k) => k.buka).length} dari ${kartu.length} peraga sudah dibuka.`
        }
      />
      <nav className="rb-tab" aria-label="Pilih mapel">
        <Link href="/interaktif" aria-current={pilih ? undefined : "page"}>
          Semua mapel
        </Link>
        {mapel.map((m) => (
          <Link key={m} href={`/interaktif?mapel=${m}`} aria-current={pilih === m ? "page" : undefined}>
            {MAPEL[m]}
          </Link>
        ))}
      </nav>
      {tampil.length ? null : <Empty title="Belum ada peraga">Peraga mapel ini belum ditampilkan.</Empty>}
      {mapel.map((m) => {
        const rak = tampil.filter((k) => k.modul.mapel === m);
        return rak.length ? (
          <section key={m} className="rb-blok">
            <h2 className="section-title">{MAPEL[m]}</h2>
            <div className="rb-video">
              {rak.map((k) => (
                <KartuInteraktif key={k.p.id} pelajaran={k.p} modul={k.modul} buka={k.buka} />
              ))}
            </div>
          </section>
        ) : null;
      })}
    </div>
  );
}
