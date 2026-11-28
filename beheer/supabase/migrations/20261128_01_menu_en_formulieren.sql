-- Twee nieuwe tekstpagina's in het beheer (2026-11-28): "Menu en footer" en
-- "Formulieren", elk Nederlands en Engels. Zelfde tabel en dezelfde RLS als de
-- andere paginateksten; een lege waarde betekent de standaardtekst van de website.
alter table public.pagina_inhoud drop constraint if exists pagina_inhoud_sleutel_check;
alter table public.pagina_inhoud add constraint pagina_inhoud_sleutel_check check (
  sleutel in (
    'homepage', 'algemeen', 'voor-bedrijven', 'voor-engineers', 'vacatures', 'contact', 'faq', 'open-sollicitatie', 'blog', 'menu', 'formulieren',
    'en:homepage', 'en:algemeen', 'en:voor-bedrijven', 'en:voor-engineers', 'en:vacatures', 'en:contact', 'en:faq', 'en:open-sollicitatie', 'en:blog', 'en:menu', 'en:formulieren'
  )
);

insert into public.pagina_inhoud (sleutel)
values ('menu'), ('formulieren'), ('en:menu'), ('en:formulieren')
on conflict (sleutel) do nothing;
