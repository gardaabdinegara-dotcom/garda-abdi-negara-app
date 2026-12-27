import { redirect } from "next/navigation";
import { cariInteraktif } from "@/lib/core/interaktif";
import { bacaInteraktif, bolehBaca } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

/** Pelajaran interaktif satu halaman penuh. Login dan status modul diperiksa setiap kali dibuka. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const pelajaran = cariInteraktif((await params).id);
  if (!pelajaran || !(await bolehBaca(actor, pelajaran.modul))) redirect("/interaktif");
  // Nonce dibuat proxy untuk setiap permintaan, jadi skrip dan gaya halaman ini tetap tunduk pada CSP aplikasi.
  const nonce = request.headers.get("x-nonce") ?? "";
  const isi = (await bacaInteraktif(pelajaran.id)).replaceAll("__NONCE__", nonce);
  return new Response(isi, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
