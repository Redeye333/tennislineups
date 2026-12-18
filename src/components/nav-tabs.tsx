"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavTabs({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Manage" className="flex flex-wrap gap-1 rounded-xl bg-white p-1 text-sm shadow-[0_1px_2px_rgba(15,31,23,.08)]">
      {links.map((l) => {
        const active = path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={active ? "rounded-lg bg-brand px-3 py-2 font-semibold text-white" : "rounded-lg px-3 py-2 text-body hover:bg-mist"}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
