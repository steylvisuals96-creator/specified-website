-- Seizoensthema is op 2026-11-29 volledig verwijderd uit website en beheer (wens Sam).
-- De tabel had één rij (Standaard). Triggers en RLS-regels verdwijnen mee met de tabel;
-- regels in het logboek (public.wijzigingen, tabel = 'seizoensthema') blijven als historiek.
drop table if exists public.seizoensthema;
