import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { tandaiBagianModul } from "@/app/actions/ruang-belajar";
import { ActionForm } from "@/components/form";
import { Icon } from "@/components/icon";
import { Batang, Sampul, Segera } from "@/components/ruang-belajar";
import { SiapkanPembaca } from "@/components/siapkan-pembaca";
import { paketDengar } from "@/lib/core/dengar";
import { interaktifModul } from "@/lib/core/interaktif";
import { canAturKonten, cariModul, jumlahSoal, MAPEL, modulProgram, persenModul } from "@/lib/core/ruang-belajar";
import { adaPdf, bolehBaca, loadHasilDengar, loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: cariModul((await params).id)?.judul ?? "Modul" };
}

export default async function ModulPage({ params }: { params: Params }) {
  const actor = await requireActor();
  const modul = cariModul((await params).id);
  if (!modul) notFound();
  const pengelola = canAturKonten(actor);
  const [ruang, boleh] = await Promise.all([loadRuangBelajar(actor), bolehBaca(actor, modul.id)]);
  // Modul yang disembunyikan atau bukan bagian program siswa diperlakukan seperti tidak ada.
  if (!pengelola && (ruang.konten[modul.id] === "sembunyi" || !ruang.program.some((p) => modulProgram(p).some((m) => m.id === modul.id)))) notFound();
  const selesai = new Set(ruang.progres.modul[modul.id] ?? []);
  const persen = persenModul(modul, ruang.progres);
  const siswa = actor.user.peran === "SISWA" && boleh;
  const dengar = boleh && paketDengar(modul.id) !== null;
  const nilai = dengar && pengelola ? await loadHasilDengar(actor, modul.id) : [];
  const isi = modul.bagian.map(([judul, teks], i) => (
    <li key={judul}>
      <span className="n">{i + 1}</span>
      <span>
        <b>{judul}</b>
        <small>{teks}</small>
      </span>
      {siswa ? (
        <button type="submit" name="bagian" value={`${i + 1}=${selesai.has(i + 1) ? 0 : 1}`} className={`rb-cek${selesai.has(i + 1) ? " is-ok" : ""}`} aria-pressed={selesai.has(i + 1)} aria-label={`Tandai ${judul} selesai`}>
          <Icon name="check" />
        </button>
      ) : null}
    </li>
  ));
  return (
    <div className="page rb-page">
      <p className="crumbs">
        <Link href={pengelola ? `/program?mapel=${modul.mapel}` : "/materi"}>← {pengelola ? "Program & konten" : "Modul"}</Link>
      </p>
      <section className="rb-rinci">
        <Sampul modul={modul} utama />
        <div>
          <p className="muted">
            {MAPEL[modul.mapel]} modul {modul.no}
          </p>
          <h1>{modul.judul}</h1>
          {ruang.konten[modul.id] !== "buka" ? <Segera /> : null}
          <p className="muted">{modul.bagian.length} bagian dan {jumlahSoal(modul)} soal latihan dengan pembahasan.</p>
          <div className="rb-aksi">
            {boleh && adaPdf(modul.id) ? (
              <>
                <SiapkanPembaca />
                <Link href={`/baca/${modul.id}`} prefetch={false} className="btn">
                  <Icon name="book" />
                  {persen ? "Lanjut membaca" : "Baca modul"}
                </Link>
              </>
            ) : (
              <span className="rb-belum">{boleh ? "PDF modul ini belum diunggah" : "Belum dibuka"}</span>
            )}
            {dengar ? (
              <Link href={`/materi/${modul.id}/dengarkan`} prefetch={false} className="btn btn-secondary">
                <Icon name="dengar" />
                Dengarkan
              </Link>
            ) : null}
            {boleh
              ? interaktifModul(modul.id).map((p) => (
                  <a key={p.id} href={`/interaktif/${p.id}`} className="btn btn-secondary">
                    <Icon name="grid" />
                    Coba peraganya
                  </a>
                ))
              : null}
          </div>
          <h2>{boleh ? "Isi modul" : "Yang akan dipelajari"}</h2>
          {siswa ? (
            <>
              <p className="muted">Ketuk kotak di kanan setelah selesai membaca satu bagian.</p>
              <Batang nilai={persen} label={`${persen}% selesai`} />
              <ActionForm action={tandaiBagianModul} operationId={randomUUID()}>
                <input type="hidden" name="modul" value={modul.id} />
                <ol className="rb-bagian">{isi}</ol>
              </ActionForm>
            </>
          ) : (
            <ol className="rb-bagian">{isi}</ol>
          )}
          {dengar && pengelola ? (
            <section className="rb-nilai">
              <h2>Nilai latihan menyimak</h2>
              <p className="muted">{nilai.length ? "Siswa yang programnya memuat modul ini. Yang dihitung jawaban terakhir." : "Belum ada siswa di program ini."}</p>
              <ul className="rb-siswa">
                {nilai.map((s) => (
                  <li key={s.siswa_id}>
                    <Link href={`/siswa/${s.siswa_id}`} prefetch={false}>
                      <span>
                        <b>{s.nama}</b>
                        <small>{s.hasil.dikerjakan ? `${s.hasil.dikerjakan} dari ${s.hasil.total} soal dikerjakan` : "Belum mulai"}</small>
                      </span>
                      {s.hasil.dikerjakan ? <b>{s.hasil.benar} benar</b> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </section>
    </div>
  );
}
