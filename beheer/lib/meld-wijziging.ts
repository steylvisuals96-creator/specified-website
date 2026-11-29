"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Een regel verwijderen, toevoegen of verplaatsen is voor de browser geen
 * invoer. Na zo'n wijziging van de rijen sturen we zelf een "input", zodat de
 * opslaanbalk "Niet opgeslagen" toont en het live voorbeeld meeverandert.
 */
export function useMeldWijziging(rijen: unknown, doos: RefObject<HTMLElement | null>) {
  const vorige = useRef(rijen);
  useEffect(() => {
    if (vorige.current === rijen) return;
    vorige.current = rijen;
    doos.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [rijen, doos]);
}
