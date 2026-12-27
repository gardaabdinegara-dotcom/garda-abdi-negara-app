import { createHash } from "node:crypto";
import { acak, HEADER_PEMBACA } from "@/lib/core/acak";
import { cariModul } from "@/lib/core/ruang-belajar";
import { adaPdf, bacaPdf, bolehBaca } from "@/lib/server/ruang-belajar";
import { getActor } from "@/lib/server/session";

const tolak = (pesan: string, status: number) => new Response(pesan, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/** Isi modul untuk pembaca di dalam web. Hak dan status modul diperiksa setiap kali, termasuk saat memakai simpanan HP. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get(HEADER_PEMBACA) !== "1") return tolak("Modul hanya bisa dibaca di dalam aplikasi.", 403);
  const actor = await getActor();
  if (!actor || actor.user.wajib_ganti_password) return tolak("Silakan masuk dulu.", 401);
  const modul = cariModul((await params).id);
  if (!modul || !(await bolehBaca(actor, modul.id))) return tolak("Modul ini belum dibuka untuk Anda.", 403);
  if (!adaPdf(modul.id)) return tolak("PDF modul ini belum diunggah.", 404);
  const isi = await bacaPdf(modul.id);
  const headers = {
    "Content-Type": "application/x-modul-garda",
    // HP menyimpan isinya, tetapi wajib bertanya dulu ke server sebelum memakainya lagi.
    "Cache-Control": "private, no-cache",
    ETag: `"${createHash("sha1").update(isi).digest("base64url")}"`,
    Vary: HEADER_PEMBACA,
  };
  const punya = request.headers.get("if-none-match")?.replace(/^W\//, "");
  return punya === headers.ETag ? new Response(null, { status: 304, headers }) : new Response(acak(isi), { headers });
}
