import Link from "next/link";
import { keluar } from "@/app/actions/auth";
import { kembaliDariUjiSiswa } from "@/app/actions/uji-siswa";
import { dataMode } from "@/lib/config";
import { canManageStudents, menuFor } from "@/lib/core/permissions";
import { ROLE_LABEL, type Actor } from "@/lib/core/types";
import { formatToday, initials } from "@/lib/format";
import { AppInstallButton } from "./app-install";
import { Icon } from "./icon";
import { BottomNav, SideNav } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { UjiSiswaBanner } from "./uji-siswa-banner";
import "./ruang-belajar.css";

export function Wordmark() {
  return (
    <span className="wordmark">
      <img src="/brand/garda-logo-192-v1.webp" alt="" width={42} height={42} />
      <span className="wordmark-text">
        <b>
          Ruang <i>Garda</i>
        </b>
        <small>GARDA ABDI NEGARA</small>
      </span>
    </span>
  );
}

/**
 * Kerangka halaman setelah masuk.
 * Desktop: menu samping + bar atas berisi pencarian. Tablet: menu ikon. Ponsel: bar atas ringkas + menu bawah.
 */
export function Shell({ actor, preview = false, testId, zona, program, children }: { actor: Actor; preview?: boolean; testId?: string; zona: string; program?: { nama: string; sampul: string }; children: React.ReactNode }) {
  const items = menuFor(actor);
  const name = actor.user.nama;
  const short = initials(name);
  return (
    <div className="app-shell">
      {testId ? <UjiSiswaBanner id={testId} /> : preview ? (
        <div className="mode-banner mode-banner-preview">
          Mode pratinjau: data contoh, perubahan tidak masuk ke spreadsheet. <Link href="/pengaturan/pratinjau">Kembali ke data asli</Link>
        </div>
      ) : dataMode() === "lokal" ? (
        <div className="mode-banner">Mode lokal: data contoh di komputer ini, belum Google Sheets.</div>
      ) : null}
      <aside className="sidebar" aria-label="Navigasi">
        <Link href="/beranda" className="sidebar-brand" aria-label="Ruang Garda, ke beranda">
          <img src="/brand/garda-logo-192-v1.webp" alt="" width={40} height={40} />
          <span>
            <b>Ruang Garda</b>
            <small>Garda Abdi Negara</small>
          </span>
        </Link>
        {program ? (
          <Link href="/program-saya" className="rb-samping" title={`Program: ${program.nama}`}>
            <img src={program.sampul} alt="" width={36} height={44} />
            <span>
              <small>Program kamu</small>
              <b>{program.nama}</b>
            </span>
          </Link>
        ) : null}
        {items[0]?.grup ? null : <span className="sidebar-label">MENU</span>}
        <SideNav items={items} />
        <div className="sidebar-foot">
          <Link href="/akun-saya" className="sidebar-user" title={`Akun saya: ${name}`}>
            <span className="avatar">{short}</span>
            <span>
              <b>{name}</b>
              <small>{ROLE_LABEL[actor.user.peran]}</small>
            </span>
          </Link>
          <form action={testId ? kembaliDariUjiSiswa.bind(null, testId) : keluar}>
            <button type="submit" className="icon-button" aria-label="Keluar" title="Keluar">
              <Icon name="logout" />
            </button>
          </form>
        </div>
      </aside>
      <div className="app-main">
        <header className="appbar">
          <Link href="/beranda" className="appbar-brand" aria-label="Ruang Garda, ke beranda">
            <img src="/brand/garda-logo-192-v1.webp" alt="" width={34} height={34} />
            Ruang Garda
          </Link>
          {canManageStudents(actor) ? (
            <form action="/siswa" className="appbar-search" role="search">
              <Icon name="search" />
              <input type="search" name="q" placeholder="Cari siswa: nama, kode GAN, atau nomor WA" aria-label="Cari siswa" />
            </form>
          ) : null}
          <div className="appbar-tools">
            <span className="appbar-date">{formatToday(zona)}</span>
            <ThemeToggle />
            <AppInstallButton />
            <Link href="/akun-saya" className="appbar-avatar" aria-label={`Akun saya: ${name}`}>
              {short}
            </Link>
          </div>
        </header>
        <main className="main" id="konten">
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
