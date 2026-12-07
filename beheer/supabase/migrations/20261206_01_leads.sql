-- Leads en contacten met een pipeline: bedrijven (contact, aanvraag consultant)
-- en kandidaten (sollicitaties). Komen binnen via de formulieren van de website
-- (beheer /api/leads, met de geheime sleutel) of worden in het beheer toegevoegd.
-- Alleen beheerders zien ze: het zijn persoonsgegevens, met cv's.
--
-- Voorbereid op later:
--  - Bullhorn: extern_bron/extern_id koppelen een lead aan een record daar.
--  - Opvolgsysteem: opvolgen_op + opvolg_actie, en de historiek in lead_activiteiten.
--
-- Bewust geen privaat.log_wijziging (het algemene logboek): dan blijven namen
-- daar achter als een lead na de bewaartermijn verwijderd wordt.
begin;

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  soort text not null check (soort in ('bedrijf', 'kandidaat')),
  bron text not null default 'handmatig' check (bron in ('contact', 'aanvraag', 'sollicitatie', 'open', 'handmatig')),
  fase text not null default 'nieuw',
  naam text not null check (char_length(trim(naam)) between 1 and 160),
  email text check (email is null or char_length(email) <= 200),
  telefoon text check (telefoon is null or char_length(telefoon) <= 60),
  bedrijf text check (bedrijf is null or char_length(bedrijf) <= 200),
  vacature text check (vacature is null or char_length(vacature) <= 200),
  bericht text check (bericht is null or char_length(bericht) <= 6000),
  -- Overige velden van het formulier (label → waarde), zoals woonplaats of gewenste start.
  velden jsonb not null default '{}'::jsonb check (jsonb_typeof(velden) = 'object' and pg_column_size(velden) < 20000),
  taal text not null default 'nl' check (taal in ('nl', 'en')),
  pagina text check (pagina is null or char_length(pagina) <= 300),
  cv_sleutel text check (cv_sleutel is null or cv_sleutel ~ '^cv/[0-9a-f-]{36}/[^/]{1,140}$'),
  cv_naam text check (cv_naam is null or char_length(cv_naam) <= 160),
  eigenaar uuid references auth.users(id) on delete set null,
  opvolgen_op date,
  opvolg_actie text check (opvolg_actie is null or char_length(opvolg_actie) <= 200),
  extern_bron text check (extern_bron is null or extern_bron in ('bullhorn')),
  extern_id text check (extern_id is null or char_length(extern_id) <= 100),
  extern_gesynct timestamptz,
  aangemaakt_door uuid references auth.users(id) on delete set null,
  auteur_naam text not null default '',
  aangemaakt timestamptz not null default now(),
  gewijzigd timestamptz not null default now(),
  gewijzigd_door uuid references auth.users(id) on delete set null,
  constraint leads_fase_per_soort check (
    (soort = 'bedrijf' and fase in ('nieuw', 'contact', 'gesprek', 'voorstel', 'gewonnen', 'verloren'))
    or (soort = 'kandidaat' and fase in ('nieuw', 'screening', 'gesprek', 'voorgesteld', 'geplaatst', 'afgewezen'))
  ),
  constraint leads_extern_samen check ((extern_bron is null) = (extern_id is null))
);

create table public.lead_notities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  tekst text not null check (char_length(trim(tekst)) between 1 and 4000),
  aangemaakt_door uuid references auth.users(id) on delete set null,
  auteur_naam text not null default '',
  aangemaakt timestamptz not null default now()
);

create table public.lead_activiteiten (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads(id) on delete cascade,
  auteur_naam text not null,
  actie text not null check (actie in ('aangemaakt', 'fase', 'eigenaar', 'opvolgen', 'notitie')),
  van text,
  naar text,
  aangemaakt timestamptz not null default now()
);

create index leads_bord_idx on public.leads(soort, fase, gewijzigd desc);
create index leads_opvolgen_idx on public.leads(opvolgen_op) where opvolgen_op is not null;
create unique index leads_extern_uniek on public.leads(extern_bron, extern_id) where extern_id is not null;
create index leads_eigenaar_idx on public.leads(eigenaar);
create index leads_aangemaakt_door_idx on public.leads(aangemaakt_door);
create index leads_gewijzigd_door_idx on public.leads(gewijzigd_door);
create index lead_notities_lead_idx on public.lead_notities(lead_id, aangemaakt);
create index lead_notities_auteur_idx on public.lead_notities(aangemaakt_door);
create index lead_activiteiten_lead_idx on public.lead_activiteiten(lead_id, aangemaakt);

-- Auteur vastleggen in de database. Zonder ingelogde gebruiker kan dit alleen de
-- server van het beheer zijn (geheime sleutel; anon en authenticated hebben geen
-- rechten zonder sessie): dan is de auteur "Website".
create function privaat.lead_auteur() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    if coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'Geen toegang' using errcode = '42501';
    end if;
    new.aangemaakt_door := null;
    new.auteur_naam := 'Website';
  else
    if not coalesce(privaat.is_beheerder(), false) then
      raise exception 'Geen toegang' using errcode = '42501';
    end if;
    new.aangemaakt_door := auth.uid();
    select coalesce(nullif(naam, ''), 'Teamlid') into new.auteur_naam
      from public.profielen where id = auth.uid();
  end if;
  new.aangemaakt := clock_timestamp();
  return new;
end $$;

create function privaat.lead_bijwerken() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.gewijzigd := clock_timestamp();
  new.gewijzigd_door := coalesce(auth.uid(), new.gewijzigd_door);
  return new;
end $$;

create function privaat.lead_log() returns trigger
language plpgsql security definer set search_path = '' as $$
declare naam text;
begin
  if auth.uid() is null then
    naam := 'Website';
  else
    select coalesce(nullif(p.naam, ''), 'Teamlid') into naam from public.profielen p where p.id = auth.uid();
  end if;
  if tg_table_name = 'lead_notities' then
    insert into public.lead_activiteiten(lead_id, auteur_naam, actie) values(new.lead_id, coalesce(naam, 'Teamlid'), 'notitie');
    -- Een notitie telt als activiteit: belangrijk voor de bewaartermijn.
    update public.leads set gewijzigd = clock_timestamp() where id = new.lead_id;
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into public.lead_activiteiten(lead_id, auteur_naam, actie, naar) values(new.id, new.auteur_naam, 'aangemaakt', new.fase);
  else
    if old.fase is distinct from new.fase then
      insert into public.lead_activiteiten(lead_id, auteur_naam, actie, van, naar) values(new.id, coalesce(naam, 'Teamlid'), 'fase', old.fase, new.fase);
    end if;
    if old.eigenaar is distinct from new.eigenaar then
      insert into public.lead_activiteiten(lead_id, auteur_naam, actie, van, naar) values(new.id, coalesce(naam, 'Teamlid'), 'eigenaar',
        (select nullif(naam, '') from public.profielen where id = old.eigenaar),
        (select nullif(naam, '') from public.profielen where id = new.eigenaar));
    end if;
    if old.opvolgen_op is distinct from new.opvolgen_op or old.opvolg_actie is distinct from new.opvolg_actie then
      insert into public.lead_activiteiten(lead_id, auteur_naam, actie, van, naar) values(new.id, coalesce(naam, 'Teamlid'), 'opvolgen',
        old.opvolgen_op::text, concat_ws(': ', new.opvolgen_op::text, nullif(new.opvolg_actie, '')));
    end if;
  end if;
  return null;
end $$;

create trigger leads_auteur before insert on public.leads for each row execute function privaat.lead_auteur();
create trigger lead_notities_auteur before insert on public.lead_notities for each row execute function privaat.lead_auteur();
create trigger leads_gewijzigd before update on public.leads for each row execute function privaat.lead_bijwerken();
create trigger leads_activiteiten after insert or update on public.leads for each row execute function privaat.lead_log();
create trigger lead_notities_activiteit after insert on public.lead_notities for each row execute function privaat.lead_log();

revoke all on function privaat.lead_auteur(), privaat.lead_bijwerken(), privaat.lead_log() from public, anon, authenticated;

alter table public.leads enable row level security;
alter table public.lead_notities enable row level security;
alter table public.lead_activiteiten enable row level security;
revoke all on public.leads, public.lead_notities, public.lead_activiteiten from anon, authenticated;
grant select, delete on public.leads to authenticated;
grant insert (soort, bron, fase, naam, email, telefoon, bedrijf, vacature, bericht, eigenaar, opvolgen_op, opvolg_actie) on public.leads to authenticated;
grant update (fase, naam, email, telefoon, bedrijf, vacature, bericht, eigenaar, opvolgen_op, opvolg_actie) on public.leads to authenticated;
grant select on public.lead_notities, public.lead_activiteiten to authenticated;
grant insert (lead_id, tekst) on public.lead_notities to authenticated;

create policy "beheerder leest leads" on public.leads for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder voegt lead toe" on public.leads for insert to authenticated with check ((select privaat.is_beheerder()));
create policy "beheerder volgt lead op" on public.leads for update to authenticated using ((select privaat.is_beheerder())) with check ((select privaat.is_beheerder()));
create policy "beheerder verwijdert lead" on public.leads for delete to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder leest notities" on public.lead_notities for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder schrijft notitie" on public.lead_notities for insert to authenticated with check ((select privaat.is_beheerder()));
create policy "beheerder leest leadhistoriek" on public.lead_activiteiten for select to authenticated using ((select privaat.is_beheerder()));
commit;
