"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { waar } from "@/lib/menu";

/** Kruimelpad boven de titel: groep / pagina / (terug-link) zoals "Website / Vacatures". */
export default function Kruimel({ terug }: { terug?: { href: string; label: string } }) {
  const pad = usePathname();
  const plek = waar(pad);
  const delen: { label: string; href?: string }[] = [];
  if (plek) {
    if (plek.groep) delen.push({ label: plek.groep });
    if (plek.link.href !== pad || terug) delen.push({ label: plek.link.label, href: plek.link.href });
    else delen.push({ label: plek.link.label });
  }
  // Alleen een tussenstap die onder dit menu-item valt; "terug naar overzicht" hoort niet in het pad.
  if (terug && plek && terug.href !== plek.link.href && terug.href.startsWith(`${plek.link.href}/`)) delen.push({ label: terug.label, href: terug.href });
  if (!delen.length) return null;
  return (
    <nav aria-label="Kruimelpad" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[var(--zwak)] mb-2">
      {delen.map((d, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden="true">/</span>}
          {d.href ? (
            <Link href={d.href} className="hover:text-[var(--tekst)] transition-colors">
              {d.label}
            </Link>
          ) : (
            <span className={i === delen.length - 1 ? "text-[var(--stil)]" : undefined}>{d.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
