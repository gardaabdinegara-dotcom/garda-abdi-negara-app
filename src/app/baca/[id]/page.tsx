import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { PembacaModul } from "@/components/pembaca-modul";
import { UjiSiswaBanner } from "@/components/uji-siswa-banner";
import { cariModul, MAPEL } from "@/lib/core/ruang-belajar";
import { buatIzinBaca, infoPdf } from "@/lib/server/izin-baca";
import { adaPdf, bolehBaca, loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { getUjiSiswa, requireActor } from "@/lib/server/session";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: cariModul((await params).id)?.judul ?? "Modul" };
}

/** Pembaca modul layar penuh, di luar kerangka menu supaya halamannya selebar mungkin di HP. */
export default async function BacaPage({ params }: { params: Params }) {
  const actor = await requireActor();
  const modul = cariModul((await params).id);
  if (!modul) notFound();
  if (!(await bolehBaca(actor, modul.id)) || !adaPdf(modul.id)) redirect(`/materi/${modul.id}`);
  const [{ progres }, uji, info, izin] = await Promise.all([loadRuangBelajar(actor), getUjiSiswa(), infoPdf(modul.id), buatIzinBaca(modul.id)]);
  return (
    <>
      {uji?.status === "aktif" ? <UjiSiswaBanner id={uji.id} /> : null}
      <PembacaModul
        modul={modul}
        sumber={{ id: modul.id, ...info, izin }}
        mapel={MAPEL[modul.mapel]}
        selesai={progres.modul[modul.id] ?? []}
        siswa={actor.user.peran === "SISWA"}
        userId={actor.user.user_id}
        operationId={randomUUID()}
      />
    </>
  );
}
