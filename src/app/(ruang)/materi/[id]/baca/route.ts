import { cariModul, MAPEL } from "@/lib/core/ruang-belajar";
import { adaPdf, bacaPdf, bolehBaca } from "@/lib/server/ruang-belajar";
import { getActor } from "@/lib/server/session";

const tolak = (pesan: string, status: number) => new Response(pesan, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/** PDF modul. Hanya untuk yang sudah login dan berhak; siswa hanya modul yang dibuka di programnya. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor || actor.user.wajib_ganti_password) return tolak("Silakan masuk dulu.", 401);
  const modul = cariModul((await params).id);
  if (!modul || !(await bolehBaca(actor, modul.id))) return tolak("Modul ini belum dibuka untuk Anda.", 403);
  if (!adaPdf(modul.id)) return tolak("PDF modul ini belum diunggah.", 404);
  return new Response(new Uint8Array(await bacaPdf(modul.id)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${MAPEL[modul.mapel]} ${String(modul.no).padStart(2, "0")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
