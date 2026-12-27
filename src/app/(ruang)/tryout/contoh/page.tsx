import type { Metadata } from "next";
import Link from "next/link";
import { ContohUjian } from "@/components/contoh-ujian";
import { PageHead } from "@/components/ui";
import { requireActor } from "@/lib/server/session";
import "@/components/ruang-belajar.css";

export const metadata: Metadata = { title: "Contoh layar ujian" };

export default async function ContohUjianPage() {
  const siswa = (await requireActor({ roles: ["SISWA", "OWNER", "ADMIN"] })).user.peran === "SISWA";
  return (
    <div className="page rb-page">
      <p className="crumbs">
        <Link href={siswa ? "/tryout" : "/program"}>← {siswa ? "Tryout" : "Program & konten"}</Link>
      </p>
      <PageHead title="Contoh layar ujian" description="Lima soal untuk membiasakan diri dengan layarnya. Hasilnya tidak disimpan." />
      <ContohUjian />
    </div>
  );
}
