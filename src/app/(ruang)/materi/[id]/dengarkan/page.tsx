import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LatihanDengar } from "@/components/latihan-dengar";
import { paketDengar } from "@/lib/core/dengar";
import { cariModul } from "@/lib/core/ruang-belajar";
import { bolehBaca, loadJawabanDengar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Latihan menyimak" };

/** Naskah dan kuncinya hanya dikirim ke pengguna yang memang boleh membuka modulnya. */
export default async function DengarkanPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const modul = cariModul((await params).id);
  const paket = modul && paketDengar(modul.id);
  if (!modul || !paket || !(await bolehBaca(actor, modul.id))) redirect(modul ? `/materi/${modul.id}` : "/materi");
  return <LatihanDengar modul={modul.id} judul={modul.judul} paket={paket} awal={await loadJawabanDengar(actor, modul.id)} siswa={actor.user.peran === "SISWA"} />;
}
