"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export default function MobileNavigation({ label, children }: { label: string; children: ReactNode }) {
  const pathname = usePathname();

  return (
    <details key={pathname} className="lg:hidden" onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a")) {
        event.currentTarget.open = false;
      }
    }}>
      <summary className="min-h-11 cursor-pointer rounded-lg border border-current px-3 py-2.5 text-sm font-semibold">
        {label}
      </summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}
