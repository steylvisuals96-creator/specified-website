begin;

alter table public.leads add column whatsapp_toestaan boolean not null default false;
grant update (whatsapp_toestaan) on public.leads to authenticated;

create table public.lead_contactmomenten (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  kanaal text not null check (kanaal in ('mail', 'telefoon', 'whatsapp', 'gesprek')),
  richting text not null check (richting in ('ontvangen', 'verzonden', 'gesprek')),
  onderwerp text check (char_length(onderwerp) between 1 and 200),
  tekst text not null check (char_length(trim(tekst)) between 1 and 8000),
  op date not null,
  aangemaakt_door uuid references auth.users(id) on delete set null,
  auteur_naam text not null default '',
  aangemaakt timestamptz not null default now(),
  check (
    (kanaal in ('mail', 'whatsapp') and richting in ('ontvangen', 'verzonden')) or
    (kanaal in ('telefoon', 'gesprek') and richting = 'gesprek')
  )
);
create index lead_contactmomenten_lead_idx on public.lead_contactmomenten(lead_id, op desc, aangemaakt desc);
create index lead_contactmomenten_auteur_idx on public.lead_contactmomenten(aangemaakt_door);
create trigger lead_contactmomenten_auteur before insert on public.lead_contactmomenten
  for each row execute function privaat.lead_auteur();

create table public.lead_bijlagen (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  naam text not null check (char_length(trim(naam)) between 1 and 160),
  bytes integer not null check (bytes between 1 and 4194304),
  auteur_naam text not null check (char_length(auteur_naam) between 1 and 250),
  aangemaakt timestamptz not null default now(),
  klaar boolean not null default false
);
create index lead_bijlagen_lead_idx on public.lead_bijlagen(lead_id, aangemaakt desc);
create index lead_bijlagen_onaf_idx on public.lead_bijlagen(aangemaakt) where not klaar;

-- De op te ruimen objecten blijven vindbaar na het verwijderen van hun lead.
-- De standen 'bezig' en 'klaar' krijgen allebei een ruim venster voor lopende uploads.
create table public.lead_bijlagen_opruimen (
  sleutel text primary key check (sleutel ~ '^lead-bijlage/[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  vanaf timestamptz not null default (now() + interval '15 minutes')
);
create index lead_bijlagen_opruimen_vanaf_idx on public.lead_bijlagen_opruimen(vanaf);

create table public.lead_outlook_accounts (
  gebruiker uuid primary key references auth.users(id) on delete cascade,
  graph_id text not null unique,
  email text not null unique check (email = lower(email) and char_length(email) between 3 and 254),
  naam text not null check (char_length(naam) between 1 and 250),
  token text not null,
  gekoppeld timestamptz not null default now()
);

create function privaat.lead_dossier_contact() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.leads set gewijzigd = clock_timestamp() where id = new.lead_id;
  return null;
end $$;

create function privaat.lead_dossier_bijlage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.lead_bijlagen_opruimen(sleutel)
      values ('lead-bijlage/' || old.lead_id || '/' || old.id)
      on conflict (sleutel) do nothing;
  elsif new.klaar and not old.klaar then
    update public.leads set gewijzigd = clock_timestamp() where id = new.lead_id;
  end if;
  return null;
end $$;
create trigger lead_dossier_contact
  after insert on public.lead_contactmomenten
  for each row execute function privaat.lead_dossier_contact();
create trigger lead_dossier_bijlage
  after update of klaar or delete on public.lead_bijlagen
  for each row execute function privaat.lead_dossier_bijlage();
revoke all on function privaat.lead_dossier_contact(), privaat.lead_dossier_bijlage() from public, anon, authenticated;

alter table public.lead_contactmomenten enable row level security;
alter table public.lead_bijlagen enable row level security;
alter table public.lead_bijlagen_opruimen enable row level security;
alter table public.lead_outlook_accounts enable row level security;
revoke all on public.lead_contactmomenten, public.lead_bijlagen, public.lead_bijlagen_opruimen, public.lead_outlook_accounts
  from public, anon, authenticated, service_role;
grant select, delete on public.lead_contactmomenten, public.lead_bijlagen to authenticated;
grant insert (lead_id, kanaal, richting, onderwerp, tekst, op) on public.lead_contactmomenten to authenticated;
grant select, insert, update, delete on public.lead_bijlagen, public.lead_outlook_accounts to service_role;
grant select, delete on public.lead_bijlagen_opruimen to service_role;

create policy "beheerder leest contactmomenten" on public.lead_contactmomenten for select to authenticated
  using ((select privaat.is_beheerder()));
create policy "beheerder noteert contactmomenten" on public.lead_contactmomenten for insert to authenticated
  with check ((select privaat.is_beheerder()));
create policy "beheerder verwijdert contactmomenten" on public.lead_contactmomenten for delete to authenticated
  using ((select privaat.is_beheerder()));
create policy "beheerder leest bijlagen" on public.lead_bijlagen for select to authenticated
  using (klaar and (select privaat.is_beheerder()));
create policy "beheerder verwijdert bijlagen" on public.lead_bijlagen for delete to authenticated
  using (klaar and (select privaat.is_beheerder()));

commit;
