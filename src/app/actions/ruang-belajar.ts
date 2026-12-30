"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { simpanJawabanDengar } from "@/lib/core/dengar";
import { aturKonten, aturProgramSiswa, pilihProgram, tandaiBagian } from "@/lib/core/ruang-belajar";
import { failure, mutate, success } from "@/lib/server/mutate";
import { requireActor } from "@/lib/server/session";

/** Owner/admin: tombol bernilai "sasaran=status", misalnya "matematika-01-bilangan=buka" atau "mapel:fisika=segera". */
export async function simpanKonten(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActor({ roles: ["OWNER", "ADMIN"] });
  try {
    const [sasaran = "", status = ""] = String(formData.get("atur") ?? "").split("=");
    const input = { sasaran, status };
    const result = await mutate(actor, { formData, action: "simpanKonten", fingerprint: input, tables: ["Pengaturan"], apply: (t, ctx) => aturKonten(t, input, ctx, actor) });
    refresh();
    return success(result.outcome.message);
  } catch (error) {
    return failure(error);
  }
}

export async function simpanProgramSiswa(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActor({ roles: ["OWNER", "ADMIN"] });
  try {
    const input = { siswa_id: String(formData.get("siswa_id") ?? ""), program: formData.getAll("program").map(String) };
    const result = await mutate(actor, { formData, action: "simpanProgramSiswa", fingerprint: input, tables: ["Pengaturan", "Siswa"], apply: (t, ctx) => aturProgramSiswa(t, input, ctx, actor) });
    refresh();
    return success(result.outcome.message);
  } catch (error) {
    return failure(error);
  }
}

export async function pilihProgramSaya(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActor({ roles: ["SISWA"] });
  try {
    const program = String(formData.get("program") ?? "");
    await mutate(actor, { formData, action: "pilihProgramSaya", fingerprint: { program }, tables: ["Pengaturan"], apply: (t, ctx) => pilihProgram(t, program, ctx, actor) });
  } catch (error) {
    return failure(error);
  }
  // Menu samping ikut dimuat ulang supaya penanda programnya langsung berganti.
  revalidatePath("/", "layout");
  redirect("/beranda");
}

/** Siswa menandai satu bagian modul. Tombol bernilai "nomor=1" (selesai) atau "nomor=0" (batal). */
export async function tandaiBagianModul(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActor({ roles: ["SISWA"] });
  try {
    const [nomor, selesai] = String(formData.get("bagian") ?? "").split("=");
    const input = { modul: String(formData.get("modul") ?? ""), bagian: Number(nomor), selesai: selesai === "1" };
    const result = await mutate(actor, { formData, action: "tandaiBagianModul", fingerprint: input, tables: ["Pengaturan"], apply: (t, ctx) => tandaiBagian(t, input, ctx, actor) });
    refresh();
    return success(result.outcome.message);
  } catch (error) {
    return failure(error);
  }
}

/** Siswa selesai mengecek satu naskah menyimak. Jawaban dikirim sebagai urutan pilihan, misalnya "3,0". */
export async function simpanDengar(formData: FormData): Promise<ActionState> {
  const actor = await requireActor({ roles: ["SISWA"] });
  try {
    const input = { modul: String(formData.get("modul") ?? ""), nomor: String(formData.get("nomor") ?? ""), jawaban: String(formData.get("jawaban") ?? "").split(",").map((x) => (x ? Number(x) : Number.NaN)) };
    const result = await mutate(actor, { formData, action: "simpanDengar", fingerprint: input, tables: ["Pengaturan"], apply: (t, ctx) => simpanJawabanDengar(t, input, ctx, actor) });
    return success(result.outcome.message);
  } catch (error) {
    return failure(error);
  }
}
