import { acak, HEADER_PEMBACA, UKURAN_POTONG } from "@/lib/core/acak";
import { cariModul } from "@/lib/core/ruang-belajar";
import { izinBacaSah } from "@/lib/server/izin-baca";
import { adaPdf, bacaPdf } from "@/lib/server/ruang-belajar";

const tolak = (pesan: string, status: number) => new Response(pesan, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/** Satu potongan isi modul untuk pembaca di dalam web. Hak baca diperiksa halaman pembaca, lalu dibawa sebagai izin. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const izin = request.headers.get(HEADER_PEMBACA);
  if (!izin) return tolak("Modul hanya bisa dibaca di dalam aplikasi.", 403);
  const modul = cariModul((await params).id);
  if (!modul || !(await izinBacaSah(modul.id, izin))) return tolak("Waktu membaca sudah habis. Muat ulang halaman ini.", 401);
  if (!adaPdf(modul.id)) return tolak("PDF modul ini belum diunggah.", 404);
  const isi = await bacaPdf(modul.id);
  const no = Number(new URL(request.url).searchParams.get("potong"));
  const mulai = no * UKURAN_POTONG;
  if (!Number.isInteger(no) || no < 0 || mulai >= isi.length) return tolak("Potongan tidak ada.", 400);
  return new Response(acak(isi.subarray(mulai, mulai + UKURAN_POTONG), mulai), {
    headers: {
      "Content-Type": "application/x-modul-garda",
      // Alamatnya memuat sidik isi, jadi HP boleh memakai simpanannya tanpa bertanya lagi.
      "Cache-Control": "private, max-age=2592000, immutable",
    },
  });
}
