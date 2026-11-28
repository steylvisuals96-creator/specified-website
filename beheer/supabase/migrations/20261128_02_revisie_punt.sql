-- Revisies aanduiden op de website zelf: de plek waar iemand klikte.
-- Alles optioneel: revisies zonder aanduiding (het gewone formulier) blijven werken.
--   breedte          schermbreedte van het voorbeeld bij het klikken (390, 820, 1440)
--   punt_x, punt_y   reserve: x in procent van de paginabreedte, y in pixels vanaf de top
--   anker            CSS-kiezer van het aangeklikte element, met @n voor de n-de treffer
--   anker_x, anker_y plek binnen dat element (0 tot 1), zodat de speld meeschuift
--   doel_tekst       begin van de tekst die er stond, voor wie de revisie oppakt
begin;

alter table public.revisies
  add column breedte integer check (breedte between 280 and 3000),
  add column punt_x real check (punt_x between 0 and 100),
  add column punt_y real check (punt_y between 0 and 200000),
  add column anker text check (char_length(anker) <= 300),
  add column anker_x real check (anker_x between 0 and 1),
  add column anker_y real check (anker_y between 0 and 1),
  add column doel_tekst text check (char_length(doel_tekst) <= 300),
  add constraint revisies_punt_volledig check ((punt_x is null) = (punt_y is null) and (punt_x is null) = (breedte is null)),
  add constraint revisies_anker_volledig check ((anker is null) = (anker_x is null) and (anker_x is null) = (anker_y is null));

-- Het invoegrecht is per kolom: zonder dit faalt elke revisie met een aanduiding.
grant insert (breedte, punt_x, punt_y, anker, anker_x, anker_y, doel_tekst) on public.revisies to authenticated;

commit;
