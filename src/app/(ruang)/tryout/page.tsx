import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KartuSegera, Segera } from "@/components/ruang-belajar";
import { PageHead } from "@/components/ui";
import { PROGRAM } from "@/lib/core/ruang-belajar";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Tryout" };

export default async function TryoutPage() {
  const actor = await requireActor({ roles: ["SISWA"] });
  const program = (await loadRuangBelajar(actor)).program[0];
  if (!program) redirect("/program-saya");
  const { nama, mapel } = PROGRAM[program];
  const jenis = [
    ["Tryout akademik", `Gabungan ${mapel.length} mapel program ini.`],
    ["Tryout psikotes", "Beberapa jenis latihan psikotes dalam satu rangkaian."],
    ["Simulasi lengkap", "Akademik, psikotes, dan nilai samapta dalam satu laporan."],
  ];
  return (
    <div className="page rb-page">
      <PageHead title={`Tryout ${nama}`} description={`Susunan soal dan waktunya akan mengikuti program ${nama}.`} />
      <KartuSegera judul="Tryout segera hadir" teks="Soalnya masih disusun. Kamu bisa mencoba layar ujiannya dulu dengan lima soal contoh." href="/tryout/contoh" tombol="Coba layar ujian" />
      <div className="rb-tiga">
        {jenis.map(([judul, teks]) => (
          <section key={judul} className="card">
            <h2>{judul}</h2>
            <p className="muted">{teks}</p>
            <Segera />
          </section>
        ))}
      </div>
    </div>
  );
}
