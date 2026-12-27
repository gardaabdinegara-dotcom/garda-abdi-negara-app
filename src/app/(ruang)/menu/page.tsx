import type { Metadata } from "next";
import Link from "next/link";
import { keluar } from "@/app/actions/auth";
import { Icon } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { PageHead } from "@/components/ui";
import { menuFor } from "@/lib/core/permissions";
import { PROGRAM, sampulModul } from "@/lib/core/ruang-belajar";
import { loadRuangBelajar } from "@/lib/server/ruang-belajar";
import { requireActor } from "@/lib/server/session";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage() {
  const actor = await requireActor();
  const items = menuFor(actor);
  const program = actor.user.peran === "SISWA" ? (await loadRuangBelajar(actor)).program[0] : undefined;
  if (!items.some((item) => item.href === "/akun-saya")) items.push({ key: "akun-saya", label: "Akun & PIN", href: "/akun-saya", icon: "user" });
  if (!items.some((item) => item.href === "/panduan")) items.push({ key: "panduan", label: "Panduan", href: "/panduan", icon: "file" });

  return (
    <div className="page">
      <PageHead title="Menu" description="Semua bagian yang bisa Anda buka." />
      {program ? (
        <Link href="/program-saya" className="rb-samping is-menu">
          <img src={sampulModul(PROGRAM[program].sampul[1])} alt="" width={36} height={44} />
          <span>
            <small>Program kamu</small>
            <b>{PROGRAM[program].nama}</b>
          </span>
          <Icon name="arrow" />
        </Link>
      ) : null}
      <nav className="menu-list" aria-label="Semua menu">
        {items.map((item) => (
          <Link key={item.key} href={item.href}>
            <span className="icon-box">
              <Icon name={item.icon} />
            </span>
            {item.label}
            {item.segera ? <em className="rb-tanda">Segera</em> : null}
          </Link>
        ))}
      </nav>
      <div className="row spread">
        <ThemeToggle withLabel />
        <form action={keluar}>
          <button type="submit" className="btn btn-secondary">
            <Icon name="logout" />
            Keluar
          </button>
        </form>
      </div>
    </div>
  );
}
