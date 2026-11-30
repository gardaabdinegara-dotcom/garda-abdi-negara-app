// Hasil Sudoku: skor (kotak kosong yang terisi benar dari semua soal), ringkasan, dan peta tiap soal.
// Tanpa hook, jadi aman di server (halaman hasil) dan di HP (hasil langsung). Warna lewat kelas CSS (CSP).
import type { SudokuSimpan } from "@/lib/core/latihan-simpan";
import { labelSudoku, nilaiSudoku, papanDariTeks } from "@/lib/core/sudoku";

export interface DataSudoku {
  skor: number;
  benar: number;
  dijawab: number;
  salah: number;
  /** Total kotak kosong semua soal. */
  kosong?: number;
  detik: number;
  sudoku: SudokuSimpan;
}

const jam = (detik: number) => `${String(Math.floor(detik / 60)).padStart(2, "0")}:${String(detik % 60).padStart(2, "0")}`;
const nada = (skor: number) => (skor < 45 ? " is-bad" : skor < 65 ? " is-warn" : "");

function Peta({ soal, isian, jawaban, huruf, no }: { soal: number[]; isian: number[]; jawaban: number[]; huruf: boolean; no: number }) {
  let benar = 0;
  let salah = 0;
  let belum = 0;
  const sel = soal.map((v, i) => {
    const kelas = [`c${(i % 9) + 1}`, `r${Math.floor(i / 9) + 1}`];
    let isi = labelSudoku(v, huruf);
    if (!v) {
      const x = isian[i]!;
      if (!x) {
        belum++;
        kelas.push("is-kosong");
        isi = "";
      } else if (x === jawaban[i]) {
        benar++;
        kelas.push("is-benar");
        isi = labelSudoku(x, huruf);
      } else {
        salah++;
        kelas.push("is-salah");
        isi = labelSudoku(x, huruf);
      }
    }
    return (
      <span key={i} className={kelas.join(" ")}>
        {isi}
      </span>
    );
  });
  return (
    <div className="sd-peta" role="img" aria-label={`Soal ${no}: ${benar} benar, ${salah} salah, ${belum} belum diisi`}>
      {sel}
    </div>
  );
}

export function SudokuHasil({ data, status, aksi }: { data: DataSudoku; status?: React.ReactNode; aksi?: React.ReactNode }) {
  const peta = data.sudoku.soal.map((q) => {
    try {
      return { q, n: nilaiSudoku(q.soal, q.isian) };
    } catch {
      return null;
    }
  });
  const kosong = data.kosong ?? peta.reduce((a, p) => a + (p?.n.kosong ?? 0), 0);
  const tuntas = peta.filter((p) => p && p.n.benar === p.n.kosong).length;
  return (
    <div className="sd-hasil">
      {status ? <div className="lt-hasil-status">{status}</div> : null}
      <section className="card lt-card" aria-labelledby="sd-skor-h">
        <div className="sd-skor">
          <span className={`sd-skor-angka${nada(data.skor)}`} aria-label={`Skor ${data.skor}`}>
            {data.skor}
          </span>
          <div>
            <h2 id="sd-skor-h">
              {data.benar} dari {kosong} kotak benar
            </h2>
            <p>Skor = kotak kosong yang terisi benar dari semua soal. Soal yang belum tuntas tetap dihitung kotak demi kotak.</p>
          </div>
        </div>
        <div className="sd-kv">
          <div>
            <b>{data.salah}</b>
            <span>kotak salah</span>
          </div>
          <div>
            <b>{Math.max(0, kosong - data.dijawab)}</b>
            <span>kotak belum diisi</span>
          </div>
          <div>
            <b>
              {tuntas} dari {data.sudoku.soal.length}
            </b>
            <span>soal selesai penuh</span>
          </div>
          <div>
            <b>{jam(data.detik)}</b>
            <span>lama mengerjakan</span>
          </div>
        </div>
      </section>
      {peta.map((p, i) =>
        p ? (
          <section key={i} className="card lt-card" aria-label={`Soal ${i + 1}`}>
            <h2>Soal {i + 1}</h2>
            <Peta soal={papanDariTeks(p.q.soal)} isian={papanDariTeks(p.q.isian)} jawaban={p.n.jawaban} huruf={data.sudoku.huruf} no={i + 1} />
            <ul className="sd-legenda">
              <li>
                <i className="is-benar" />
                Benar
              </li>
              <li>
                <i className="is-salah" />
                Salah
              </li>
              <li>
                <i className="is-kosong" />
                Belum diisi
              </li>
              <li>
                <i className="is-tetap" />
                Sudah ada dari soal
              </li>
            </ul>
          </section>
        ) : null,
      )}
      {aksi ? <div className="lt-aksi">{aksi}</div> : null}
    </div>
  );
}
