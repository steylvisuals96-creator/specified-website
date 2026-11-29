"use client";

import Link from "next/link";
import { metTaal, type Taal } from "@/lib/taal";

/**
 * Schakelaar Nederlands / Engels boven een editor. Elke taal heeft eigen
 * teksten; een leeg Engels veld toont de Engelse standaardtekst van de website.
 */
export default function TaalTabs({ taal, href }: { taal: Taal; href: string }) {
  const tabs: [Taal, string][] = [
    ["nl", "Nederlands"],
    ["en", "English"],
  ];
  return (
    <nav aria-label="Taal van de teksten" className="segment">
      {tabs.map(([t, label]) => (
        <Link
          key={t}
          href={metTaal(href, t)}
          aria-current={t === taal ? "page" : undefined}
          onClick={(e) => {
            // De opslaanbalk zet dit zolang er iets niet bewaard is.
            if (t !== taal && document.documentElement.dataset.nietOpgeslagen && !confirm("Niet opgeslagen wijzigingen gaan verloren. Toch wisselen?")) e.preventDefault();
          }}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
