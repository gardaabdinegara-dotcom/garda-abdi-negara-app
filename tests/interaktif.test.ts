// Materi interaktif: daftar cocok dengan modulnya, berkasnya lengkap, dan halamannya taat CSP.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { cariInteraktif, interaktifModul } from "../src/lib/core/interaktif";
import { INTERAKTIF } from "../src/lib/core/interaktif-data";
import { MODUL } from "../src/lib/core/modul-data";
import { cariModul } from "../src/lib/core/ruang-belajar";

describe("materi interaktif", () => {
  it("setiap modul selain Seleksi UNHAN punya pelajaran, dan setiap pelajaran menunjuk bagian modul yang ada", () => {
    for (const m of MODUL) assert.equal(interaktifModul(m.id).length, m.mapel === "unhan" ? 0 : 1, m.id);
    assert.equal(new Set(INTERAKTIF.map((p) => p.id)).size, INTERAKTIF.length);
    for (const p of INTERAKTIF) {
      assert.match(p.id, /^[a-z0-9-]+$/);
      assert.ok(p.bagian >= 1 && p.bagian <= cariModul(p.modul)!.bagian.length, p.id);
      assert.ok(p.soal >= 3 && p.langkah > p.soal, p.id);
      assert.ok(existsSync(`public/brand/interaktif/${p.id}.webp`), p.id);
    }
  });

  it("berkas HTML lengkap, taat CSP, dan tidak memanggil alamat luar", () => {
    assert.deepEqual(readdirSync("materi-interaktif").sort(), INTERAKTIF.map((p) => `${p.id}.html`).sort());
    for (const p of INTERAKTIF) {
      const isi = readFileSync(`materi-interaktif/${p.id}.html`, "utf8");
      for (const [tag] of isi.matchAll(/<(?:script|style)\b[^>]*>/g)) assert.ok(tag.includes('nonce="__NONCE__"'), `${p.id}: ${tag}`);
      assert.doesNotMatch(isi, /<[^>]*\s(?:style|on[a-z]+)="/, p.id);
      assert.doesNotMatch(isi, /https?:\/\/(?!www\.w3\.org)/, p.id);
      assert.ok(isi.includes('href="/interaktif"'), p.id);
    }
  });

  it("nama dari luar tidak dikenal", () => {
    for (const id of ["../.env", "", "constructor", "gaya-gesek.html"]) assert.equal(cariInteraktif(id), null);
  });
});
