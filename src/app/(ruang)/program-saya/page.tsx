import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { pilihProgramSaya } from "@/app/actions/ruang-belajar";
import { ActionForm } from "@/components/form";
import { Icon } from "@/components/icon";
import { Sampul } from "@/components/ruang-belajar";
import { PageHead } from "@/components/ui";
import { cariModul, modulProgram, PROGRAM, PROGRAM_KEYS } from "@/lib/core/ruang-belajar";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Program" };

export default async function ProgramSayaPage() {
  const actor = await requireActor({ roles: ["SISWA"] });
  const { program, konten } = await loadRuangBelajar(actor);
  const baru = program.length === 0;
  const daftar = PROGRAM_KEYS.filter((p) => baru || program.includes(p));
  return (
    <div className="page rb-page">
      <PageHead
        title={baru ? "Kamu mau masuk mana?" : "Program kamu"}
        description={baru ? "Materi, kelas, dan tryout akan mengikuti pilihanmu. Pilih dengan teliti: setelah ini, pindah program lewat pelatih." : program.length > 1 ? "Ketuk program yang ingin kamu buka sekarang." : "Ingin pindah atau menambah program? Minta pelatih mengubahnya."}
      />
      <ActionForm action={pilihProgramSaya} operationId={randomUUID()} className="rb-page">
        {(["TNI", "Polri"] as const).map((kelompok) => {
          const isi = daftar.filter((p) => PROGRAM[p].kelompok === kelompok);
          return isi.length ? (
            <section key={kelompok} className="rb-blok">
              <h2 className="section-title">{kelompok}</h2>
              <div className="rb-program">
                {isi.map((p) => {
                  const info = PROGRAM[p];
                  const modul = modulProgram(p).filter((m) => konten[m.id] !== "sembunyi").length;
                  return (
                    <button key={p} type="submit" name="program" value={p} className={`rb-pilih is-${info.tingkat}`} aria-current={p === program[0] ? "true" : undefined}>
                      <b>{info.nama}</b>
                      <span>{info.ket}</span>
                      <span>
                        {info.mapel.length} mapel, {modul} modul
                      </span>
                      <span className="rb-pilih-panah">
                        <Icon name="arrow" />
                      </span>
                      <span className="rb-kipas" aria-hidden="true">
                        {info.sampul.map((id) => (
                          <Sampul key={id} modul={cariModul(id)!} utama />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null;
        })}
      </ActionForm>
    </div>
  );
}
