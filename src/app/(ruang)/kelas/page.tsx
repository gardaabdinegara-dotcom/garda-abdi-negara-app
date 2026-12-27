import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { KartuSegera, Segera } from "@/components/ruang-belajar";
import { PageHead } from "@/components/ui";
import { MAPEL, PROGRAM, sampulModul, WAJAH_MAPEL } from "@/lib/core/ruang-belajar";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Kelas video" };

export default async function KelasPage() {
  const actor = await requireActor({ roles: ["SISWA"] });
  const program = (await loadRuangBelajar(actor)).program[0];
  if (!program) redirect("/program-saya");
  return (
    <div className="page rb-page">
      <PageHead title={`Kelas video ${PROGRAM[program].nama}`} description="Penjelasan pengajar per mapel, dipasangkan dengan modulnya." />
      <KartuSegera judul="Kelas segera hadir" teks="Videonya masih disiapkan. Sementara ini, modul yang sudah dibuka bisa kamu baca dulu." href="/materi" tombol="Buka materi" />
      <div className="rb-video">
        {PROGRAM[program].mapel.map((m) => (
          <article key={m}>
            <div>
              <img src={sampulModul(WAJAH_MAPEL[m])} alt="" width={300} height={424} loading="lazy" />
              <span>
                <Icon name="clock" />
              </span>
            </div>
            <b>{MAPEL[m]}</b>
            <Segera />
          </article>
        ))}
      </div>
    </div>
  );
}
