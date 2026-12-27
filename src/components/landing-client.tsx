"use client";

import { useLayoutEffect, useRef, useState } from "react";
import styles from "@/app/landing.module.css";
import { garjasScore } from "@/lib/core/samapta-garjas";
import type { Gender } from "@/lib/core/types";
import { toggleAppearance } from "./theme-toggle";

export function ModeButton() {
  return (
    <button className={styles.mode} type="button" onClick={toggleAppearance} aria-label="Ganti tampilan terang atau gelap">
      <svg className={styles.moon} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
      </svg>
      <svg className={styles.sun} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </svg>
    </button>
  );
}

const QUESTIONS = 10;
/** Tinggi satu angka di kolom Pauli, sama dengan .digits span di CSS. */
const DIGIT_HEIGHT = 84;
const INTRO = "Jumlahkan dua angka yang terang, lalu ketik angka terakhirnya.";
// Deret pertama tetap agar hasil dari server dan browser sama; deret berikutnya acak.
const FIRST_DECK = [5, 3, 8, 6, 7, 4, 9, 2, 6, 8, 7, 3];
const newDeck = () => FIRST_DECK.map(() => 1 + Math.floor(Math.random() * 9));

/** Cicipan tes Pauli 10 soal berantai. Hasilnya tidak disimpan. */
export function PauliTryout() {
  const [deck, setDeck] = useState(FIRST_DECK);
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [message, setMessage] = useState(INTRO);
  const column = useRef<HTMLDivElement>(null);
  const finished = index >= QUESTIONS;

  // Lewat ref, bukan atribut style: CSP menolak style inline yang dikirim dari server.
  useLayoutEffect(() => {
    if (column.current) column.current.style.translate = `0 ${-DIGIT_HEIGHT * (index + 0.5)}px`;
  }, [index]);

  function answer(digit: number) {
    if (finished) {
      setDeck(newDeck());
      setIndex(0);
      setCorrect(0);
      setMessage(INTRO);
      return;
    }
    const a = deck[index]!;
    const b = deck[index + 1]!;
    const sum = a + b;
    const right = sum % 10 === digit;
    const total = correct + (right ? 1 : 0);
    setCorrect(total);
    setIndex(index + 1);
    if (index + 1 === QUESTIONS) setMessage(`Selesai, ${total} dari ${QUESTIONS} benar. Tekan angka mana saja untuk mulai lagi.`);
    else setMessage(right ? `Benar. ${a} + ${b} = ${sum}.` : `Kurang tepat. ${a} + ${b} = ${sum}, jadi jawabannya ${sum % 10}.`);
  }

  return (
    <div className={`${styles.tryout} ${styles.fire}`}>
      <h3>Coba tes Pauli</h3>
      <p aria-live="polite">{message}</p>
      <div className={styles.reel} aria-hidden="true">
        <div className={styles.digits} ref={column}>
          {deck.map((digit, i) => (
            <span key={i} className={!finished && (i === index || i === index + 1) ? styles.on : undefined}>
              {digit}
            </span>
          ))}
        </div>
        <div className={styles.slot}>?</div>
      </div>
      <span className="sr-only">{finished ? "" : `Soal ${index + 1}: ${deck[index]} ditambah ${deck[index + 1]}`}</span>
      <div className={styles.keypad}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((digit) => (
          <button key={digit} type="button" onClick={() => answer(digit)}>
            {digit}
          </button>
        ))}
      </div>
    </div>
  );
}

const LAP = 400;
const LAPS = 9;
const GENDERS: [Gender, string][] = [["L", "Putra"], ["P", "Putri"]];

/** Nilai lari 12 menit memakai tabel yang sama dengan Tes Samapta di aplikasi. */
export function RunScore() {
  const [gender, setGender] = useState<Gender>("L");
  const [meters, setMeters] = useState(2600);
  const score = garjasScore("lari", meters, gender, 20) ?? 0;
  const laps = meters / LAP;

  return (
    <div className={styles.wrap}>
      <div>
        <h2>Larimu 12 menit, nilainya berapa?</h2>
        <p>Geser sesuai jarak larimu. Pull up, sit up, push up, shuttle run, dan renang juga dilatih dan dinilai.</p>
        <div className={styles.gender} role="radiogroup" aria-label="Jenis kelamin">
          {GENDERS.map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="jenis-kelamin" value={value} checked={gender === value} onChange={() => setGender(value)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <div className={styles.distance}>
          <label htmlFor="jarak-lari">Jarak lari</label>
          <output htmlFor="jarak-lari">{meters.toLocaleString("id-ID")} m</output>
        </div>
        <input className={styles.slider} type="range" id="jarak-lari" min={1000} max={3500} step={20} value={meters} onChange={(event) => setMeters(Number(event.target.value))} />
        <p className={styles.note}>Usia 18 sampai 25 tahun, memakai tabel latihan di aplikasi kami. Bukan nilai resmi panitia seleksi.</p>
      </div>
      <svg className={styles.ovalScore} viewBox="0 0 640 440" role="img" aria-label={`Nilai ${score} dari 100`}>
        {Array.from({ length: LAPS }, (_, i) => {
          const r = 92 + i * 13;
          const d = `M320 ${220 + r}H425a${r} ${r} 0 0 0 0 ${-2 * r}H215a${r} ${r} 0 0 0 0 ${2 * r}H320`;
          const filled = Math.min(1, Math.max(0, laps - i));
          return (
            <g key={r} fill="none" strokeWidth="8">
              <path d={d} stroke="#ffffff2e" />
              {filled > 0 ? <path d={d} stroke="#ffc247" strokeLinecap="round" pathLength="100" strokeDasharray={`${filled * 100} 101`} /> : null}
            </g>
          );
        })}
        <text x="320" y="246" textAnchor="middle" fontWeight="800" fontSize="112" letterSpacing="-6" fill="#fff">
          {score}
        </text>
        <text x="320" y="284" textAnchor="middle" fontWeight="600" fontSize="23" fill="#fff">
          {`dari 100, ${laps.toLocaleString("id-ID", { maximumFractionDigits: 1 })} putaran`}
        </text>
      </svg>
    </div>
  );
}
