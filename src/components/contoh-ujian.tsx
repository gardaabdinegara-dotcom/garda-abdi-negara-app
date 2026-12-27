"use client";

import { useEffect, useState } from "react";

const SOAL: { mapel: string; tanya: string; pilihan: string[]; kunci: number; bahas: string }[] = [
  { mapel: "Matematika", tanya: "Harga sepatu Rp400.000 dipotong 15%. Berapa yang harus dibayar?", pilihan: ["Rp320.000", "Rp340.000", "Rp345.000", "Rp360.000", "Rp385.000"], kunci: 1, bahas: "Potongannya 15% dari 400.000, yaitu 60.000. Jadi 400.000 dikurangi 60.000." },
  { mapel: "Matematika", tanya: "Dimas berlari 2.400 meter dalam 12 menit dengan laju tetap. Berapa meter jarak yang ia tempuh dalam 5 menit?", pilihan: ["800", "900", "1.000", "1.100", "1.200"], kunci: 2, bahas: "Dalam 1 menit ia menempuh 200 meter, jadi dalam 5 menit 1.000 meter." },
  { mapel: "Penalaran", tanya: "Semua peserta membawa kartu. Rani adalah peserta. Kesimpulan yang pasti benar adalah...", pilihan: ["Rani lupa membawa kartu", "Hanya Rani yang membawa kartu", "Semua yang membawa kartu adalah peserta", "Rani membawa kartu", "Sebagian peserta tidak membawa kartu"], kunci: 3, bahas: "Rani termasuk peserta, dan semua peserta membawa kartu." },
  { mapel: "Bahasa Inggris", tanya: "She ___ to the library every Monday.", pilihan: ["go", "goes", "going", "gone", "are go"], kunci: 1, bahas: "Kebiasaan memakai simple present. Subjek she membuat kata kerjanya menjadi goes." },
  { mapel: "Penalaran", tanya: "Angka berikutnya dari 3, 6, 12, 24 adalah...", pilihan: ["30", "36", "42", "46", "48"], kunci: 4, bahas: "Setiap angka dikali 2, jadi 24 dikali 2." },
];
const DETIK = 300;

export function ContohUjian() {
  const [no, setNo] = useState(0);
  const [jawab, setJawab] = useState<Record<number, number>>({});
  const [ragu, setRagu] = useState<Record<number, boolean>>({});
  const [sisa, setSisa] = useState(DETIK);
  const [selesai, setSelesai] = useState(false);
  const tutup = selesai || sisa === 0;
  useEffect(() => {
    if (tutup) return;
    const timer = setInterval(() => setSisa((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [tutup]);

  if (tutup) {
    const benar = SOAL.filter((s, i) => jawab[i] === s.kunci).length;
    return (
      <section className="card rb-hasil">
        <h2>
          Benar {benar} dari {SOAL.length}
        </h2>
        <ol>
          {SOAL.map((s, i) => (
            <li key={s.tanya}>
              <b>{s.tanya}</b>
              <span className={jawab[i] === s.kunci ? "rb-tanda is-ok" : "rb-tanda"}>{jawab[i] === undefined ? "Tidak dijawab" : jawab[i] === s.kunci ? "Benar" : `Jawabanmu ${s.pilihan[jawab[i]!]}`}</span>
              <p>
                Jawaban: {s.pilihan[s.kunci]}. {s.bahas}
              </p>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setJawab({});
            setRagu({});
            setNo(0);
            setSisa(DETIK);
            setSelesai(false);
          }}
        >
          Ulangi
        </button>
      </section>
    );
  }
  const soal = SOAL[no]!;
  return (
    <div className="rb-ujian">
      <section className="card" aria-label={`Soal ${no + 1}`}>
        <p className="muted n">
          Soal {no + 1} dari {SOAL.length}, {soal.mapel}
        </p>
        <p className="rb-soal">{soal.tanya}</p>
        <div className="rb-opsi">
          {soal.pilihan.map((p, i) => (
            <button key={p} type="button" aria-pressed={jawab[no] === i} onClick={() => setJawab({ ...jawab, [no]: i })}>
              <i>{"ABCDE"[i]}</i>
              {p}
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="btn btn-secondary" disabled={no === 0} onClick={() => setNo(no - 1)}>
            Sebelumnya
          </button>
          <button type="button" className="btn btn-secondary" aria-pressed={Boolean(ragu[no])} onClick={() => setRagu({ ...ragu, [no]: !ragu[no] })}>
            {ragu[no] ? "Batal ragu" : "Ragu-ragu"}
          </button>
          {no < SOAL.length - 1 ? (
            <button type="button" className="btn" onClick={() => setNo(no + 1)}>
              Berikutnya
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setSelesai(true)}>
              Selesai
            </button>
          )}
        </div>
      </section>
      <section className="card" aria-label="Waktu dan nomor soal">
        <p className="muted">Sisa waktu</p>
        <p className="rb-waktu n">
          {String(Math.floor(sisa / 60)).padStart(2, "0")}:{String(sisa % 60).padStart(2, "0")}
        </p>
        <div className="rb-nomor">
          {SOAL.map((s, i) => (
            <button key={s.tanya} type="button" className={ragu[i] ? "is-ragu" : i in jawab ? "is-jawab" : undefined} aria-current={i === no ? "true" : undefined} aria-label={`Soal ${i + 1}, ${ragu[i] ? "ragu-ragu" : i in jawab ? "dijawab" : "belum dijawab"}`} onClick={() => setNo(i)}>
              {i + 1}
            </button>
          ))}
        </div>
        <p className="muted small">Hijau sudah dijawab, kuning ragu-ragu.</p>
      </section>
    </div>
  );
}
