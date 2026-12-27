"use client";

import { useEffect } from "react";
import { siapkanMesin } from "@/lib/pemuat-modul";

/** Mengambil mesin pembaca lebih awal di halaman rincian, supaya modul lebih cepat terbuka saat tombolnya ditekan. */
export function SiapkanPembaca() {
  useEffect(() => {
    const jam = setTimeout(() => void siapkanMesin().then((p) => fetch(p.GlobalWorkerOptions.workerSrc)).catch(() => undefined), 1200);
    return () => clearTimeout(jam);
  }, []);
  return null;
}
