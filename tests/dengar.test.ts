// Latihan menyimak: data naskah dan soal utuh, jawaban tersimpan aman, dan pemilihan suara perangkat.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { bacaJawabanDengar, dengarKey, hasilDengar, paketDengar, simpanJawabanDengar } from "../src/lib/core/dengar";
import { DENGAR } from "../src/lib/core/dengar-data";
import { aturKonten, cariModul, jumlahSoal, pilihProgram } from "../src/lib/core/ruang-belajar";
import { jenisSuara, pasangan, pecahKalimat, saringSuara } from "../src/lib/suara-inggris";
import { actor, ctx, emptyTables, link } from "./helpers";

const M = "unhan-08-tkbi-menyimak";
const siswa = (id = "SIS_1") => actor("SISWA", { links: [link("SISWA", { siswa_id: id })] });

describe("latihan menyimak", () => {
  it("setiap soal punya satu naskah, kunci yang sah, dan pembicara yang dikenal", () => {
    for (const [id, p] of Object.entries(DENGAR)) {
      const modul = cariModul(id)!;
      assert.equal(p.soal.length, jumlahSoal(modul));
      assert.deepEqual(p.naskah.flatMap((n) => n.soal), p.soal.map((_, i) => i + 1));
      assert.equal(new Set(p.naskah.map((n) => n.nomor)).size, p.naskah.length);
      for (const q of p.soal) {
        assert.equal(new Set(q.pilihan).size, 5, q.tanya);
        assert.ok(q.kunci >= 0 && q.kunci < 5 && q.bagian >= 1 && q.bagian <= modul.bagian.length && q.bahas, q.tanya);
      }
      for (const n of p.naskah) {
        for (const o of n.pembicara) assert.ok(o.suara === "perempuan" || o.suara === "laki-laki", n.nomor);
        for (const k of n.kalimat) {
          assert.ok(n.pembicara.some((o) => o.nama === k.pembicara), n.nomor);
          assert.equal(pecahKalimat(k.teks).join(" "), k.teks, "tidak ada kata yang hilang saat dipecah");
        }
      }
    }
    assert.equal(paketDengar("unhan-01-panduan"), null);
    assert.equal(paketDengar("constructor"), null);
  });

  it("jawaban hanya disimpan siswa yang boleh membuka modulnya, dan bisa dikerjakan ulang", async () => {
    const t = await emptyTables();
    const a = siswa();
    const paket = paketDengar(M)!;
    const kirim = (nomor: string, jawaban: number[], oleh = a, modul = M) => simpanJawabanDengar(t, { modul, nomor, jawaban }, ctx(), oleh);
    assert.throws(() => kirim("1", [0]), /belum dibuka/);
    aturKonten(t, { sasaran: M, status: "buka" }, ctx(), actor("OWNER"));
    assert.throws(() => kirim("1", [0]), /belum dibuka/, "belum punya program");
    pilihProgram(t, "unhan-s1", ctx(), a);
    kirim("1", [paket.soal[0]!.kunci]);
    kirim("9", [paket.soal[8]!.kunci, (paket.soal[9]!.kunci + 1) % 5]);
    assert.deepEqual(hasilDengar(paket, bacaJawabanDengar(t, "SIS_1", M)), { benar: 2, dikerjakan: 3, total: 25 });
    kirim("9", [paket.soal[8]!.kunci, paket.soal[9]!.kunci]);
    assert.deepEqual(hasilDengar(paket, bacaJawabanDengar(t, "SIS_1", M)), { benar: 3, dikerjakan: 3, total: 25 });
    assert.deepEqual(bacaJawabanDengar(t, "SIS_2", M), {});
    for (const [nomor, jawaban] of [["1", []], ["1", [5]], ["1", [-1]], ["1", [Number.NaN]], ["9", [0]], ["C1", []], ["99", [0]], ["__proto__", [0]]] as [string, number[]][]) assert.throws(() => kirim(nomor, jawaban), /Jawab semua/, nomor);
    assert.throws(() => kirim("1", [0], actor("OWNER")), /belum dibuka/);
    assert.throws(() => kirim("1", [0], a, "unhan-01-panduan"));
    assert.equal(t.Pengaturan!.filter((r) => r.key === dengarKey("SIS_1")).length, 1);
    t.Pengaturan!.find((r) => r.key === dengarKey("SIS_1"))!.value = '{"unhan-08-tkbi-menyimak":{"1":"rusak","2":[9]}}';
    assert.deepEqual(bacaJawabanDengar(t, "SIS_1", M), {});
  });

  it("suara Inggris disaring, dipasangkan, dan tetap jalan bila hanya ada satu", () => {
    const v = (name: string, lang = "en-US", localService = true) => ({ name, lang, localService });
    const zira = v("Microsoft Zira"), david = v("Microsoft David"), daring = v("Google US English", "en-US", false);
    const ada = saringSuara([v("Google Bahasa Indonesia", "id-ID"), daring, v("Bubbles"), david, zira, v("English Australia", "en_AU")]);
    assert.deepEqual(ada.map((x) => x.name), ["Microsoft David", "Microsoft Zira", "English Australia", "Google US English"]);
    assert.deepEqual(pasangan(ada), { perempuan: zira, "laki-laki": david });
    const satu = v("English United States", "en_US");
    assert.deepEqual(pasangan([satu]), { perempuan: satu, "laki-laki": satu });
    assert.deepEqual(pasangan([david]), { perempuan: david, "laki-laki": david });
    assert.deepEqual(pasangan([]), { perempuan: null, "laki-laki": null });
    assert.equal(jenisSuara("Google UK English Female"), "perempuan");
    assert.equal(jenisSuara("Google UK English Male"), "laki-laki");
  });

  it("naskah dan kunci tidak diimpor komponen browser", () => {
    for (const f of readdirSync("src/components").filter((x) => x.endsWith(".tsx"))) {
      const isi = readFileSync(`src/components/${f}`, "utf8");
      if (isi.startsWith('"use client"')) assert.doesNotMatch(isi, /core\/dengar(?:-data)?"/, f);
    }
  });
});
