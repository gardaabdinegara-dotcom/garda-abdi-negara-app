// Ruang belajar: pembagian program, status modul, hak baca, program siswa, dan bagian yang selesai.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { acak } from "../src/lib/core/acak";
import { MODUL } from "../src/lib/core/modul-data";
import {
  aturKonten, aturProgramSiswa, bacaKonten, bacaProgramSiswa, bacaProgresMateri, canBacaModul, cariModul, jumlahSoal, KONTEN_KEY, materiKey, modulLanjut, modulProgram, persenModul, pilihProgram, PROGRAM, PROGRAM_KEYS, programKey, tandaiBagian, WAJAH_MAPEL,
} from "../src/lib/core/ruang-belajar";
import { actor, ctx, emptyTables, link } from "./helpers";

const owner = actor("OWNER");
const siswa = (id = "SIS_1") => actor("SISWA", { links: [link("SISWA", { siswa_id: id })] });
const BIL = "matematika-01-bilangan";

describe("ruang belajar", () => {
  it("70 modul unik, sampulnya ada, dan setiap program punya modul di semua mapelnya", () => {
    assert.equal(MODUL.length, 70);
    assert.equal(new Set(MODUL.map((m) => m.id)).size, 70);
    for (const m of MODUL) assert.ok(existsSync(`public/brand/modul/${m.id}.webp`), m.id);
    for (const id of [...Object.values(WAJAH_MAPEL), ...PROGRAM_KEYS.flatMap((p) => PROGRAM[p].sampul)]) assert.ok(cariModul(id), id);
    for (const p of PROGRAM_KEYS) for (const mapel of PROGRAM[p].mapel) assert.ok(modulProgram(p, mapel).length, `${p} ${mapel}`);
    const punya = (p: (typeof PROGRAM_KEYS)[number], id: string) => modulProgram(p).some((m) => m.id === id);
    assert.ok(punya("akpol", "umum-06-kepolisian") && !punya("akpol", "umum-07-pertahanan"));
    assert.ok(punya("akmil", "umum-07-pertahanan") && !punya("akmil", "umum-06-kepolisian"));
    assert.ok(punya("unhan-s1", "umum-07-pertahanan") && !punya("unhan-s1", "umum-06-kepolisian"));
    assert.equal(modulProgram("unhan-s1").length, 69, "semua modul kecuali Undang-Undang Kepolisian");
    for (const p of PROGRAM_KEYS) assert.equal(punya(p, "unhan-01-panduan"), p === "unhan-s1", p);
    for (const m of MODUL) assert.ok(jumlahSoal(m) >= 12, m.id);
    assert.ok(punya("akmil", "fisika-01-kinematika") && !punya("akpol", "fisika-01-kinematika"));
  });

  it("PDF ke-70 modul tersedia", () => {
    for (const m of MODUL) assert.ok(existsSync(`materi-pdf/${m.id}.pdf`), m.id);
  });

  it("setiap bagian punya halaman awal yang berurutan, dan isi modul teracak bisa dikembalikan", () => {
    for (const m of MODUL) {
      assert.equal(m.halaman.length, m.bagian.length, m.id);
      assert.ok(m.halaman.every((h, i) => h >= 1 && (i === 0 || h >= m.halaman[i - 1]!)), m.id);
    }
    const isi = Uint8Array.from({ length: 500 }, (_, i) => i % 256);
    assert.notDeepEqual(acak(isi), isi);
    assert.deepEqual(acak(acak(isi)), isi);
    // Potongan di tengah berkas dibuka dengan letaknya, dan hasilnya sama dengan berkas utuh.
    assert.deepEqual(acak(acak(isi).subarray(200, 330), 200), isi.subarray(200, 330));
  });

  it("bawaan semua modul segera hadir; owner membuka satu modul atau satu mapel", async () => {
    const t = await emptyTables();
    assert.ok(Object.values(bacaKonten(t)).every((s) => s === "segera"));
    aturKonten(t, { sasaran: BIL, status: "buka" }, ctx(), owner);
    assert.equal(bacaKonten(t)[BIL], "buka");
    aturKonten(t, { sasaran: "mapel:fisika", status: "sembunyi" }, ctx(), owner);
    assert.equal(Object.values(bacaKonten(t)).filter((s) => s === "sembunyi").length, 8);
    assert.equal(t.Pengaturan!.filter((r) => r.key === KONTEN_KEY).length, 1);
    assert.throws(() => aturKonten(t, { sasaran: BIL, status: "gratis" }, ctx(), owner));
    assert.throws(() => aturKonten(t, { sasaran: "../rahasia", status: "buka" }, ctx(), owner));
    assert.throws(() => aturKonten(t, { sasaran: "mapel:constructor", status: "buka" }, ctx(), owner));
    for (const a of [siswa(), actor("PENGAJAR"), actor("WALI")]) assert.throws(() => aturKonten(t, { sasaran: BIL, status: "buka" }, ctx(), a), /owner/);
    t.Pengaturan!.find((r) => r.key === KONTEN_KEY)!.value = "rusak";
    assert.equal(bacaKonten(t)[BIL], "segera");
  });

  it("siswa hanya membaca modul yang dibuka dan termasuk programnya", async () => {
    const t = await emptyTables();
    const a = siswa();
    aturKonten(t, { sasaran: BIL, status: "buka" }, ctx(), owner);
    aturKonten(t, { sasaran: "fisika-01-kinematika", status: "buka" }, ctx(), owner);
    assert.equal(canBacaModul(t, a, BIL), false, "belum punya program");
    pilihProgram(t, "akpol", ctx(), a);
    assert.equal(canBacaModul(t, a, BIL), true);
    assert.equal(canBacaModul(t, a, "fisika-01-kinematika"), false, "bukan mapel Akpol");
    assert.equal(canBacaModul(t, a, "matematika-02-perbandingan"), false, "belum dibuka");
    assert.equal(canBacaModul(t, a, "tidak-ada"), false);
    assert.equal(canBacaModul(t, owner, "matematika-02-perbandingan"), true);
    for (const role of ["WALI", "PENGAJAR"] as const) assert.equal(canBacaModul(t, actor(role, { links: [link("WALI", { siswa_id: "SIS_1" })] }), BIL), false);
  });

  it("siswa memilih sekali; setelah itu hanya owner yang mengganti atau menambah", async () => {
    const t = await emptyTables();
    t.Siswa!.push({ siswa_id: "SIS_1", nama: "Raka", aktif: true, dihapus_pada: "" });
    const a = siswa();
    pilihProgram(t, "bintara-polri", ctx(), a);
    assert.throws(() => pilihProgram(t, "akpol", ctx(), a), /pelatih/);
    assert.throws(() => pilihProgram(t, "x", ctx(), a));
    aturProgramSiswa(t, { siswa_id: "SIS_1", program: ["akpol", "bintara-polri"] }, ctx(), owner);
    assert.deepEqual(bacaProgramSiswa(t, "SIS_1"), ["bintara-polri", "akpol"], "yang aktif tetap di depan");
    pilihProgram(t, "akpol", ctx(), a);
    assert.deepEqual(bacaProgramSiswa(t, "SIS_1"), ["akpol", "bintara-polri"]);
    assert.deepEqual(bacaProgramSiswa(t, "SIS_2"), []);
    assert.throws(() => aturProgramSiswa(t, { siswa_id: "SIS_9", program: ["akpol"] }, ctx(), owner), /tidak ditemukan/);
    assert.throws(() => aturProgramSiswa(t, { siswa_id: "SIS_1", program: ["akpol"] }, ctx(), a), /owner/);
    assert.equal(t.Pengaturan!.filter((r) => r.key === programKey("SIS_1")).length, 1);
  });

  it("menandai bagian: hanya milik sendiri, bisa dibatalkan, dan menentukan modul lanjutan", async () => {
    const t = await emptyTables();
    const a = siswa();
    aturKonten(t, { sasaran: "mapel:matematika", status: "buka" }, ctx(), owner);
    assert.throws(() => tandaiBagian(t, { modul: BIL, bagian: 1, selesai: true }, ctx(), a), /belum dibuka/);
    pilihProgram(t, "akmil", ctx(), a);
    const lanjut = () => modulLanjut("akmil", bacaKonten(t), bacaProgresMateri(t, "SIS_1"))?.id;
    assert.equal(lanjut(), BIL);
    tandaiBagian(t, { modul: "matematika-03-aljabar", bagian: 2, selesai: true }, ctx(), a);
    assert.equal(lanjut(), "matematika-03-aljabar");
    assert.deepEqual(bacaProgresMateri(t, "SIS_2").modul, {});
    const m = cariModul("matematika-03-aljabar")!;
    for (let n = 1; n <= m.bagian.length; n++) tandaiBagian(t, { modul: m.id, bagian: n, selesai: true }, ctx(), a);
    assert.equal(persenModul(m, bacaProgresMateri(t, "SIS_1")), 100);
    assert.equal(lanjut(), BIL, "modul selesai tidak ditawarkan lagi");
    tandaiBagian(t, { modul: m.id, bagian: 1, selesai: false }, ctx(), a);
    assert.equal(bacaProgresMateri(t, "SIS_1").modul[m.id]!.includes(1), false);
    for (const bagian of [0, 99, 1.5, Number.NaN]) assert.throws(() => tandaiBagian(t, { modul: m.id, bagian, selesai: true }, ctx(), a));
    assert.throws(() => tandaiBagian(t, { modul: m.id, bagian: 1, selesai: true }, ctx(), owner));
    assert.equal(t.Pengaturan!.filter((r) => r.key === materiKey("SIS_1")).length, 1);
  });
});
