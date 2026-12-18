"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links }: { links: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-1 text-sm">
      {links.map((l) => {
        const active = l.exact
          ? path === l.href || path.startsWith(`${l.href}/match/`)
          : path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "rounded-lg bg-grass px-3 py-2 font-semibold text-ink"
                : "rounded-lg px-3 py-2 text-[#e3f0e6] hover:bg-white/10 hover:text-white"
            }
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
