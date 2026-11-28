"use client";

import { createContext, useContext, useMemo } from "react";
import { useTaal } from "@/components/TaalContext";
import { metOverrides, type UiOverrides } from "@/lib/ui-teksten";

export type Contact = { email?: string; telefoon?: string };

const UiContext = createContext<{ teksten: UiOverrides; contact: Contact }>({ teksten: {}, contact: {} });

/** De aangepaste vaste teksten uit het beheer; de layout zet ze, het voorbeeld legt er het formulier overheen. */
export function UiProvider({ teksten, contact, children }: { teksten: UiOverrides; contact?: Contact; children: React.ReactNode }) {
  const ouder = useContext(UiContext);
  const waarde = useMemo(() => ({ teksten, contact: contact ?? ouder.contact }), [teksten, contact, ouder.contact]);
  return <UiContext.Provider value={waarde}>{children}</UiContext.Provider>;
}

export const useUiOverrides = () => useContext(UiContext).teksten;
export const useContact = () => useContext(UiContext).contact;

/** Zoals ui(taal) uit lib/teksten.ts, met de aanpassingen uit het beheer. */
export function useUi() {
  const taal = useTaal();
  const teksten = useUiOverrides();
  return useMemo(() => metOverrides(taal, teksten), [taal, teksten]);
}

/** Eén vaste tekst, ook bruikbaar in servercomponenten (bv. <UiTekst k="contact.volg" />). */
export function UiTekst({ k }: { k: string }) {
  let n: unknown = useUi();
  for (const deel of k.split(".")) n = (n as Record<string, unknown> | undefined)?.[deel];
  return <>{typeof n === "string" ? n : ""}</>;
}
