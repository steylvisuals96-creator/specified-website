-- Bewerkte LinkedIn-concepten volgen de bestaande toegangsregels voor interne vacaturegegevens.
alter table public.vacatures_intern
  add column linkedin_concept text
    check (linkedin_concept is null or char_length(linkedin_concept) between 1 and 2600);
