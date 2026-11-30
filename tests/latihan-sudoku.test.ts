// Sudoku dan Pauli bangun datar: pembuat soal, pemeriksa, penilaian di server, kiriman dari HP, dan deret bentuk.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hitungHasil, jawabanPenjumlahan, PRESET } from "../src/lib/core/latihan";
import { latihanInput } from "../src/lib/core/latihan-input";
import { LATIHAN_TABLES, parseSeri, saveLatihan, toLatihan } from "../src/lib/core/latihan-simpan";
import {
  acakBerbenih,
  bacaTertunda,
  buatKiriman,
  isiForm,
  jawabSesi,
  kunciDeret,
  majuWaktu,
  seriDariKiriman,
  sesiBaru,
} from "../src/lib/core/latihan-soal";
import { buatSoal, cariJawaban, labelSudoku, nilaiSudoku, papanDariTeks, sekelompok, teksPapan, TINGKAT_SUDOKU } from "../src/lib/core/sudoku";
import type { Tables } from "../src/lib/data/types";
import { actor, ctx, emptyTables, link } from "./helpers";

// Soal contoh terkenal dengan satu jawaban.
const SOAL = "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const JAWABAN = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";

describe("pemecah dan pembuat Sudoku", () => {
  it("memecahkan soal yang jawabannya tunggal", () => {
    const r = cariJawaban(papanDariTeks(SOAL), 2);
    assert.equal(r.jumlah, 1);
    assert.equal(teksPapan(r.jawaban!), JAWABAN);
  });

  it("mengenali papan dengan banyak jawaban dan papan yang melanggar aturan", () => {
    assert.equal(cariJawaban(new Array(81).fill(0), 2).jumlah, 2);
    const ganda = papanDariTeks(SOAL);
    ganda[2] = 5; // dua angka 5 di baris pertama
    assert.equal(cariJawaban(ganda, 2).jumlah, 0);
  });

  it("soal buatan punya tepat sejumlah angka tersedia, satu jawaban, dan cocok dengan jawabannya", () => {
    for (const durasi of ["singkat", "standar", "asli"] as const) {
      const { soal, jawaban } = buatSoal(acakBerbenih(7), TINGKAT_SUDOKU[durasi].berikan);
      assert.equal(soal.filter(Boolean).length, TINGKAT_SUDOKU[durasi].berikan, durasi);
      const r = cariJawaban(soal, 2);
      assert.equal(r.jumlah, 1, durasi);
      assert.deepEqual(r.jawaban, jawaban);
      soal.forEach((v, i) => v && assert.equal(v, jawaban[i]));
      assert.ok(81 - TINGKAT_SUDOKU[durasi].berikan >= TINGKAT_SUDOKU[durasi].minKosong, "soal buatan lolos batas server");
    }
  });

  it("benih yang sama memberi soal yang sama", () => {
    assert.deepEqual(buatSoal(acakBerbenih(3), 32), buatSoal(acakBerbenih(3), 32));
  });

  it("label huruf A sampai I dan sel sekelompok", () => {
    assert.equal(labelSudoku(1, true), "A");
    assert.equal(labelSudoku(9, true), "I");
    assert.equal(labelSudoku(9, false), "9");
    assert.equal(labelSudoku(0, true), "");
    assert.equal(sekelompok(0, 8), true); // baris sama
    assert.equal(sekelompok(0, 72), true); // kolom sama
    assert.equal(sekelompok(0, 20), true); // kotak 3×3 sama
    assert.equal(sekelompok(0, 40), false);
  });
});

describe("nilai Sudoku", () => {
  /** Isian: semua kotak kosong diisi jawaban, lalu sebagian dikosongkan dan sebagian dibuat salah. */
  function isian(kosongkan: number[], salahkan: number[]) {
    const x = [...JAWABAN].map(Number);
    for (const i of kosongkan) x[i] = 0;
    for (const i of salahkan) x[i] = (x[i]! % 9) + 1;
    return x.join("");
  }
  const kosongSoal = [...SOAL].map((c, i) => (c === "0" ? i : -1)).filter((i) => i >= 0);

  it("menghitung kotak kosong, terisi, dan benar", () => {
    const n = nilaiSudoku(SOAL, isian(kosongSoal.slice(0, 5), kosongSoal.slice(5, 7)));
    assert.equal(n.kosong, 51);
    assert.equal(n.jawab, 46);
    assert.equal(n.benar, 44);
  });

  it("menolak angka bawaan yang diubah, soal tanpa jawaban tunggal, dan teks rusak", () => {
    const ubah = [...JAWABAN];
    ubah[0] = "1";
    assert.throws(() => nilaiSudoku(SOAL, ubah.join("")), /tidak wajar/);
    assert.throws(() => nilaiSudoku("0".repeat(81), "0".repeat(81)), /tidak sah/);
    assert.throws(() => nilaiSudoku("123", JAWABAN), /tidak terbaca/);
  });

  it("skor = kotak benar dibagi semua kotak kosong; tanpa kategori", () => {
    const h = hitungHasil("sudoku", [{ benar: 40, jawab: 45, kosong: 50 }, { benar: 20, jawab: 22, kosong: 50 }], 1200);
    assert.equal(h.skor, 60);
    assert.equal(h.kosong, 100);
    assert.equal(h.benar, 60);
    assert.equal(h.salah, 7);
    assert.equal(h.kategori, null);
    assert.deepEqual(h.kurva, [40, 20]);
    assert.equal(hitungHasil("sudoku", [{ benar: 0, jawab: 0, kosong: 50 }], 600).skor, 0);
  });
});

describe("menyimpan Sudoku", () => {
  async function setup() {
    const t = await emptyTables();
    t.Siswa!.push({ siswa_id: "S1", kode_siswa: "GAN-0001", nama: "SISWA SATU", jenis_kelamin: "L", aktif: true, tanggal_daftar: "2026-10-01" });
    const loaded: Tables = Object.fromEntries(LATIHAN_TABLES.map((name) => [name, t[name]!]));
    return loaded;
  }
  const siswa = actor("SISWA", { links: [link("SISWA", { siswa_id: "S1" })] });
  const { soal, jawaban } = buatSoal(acakBerbenih(11), TINGKAT_SUDOKU.singkat.berikan);
  const isianSoal = soal.map((v, i) => (v ? v : i % 7 === 0 ? 0 : i % 11 === 0 ? (jawaban[i]! % 9) + 1 : jawaban[i]!));
  const sudoku = { huruf: true, soal: [{ soal: teksPapan(soal), isian: teksPapan(isianSoal) }] };
  // Seri dari HP sengaja dilebihkan: server tidak memakainya.
  const input = { jenis: "sudoku", durasi: "singkat", mulai: "2026-11-13T02:55:00.000Z", detik: 420, seri: [{ benar: 99, jawab: 99 }], sudoku };

  it("nilai dihitung ulang dari soal dan isian, lalu soal dan isian ikut disimpan", async () => {
    const t = await setup();
    saveLatihan(t, input, ctx(), siswa);
    const row = t.Latihan_Psikotes![0]!;
    const n = nilaiSudoku(sudoku.soal[0]!.soal, sudoku.soal[0]!.isian);
    assert.ok(n.benar < n.jawab && n.jawab < n.kosong, "ada yang salah dan ada yang kosong");
    assert.equal(Number(row.benar), n.benar);
    assert.equal(Number(row.dijawab), n.jawab);
    assert.equal(Number(row.skor), Math.round((n.benar / n.kosong) * 100));
    const back = toLatihan(row);
    assert.equal(back.jenis, "sudoku");
    assert.equal(back.skor, Number(row.skor));
    assert.deepEqual(back.sudoku, sudoku);
    assert.deepEqual(parseSeri(row.seri_json), [{ benar: n.benar, jawab: n.jawab, kosong: n.kosong }]);
  });

  it("menolak Sudoku tanpa data, dengan soal terlalu mudah, atau tanpa isian", async () => {
    const t = await setup();
    assert.throws(() => saveLatihan(t, { ...input, sudoku: undefined }, ctx(), siswa), /tidak terbaca/);
    const mudah = [...jawaban];
    mudah[0] = 0;
    mudah[1] = 0;
    assert.throws(() => saveLatihan(t, { ...input, sudoku: { huruf: false, soal: [{ soal: teksPapan(mudah), isian: teksPapan(jawaban) }] } }, ctx(), siswa), /tidak wajar/);
    assert.throws(() => saveLatihan(t, { ...input, sudoku: { huruf: false, soal: [{ soal: teksPapan(soal), isian: teksPapan(soal) }] } }, ctx(), siswa), /Belum ada jawaban/);
    assert.equal(t.Latihan_Psikotes?.length ?? 0, 0);
  });

  it("isian form dari HP terbaca validasi, termasuk data Sudoku", () => {
    const k = buatKiriman({
      operationId: "11111111-2222-4333-8444-555555555555",
      jenis: "sudoku",
      durasi: "singkat",
      mulai: input.mulai,
      pemilik: "S1",
      dibuat: "2026-11-13T03:05:00.000Z",
      ringkas: { seri: [{ benar: 10, jawab: 12, kosong: 41 }], detik: 420 },
      sudoku,
    });
    const form = Object.fromEntries(isiForm(k));
    const parsed = latihanInput.parse(form);
    assert.deepEqual(parsed.sudoku, sudoku);
    // Tersimpan di HP lalu dibaca lagi; data Sudoku rusak ditolak.
    assert.equal(bacaTertunda(JSON.stringify([k])).length, 1);
    assert.equal(bacaTertunda(JSON.stringify([{ ...k, sudoku: { huruf: true, soal: [{ soal: "1", isian: "2" }] } }])).length, 0);
    assert.deepEqual(seriDariKiriman(k), [{ benar: 10, jawab: 12, kosong: 81 - TINGKAT_SUDOKU.singkat.berikan }]);
    assert.throws(() => latihanInput.parse({ ...form, sudoku: "{\"huruf\":1}" }), /tidak terbaca/);
  });
});

describe("Pauli bangun datar", () => {
  it("memakai durasi Pauli dan nilai bentuk 1 sampai 10", () => {
    assert.deepEqual(PRESET.bangun, PRESET.pauli);
    const s = sesiBaru("bangun", "singkat", acakBerbenih(5));
    assert.equal(s.deret?.sampai, 10);
    let x = s;
    const acak = acakBerbenih(9);
    for (let i = 0; i < 300; i++) x = jawabSesi(x, kunciDeret(x.deret!), acak);
    assert.ok(x.deret!.angka.every((v) => v >= 1 && v <= 10));
    assert.ok(x.deret!.angka.includes(10), "bentuk bernilai 10 muncul");
    assert.equal(x.seri[0]!.benar, 300);
    assert.equal(jawabanPenjumlahan(10, 7), 7);
  });

  it("satu deret panjang dengan garis tiap interval, seperti Pauli", () => {
    const acak = acakBerbenih(2);
    let s = sesiBaru("bangun", "singkat", acak);
    for (let i = 0; i < 4; i++) s = jawabSesi(s, kunciDeret(s.deret!), acak);
    const deret = s.deret;
    const r = majuWaktu(s, PRESET.bangun.singkat.detik * 1000 + 10, acak);
    assert.equal(r.pindah, true);
    assert.equal(r.sesi.deret, deret, "deret tidak diganti saat interval berganti");
    assert.deepEqual(r.sesi.garis, [4]);
  });

  it("tanpa kategori norma (belum ada tabel resmi)", () => {
    assert.equal(hitungHasil("bangun", [{ benar: 20, jawab: 22 }], 30).kategori, null);
  });
});
