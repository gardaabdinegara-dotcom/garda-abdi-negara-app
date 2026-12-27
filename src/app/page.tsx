import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import Link from "next/link";
import { ModeButton, PauliTryout, RunScore } from "@/components/landing-client";
import { tautanWa } from "@/lib/core/wa";
import styles from "./landing.module.css";

// Diunduh saat build lalu disajikan dari server sendiri, sama seperti huruf aplikasi.
const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "Garda Abdi Negara, bimbel TNI, Polri, dan Kedinasan di Gowa" },
  description: "Bimbingan belajar tatap muka di Gowa, Sulawesi Selatan, untuk calon peserta seleksi TNI, Polri, dan Kedinasan.",
};

export const viewport: Viewport = { themeColor: "#8d082c" };

const wa = (topik: string) => tautanWa("6282299582310", `Halo Garda Abdi Negara, saya ingin bertanya tentang ${topik}.`);

const DIGIT_WALL = ["46734", "12749", "47888", "87847", "28415"];
const ANSWERS = [2, 0, 3, 1, 4];
const KRAEPELIN = ["978725", "227721", "642894", "329184", "388596", "733296", "689453", "695929"];
const SUDOKU = ["1 34 6", " 56789", "78 12 ", "2 4 67", " 678 1"];
const SCORES = [["Lari", 85], ["Pull up", 87], ["Sit up", 69], ["Push up", 70]] as const;

const SHAPES = {
  segitiga: <path d="M12 3 22.5 21H1.5z" />,
  bulat: <circle cx="12" cy="12" r="9.5" />,
  bintang: <path d="m12 1.8 3.1 6.7 7.3.9-5.4 5 1.4 7.2L12 18l-6.4 3.6L7 14.4l-5.4-5 7.3-.9z" />,
  wajik: <path d="M12 1.5 21 12l-9 10.5L3 12z" />,
  plus: <path d="M8.5 2h7v6.5H22v7h-6.5V22h-7v-6.5H2v-7h6.5z" />,
};
type Shape = keyof typeof SHAPES;
const SHAPE_KEY: Shape[] = ["bintang", "bulat", "segitiga", "wajik", "plus"];
const SHAPE_PUZZLE: Shape[] = ["segitiga", "bintang", "plus", "bulat"];

const FAQ = [
  ["Apakah dijamin lulus?", "Tidak. Kelulusan ditentukan panitia seleksi. Kami melatih, mencatat hasilnya, dan menunjukkan bagian yang masih kurang."],
  ["Berapa biayanya?", "Biaya tergantung program. Tanyakan lewat WhatsApp dan sebutkan jalur yang dituju."],
  ["Apakah ini bagian dari TNI atau Polri?", "Bukan. Kami bimbingan belajar swasta. Pendaftaran seleksi resmi dilakukan sendiri lewat situs resmi instansi."],
  ["Di mana tempat belajarnya?", "Di Gowa, Sulawesi Selatan. Titik lokasi kami kirim lewat WhatsApp."],
];

function ShapeIcon({ name }: { name: Shape }) {
  return <svg viewBox="0 0 24 24">{SHAPES[name]}</svg>;
}

/** Garis lintasan berupa lingkaran yang makin besar dari satu titik tengah. */
function Lanes({ count, first, gap, center }: { count: number; first: number; gap: number; center: number }) {
  return Array.from({ length: count }, (_, i) => {
    const r = first + i * gap;
    return <path key={r} d={`M${center - r} ${center}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0`} />;
  });
}

function WaLink({ topik, className, children }: { topik: string; className?: string; children: React.ReactNode }) {
  return (
    <a className={className} href={wa(topik)} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function PhoneStage() {
  return (
    <div className={styles.stage} role="img" aria-label="Contoh tampilan aplikasi Ruang Garda: tes Pauli, nilai samapta, dan target mingguan">
      <div className={`${styles.phone} ${styles.phoneBack}`}>
        <h4>Tes Pauli</h4>
        <span className={styles.dim}>Dijawab 11</span>
        <div className={styles.pauliMini}>
          <span>7</span>
          <span>6</span>
          <b>4</b>
          <em>?</em>
          <b>5</b>
          <span>4</span>
          <span>8</span>
        </div>
        <div className={styles.keysMini}>
          {[..."1234567890"].map((digit) => (
            <span key={digit}>{digit}</span>
          ))}
        </div>
      </div>
      <div className={`${styles.phone} ${styles.phoneFront}`}>
        <h4>Nilai samapta</h4>
        <span className={styles.dim}>Tes kelima</span>
        <div className={styles.bigScore}>
          78
          <i>
            naik 14 dari
            <br />
            tes pertama
          </i>
        </div>
        <svg className={styles.chart} viewBox="0 0 236 112">
          <path className={styles.art} d="M0 16H236M0 60H236M0 104H236" />
          <path className={styles.area} d="M6 92 62 78 118 82 174 46 226 22V104H6z" />
          <path className={styles.line} pathLength="1" d="M6 92 62 78 118 82 174 46 226 22" />
          <circle cx="226" cy="22" r="9" />
        </svg>
        <ul className={styles.bars}>
          {SCORES.map(([label, score]) => (
            <li key={label}>
              {label}
              <svg className={styles.bar}>
                <rect width={`${score}%`} height="100%" rx="4" />
              </svg>
              <b>{score}</b>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.target}>
        <h4>Target minggu ini</h4>
        <span className={styles.dim}>2 dari 3 latihan selesai</span>
        <ul className={styles.days}>
          <li className={styles.done}>Sen</li>
          <li>Sel</li>
          <li className={styles.done}>Rab</li>
          <li className={styles.today}>Kam</li>
          <li>Jum</li>
          <li>Sab</li>
        </ul>
      </div>
    </div>
  );
}

function Tracks() {
  return (
    <ul className={styles.tracks}>
      <li className={styles.fire}>
        <div className={styles.art}>
          <svg className={styles.oval} viewBox="0 0 560 560" aria-hidden="true">
            <Lanes count={5} first={120} gap={34} center={280} />
            <path className={styles.runner} pathLength="1" d="M109 280a171 171 0 1 1 342 0a171 171 0 1 1-342 0" />
          </svg>
        </div>
        <div className={styles.body}>
          <h3>TNI</h3>
          <p>Psikotes, samapta, dan akademik untuk calon prajurit.</p>
          <WaLink topik="program TNI">Tanya program TNI</WaLink>
        </div>
      </li>
      <li className={styles.gold}>
        <div className={styles.art}>
          <div className={styles.digitWall} aria-hidden="true">
            {DIGIT_WALL.flatMap((row, i) =>
              [...row].map((digit, j) => (
                <span key={`${i}-${j}`} className={j === 2 && (i === 1 || i === 2) ? styles.on : undefined}>
                  {digit}
                </span>
              )),
            )}
          </div>
        </div>
        <div className={styles.body}>
          <h3>Polri</h3>
          <p>Psikotes, samapta, dan akademik untuk calon anggota Polri.</p>
          <WaLink topik="program Polri">Tanya program Polri</WaLink>
        </div>
      </li>
      <li className={styles.blush}>
        <div className={styles.art}>
          <div className={styles.answers} aria-hidden="true">
            {ANSWERS.map((picked, i) => (
              <div key={i}>
                {i + 1}
                {[..."ABCDE"].map((letter, j) => (
                  <span key={letter} className={j === picked ? styles.picked : undefined}>
                    {letter}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className={styles.body}>
          <h3>Kedinasan</h3>
          <p>SKD (TWK, TIU, TKP) dan samapta untuk sekolah kedinasan.</p>
          <WaLink topik="program Kedinasan">Tanya program Kedinasan</WaLink>
        </div>
      </li>
    </ul>
  );
}

function Tests() {
  return (
    <div className={styles.tests}>
      <PauliTryout />
      <div className={styles.goldTile}>
        <div className={styles.kraepelin} aria-hidden="true">
          {KRAEPELIN.map((column, i) => (
            <div key={i} className={i === 3 ? styles.on : undefined}>
              {[...column].map((digit, j) => (
                <div key={j}>{digit}</div>
              ))}
            </div>
          ))}
        </div>
        <h3>Kraepelin</h3>
      </div>
      <div>
        <div className={styles.keyRow} aria-hidden="true">
          {[..."40637"].map((digit) => (
            <span key={digit}>{digit}</span>
          ))}
        </div>
        <div className={styles.puzzle} aria-hidden="true">
          3 7 0 4<u>?</u>
        </div>
        <h3>Angka hilang</h3>
      </div>
      <div className={styles.blushTile}>
        <div className={styles.keyRow} aria-hidden="true">
          {SHAPE_KEY.map((name) => (
            <span key={name}>
              <ShapeIcon name={name} />
            </span>
          ))}
        </div>
        <div className={styles.puzzle} aria-hidden="true">
          {SHAPE_PUZZLE.map((name) => (
            <ShapeIcon key={name} name={name} />
          ))}
          <u>?</u>
        </div>
        <h3>Simbol hilang</h3>
      </div>
      <div>
        <div className={styles.sudoku} aria-hidden="true">
          {SUDOKU.flatMap((row, i) =>
            [...row].map((digit, j) => (
              <span
                key={`${i}-${j}`}
                className={[j === 2 && styles.colEdge, i === 2 && styles.rowEdge, i === 1 && j === 3 && styles.on].filter(Boolean).join(" ") || undefined}
              >
                {digit.trim()}
              </span>
            )),
          )}
        </div>
        <h3>Sudoku</h3>
      </div>
    </div>
  );
}

/** Halaman depan untuk umum. Tidak membaca data siswa; aplikasi tetap dibuka lewat /masuk atau /beranda. */
export default function Home() {
  return (
    <div className={`${onest.variable} ${styles.page}`}>
      <section className={`${styles.hero} ${styles.fire}`}>
        <svg className={styles.heroLanes} viewBox="0 0 1150 1150" aria-hidden="true">
          <Lanes count={8} first={190} gap={52} center={575} />
        </svg>
        <div className={styles.wrap}>
          <header className={styles.topbar}>
            <span className={styles.brand}>
              <img src="/brand/garda-logo-192-v1.webp" alt="" width={52} height={52} />
              <span>Garda Abdi Negara</span>
            </span>
            <nav aria-label="Menu utama">
              <a href="#jalur">Jalur</a>
              <a href="#psikotes">Psikotes</a>
              <a href="#samapta">Samapta</a>
              <a href="#tanya">Tanya jawab</a>
            </nav>
            <ModeButton />
            <Link className={styles.btn} href="/masuk">
              Masuk siswa
            </Link>
          </header>
          <div className={styles.heroGrid}>
            <div>
              <h1>Belajar masuk TNI, Polri, dan Kedinasan</h1>
              <p>Latihan tatap muka di Gowa, dilengkapi aplikasi untuk belajar dan memantau nilai dari HP.</p>
              <div className={styles.actions}>
                <WaLink className={styles.btn} topik="pendaftaran">
                  Daftar lewat WhatsApp
                </WaLink>
                <a className={`${styles.btn} ${styles.btnGhost}`} href="#psikotes">
                  Coba soal psikotes
                </a>
              </div>
            </div>
            <PhoneStage />
          </div>
        </div>
      </section>
      <main>
        <section className={styles.section} id="jalur">
          <div className={styles.wrap}>
            <h2>Pilih jalur yang kamu tuju</h2>
            <Tracks />
          </div>
        </section>
        <section className={styles.section} id="psikotes">
          <div className={styles.wrap}>
            <h2>Lima tes psikotes, dilatih sampai terbiasa</h2>
            <Tests />
          </div>
        </section>
        <section className={`${styles.run} ${styles.fire}`} id="samapta">
          <RunScore />
        </section>
        <section className={styles.section}>
          <div className={`${styles.wrap} ${styles.parents}`}>
            <div>
              <h2>Orang tua ikut mendapat kabar</h2>
              <p className={styles.lead}>Kehadiran siswa bisa dikabarkan lewat WhatsApp. Siswa juga bisa membuka nilainya sendiri kapan saja dari HP.</p>
            </div>
            <div className={styles.chat}>
              <p>Raka hadir di latihan samapta hari ini pukul 15.28.</p>
              <p className={styles.reply}>Terima kasih infonya. Nilai larinya sudah naik?</p>
              <p>Sudah, dari 71 menjadi 85. Pull up juga naik.</p>
              <small>Contoh percakapan</small>
            </div>
          </div>
        </section>
        <section className={styles.section}>
          <div className={styles.wrap}>
            <h2>Cara bergabung</h2>
            <ol className={styles.steps}>
              <li>
                <h3>Kirim pesan</h3>
                <p>Hubungi kami lewat WhatsApp dan sebutkan jalur yang dituju.</p>
              </li>
              <li>
                <h3>Pilih program</h3>
                <p>Kami jelaskan materi, jadwal, dan biayanya.</p>
              </li>
              <li>
                <h3>Mulai latihan</h3>
                <p>Kamu mendapat akun aplikasi dan mulai belajar.</p>
              </li>
            </ol>
          </div>
        </section>
        <section className={styles.section} id="tanya">
          <div className={`${styles.wrap} ${styles.faq}`}>
            <h2>Tanya jawab</h2>
            <div>
              {FAQ.map(([question, answer], i) => (
                <details key={question} open={i === 0}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className={`${styles.closing} ${styles.fire}`}>
        <div className={styles.wrap}>
          <img className={styles.emblem} src="/brand/garda-icon-512-v1.png" alt="Lambang Garda Abdi Negara" width={210} height={210} loading="lazy" />
          <h2>Mulai dari satu pesan WhatsApp</h2>
          <WaLink className={styles.btn} topik="pendaftaran">
            Hubungi 0822-9958-2310
          </WaLink>
          <div className={styles.footer}>
            <span>Garda Abdi Negara, Gowa, Sulawesi Selatan</span>
            <a href="https://www.instagram.com/gardaabdinegara/" target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href="https://www.tiktok.com/@gardaabdinegara" target="_blank" rel="noopener noreferrer">
              TikTok
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
