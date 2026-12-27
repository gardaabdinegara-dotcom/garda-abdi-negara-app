import { Shell } from "@/components/shell";
import { PROGRAM, sampulModul } from "@/lib/core/ruang-belajar";
import { isPreview } from "@/lib/server/data";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { getUjiSiswa, requireActor } from "@/lib/server/session";
import { zonaLembaga } from "@/lib/server/zona";

// Tata letak ini hanya kerangka; setiap halaman tetap memeriksa hak aksesnya sendiri.
export default async function RuangLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const test = await getUjiSiswa();
  const program = actor.user.peran === "SISWA" ? (await loadRuangBelajar(actor)).program[0] : undefined;
  return (
    <Shell actor={actor} preview={await isPreview()} testId={test?.status === "aktif" ? test.id : undefined} zona={await zonaLembaga()} program={program ? { nama: PROGRAM[program].nama, sampul: sampulModul(PROGRAM[program].sampul[1]) } : undefined}>
      {children}
    </Shell>
  );
}
