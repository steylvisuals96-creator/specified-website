-- Statistieken (ontwerp docs/superpowers/specs/2026-12-08-statistieken-design.md).
-- Eigen meting zonder cookies: geen IP-adres, geen user agent, alleen een bezoekerscode
-- die elke dag verandert. Lezen kan alleen een beheerder (met tweestapslogin); schrijven
-- alleen de server van het beheer (geheime sleutel) of de geplande taken.

-- ── Meting ─────────────────────────────────────────────────────────────

create table public.meting_weergaven (
  id bigint generated always as identity primary key,
  tijd timestamptz not null default now(),
  pad text not null check (pad ~ '^/' and char_length(pad) <= 300),
  taal text not null check (taal in ('nl', 'en')),
  kanaal text not null check (kanaal in ('google', 'linkedin', 'vacaturesite', 'campagne', 'rechtstreeks', 'andere')),
  verwijzer text check (verwijzer is null or char_length(verwijzer) <= 200),
  utm_source text check (utm_source is null or char_length(utm_source) <= 100),
  utm_medium text check (utm_medium is null or char_length(utm_medium) <= 100),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 100),
  toestel text not null check (toestel in ('mobiel', 'tablet', 'desktop')),
  land text check (land is null or land ~ '^[A-Z]{2}$'),
  bezoeker text not null check (char_length(bezoeker) <= 64)
);
create index meting_weergaven_tijd_idx on public.meting_weergaven(tijd);
create index meting_weergaven_bezoeker_idx on public.meting_weergaven(bezoeker, tijd);
create index meting_weergaven_pad_idx on public.meting_weergaven(pad, tijd);

create table public.meting_gebeurtenissen (
  id bigint generated always as identity primary key,
  tijd timestamptz not null default now(),
  soort text not null check (soort in ('telefoon', 'email', 'linkedin', 'solliciteer', 'formulier_open', 'formulier_verstuurd')),
  pad text not null check (pad ~ '^/' and char_length(pad) <= 300),
  bezoeker text not null check (char_length(bezoeker) <= 64)
);
create index meting_gebeurtenissen_tijd_idx on public.meting_gebeurtenissen(tijd);

create table public.meting_vitals (
  id bigint generated always as identity primary key,
  tijd timestamptz not null default now(),
  pad text not null check (pad ~ '^/' and char_length(pad) <= 300),
  toestel text not null check (toestel in ('mobiel', 'tablet', 'desktop')),
  naam text not null check (naam in ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')),
  waarde double precision not null check (waarde >= 0 and waarde <= 120000)
);
create index meting_vitals_tijd_idx on public.meting_vitals(tijd);

-- Het zout van de dag: voor niemand leesbaar, alleen via de functies hieronder.
create table privaat.meting_zout (
  dag date primary key,
  zout bytea not null
);
revoke all on table privaat.meting_zout from public, anon, authenticated, service_role;

create table public.uptime_controles (
  id bigint generated always as identity primary key,
  tijd timestamptz not null default now(),
  status int,
  ms int,
  ok boolean not null
);
create index uptime_controles_tijd_idx on public.uptime_controles(tijd);

create table public.statistiek_instellingen (
  id boolean primary key default true check (id),
  health_url text check (health_url is null or health_url ~ '^https://[^/\s]+/api/health$')
);
insert into public.statistiek_instellingen(id) values (true);

-- ── Leads: herkomst en datum van ontstaan ──────────────────────────────

alter table public.leads
  add column ontstaan_op timestamptz not null default now(),
  add column vacature_slug text check (vacature_slug is null or (vacature_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(vacature_slug) <= 140)),
  add column herkomst_kanaal text check (herkomst_kanaal is null or herkomst_kanaal in ('google', 'linkedin', 'vacaturesite', 'campagne', 'rechtstreeks', 'andere', 'onbekend')),
  add column utm_source text check (utm_source is null or char_length(utm_source) <= 100),
  add column utm_medium text check (utm_medium is null or char_length(utm_medium) <= 100),
  add column utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 100),
  add column herkomst_verwijzer text check (herkomst_verwijzer is null or char_length(herkomst_verwijzer) <= 200),
  add column herkomst_landingspagina text check (herkomst_landingspagina is null or (herkomst_landingspagina ~ '^/' and char_length(herkomst_landingspagina) <= 300)),
  add column herkomst_handmatig text check (herkomst_handmatig is null or herkomst_handmatig in ('linkedin', 'netwerk', 'beurs', 'telefoon', 'vacaturesite', 'andere'));

update public.leads set ontstaan_op = aangemaakt;
update public.leads set vacature_slug = substring(pagina from '^/(?:vacatures|en/jobs)/([a-z0-9]+(?:-[a-z0-9]+)*)$')
  where vacature_slug is null and pagina is not null;

-- Anonieme gebeurtenissen voor de statistieken: geen naam, e-mail of bericht.
-- Handmatig verwijderen (beheer) wist ze mee; de bewaarcron laat ze staan zonder verwijzing.
create table public.lead_gebeurtenissen (
  id bigint generated always as identity primary key,
  lead_id uuid references public.leads(id) on delete set null,
  soort text not null check (soort in ('nieuw', 'gewonnen', 'geplaatst', 'verloren', 'afgewezen')),
  dag date not null,
  pipeline text not null check (pipeline in ('bedrijf', 'kandidaat')),
  bron_stat text not null check (bron_stat in ('website', 'zelf', 'bullhorn')),
  formulier text,
  vacature_slug text,
  herkomst text check (herkomst is null or char_length(herkomst) <= 200),
  kanaal text,
  utm_campaign text,
  taal text,
  doorlooptijd_dagen int
);
create index lead_gebeurtenissen_dag_idx on public.lead_gebeurtenissen(dag, soort);
create index lead_gebeurtenissen_lead_idx on public.lead_gebeurtenissen(lead_id);

create function privaat.brusselse_dag(t timestamptz) returns date
language sql immutable set search_path = '' as $$ select (t at time zone 'Europe/Brussels')::date $$;

create function privaat.lead_bron_stat(p_bron text, p_extern text) returns text
language sql immutable set search_path = '' as $$
  select case when p_bron <> 'handmatig' then 'website' when p_extern = 'bullhorn' then 'bullhorn' else 'zelf' end
$$;

create function privaat.lead_vacatureslug() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.vacature_slug is null and new.pagina is not null then
    new.vacature_slug := substring(new.pagina from '^/(?:vacatures|en/jobs)/([a-z0-9]+(?:-[a-z0-9]+)*)$');
  end if;
  return new;
end $$;

create function privaat.lead_statistiek() returns trigger
language plpgsql security definer set search_path = '' as $$
declare afgesloten constant text[] := array['gewonnen', 'geplaatst', 'verloren', 'afgewezen'];
begin
  if tg_op = 'INSERT' then
    insert into public.lead_gebeurtenissen(lead_id, soort, dag, pipeline, bron_stat, formulier, vacature_slug, herkomst, kanaal, utm_campaign, taal)
    values (new.id, 'nieuw', privaat.brusselse_dag(new.ontstaan_op), new.soort, privaat.lead_bron_stat(new.bron, new.extern_bron),
      nullif(new.bron, 'handmatig'), new.vacature_slug, coalesce(nullif(new.velden->>'herkomst', ''), new.herkomst_handmatig),
      new.herkomst_kanaal, new.utm_campaign, new.taal);
    return null;
  end if;

  -- Bron, vacature, herkomst of datum gecorrigeerd: werkt door zolang de lead bestaat.
  if (old.bron, old.extern_bron, old.soort, old.vacature_slug, old.velden->>'herkomst', old.herkomst_handmatig, old.herkomst_kanaal, old.utm_campaign, old.taal, old.ontstaan_op)
     is distinct from
     (new.bron, new.extern_bron, new.soort, new.vacature_slug, new.velden->>'herkomst', new.herkomst_handmatig, new.herkomst_kanaal, new.utm_campaign, new.taal, new.ontstaan_op) then
    update public.lead_gebeurtenissen set
      pipeline = new.soort,
      bron_stat = privaat.lead_bron_stat(new.bron, new.extern_bron),
      formulier = nullif(new.bron, 'handmatig'),
      vacature_slug = new.vacature_slug,
      herkomst = coalesce(nullif(new.velden->>'herkomst', ''), new.herkomst_handmatig),
      kanaal = new.herkomst_kanaal,
      utm_campaign = new.utm_campaign,
      taal = new.taal,
      dag = case when soort = 'nieuw' then privaat.brusselse_dag(new.ontstaan_op) else dag end
    where lead_id = new.id;
  end if;

  -- Een lead heeft hoogstens één afsluiting: de laatste fase telt.
  if old.fase is distinct from new.fase and (old.fase = any(afgesloten) or new.fase = any(afgesloten)) then
    delete from public.lead_gebeurtenissen where lead_id = new.id and soort <> 'nieuw';
    if new.fase = any(afgesloten) then
      insert into public.lead_gebeurtenissen(lead_id, soort, dag, pipeline, bron_stat, formulier, vacature_slug, herkomst, kanaal, utm_campaign, taal, doorlooptijd_dagen)
      values (new.id, new.fase, privaat.brusselse_dag(now()), new.soort, privaat.lead_bron_stat(new.bron, new.extern_bron),
        nullif(new.bron, 'handmatig'), new.vacature_slug, coalesce(nullif(new.velden->>'herkomst', ''), new.herkomst_handmatig),
        new.herkomst_kanaal, new.utm_campaign, new.taal,
        greatest(0, privaat.brusselse_dag(now()) - privaat.brusselse_dag(new.ontstaan_op)));
    end if;
  end if;
  return null;
end $$;

-- Bestaande leads: één "nieuw" per lead en een afsluiting voor wie al afgesloten is.
insert into public.lead_gebeurtenissen(lead_id, soort, dag, pipeline, bron_stat, formulier, vacature_slug, herkomst, kanaal, utm_campaign, taal)
select id, 'nieuw', privaat.brusselse_dag(ontstaan_op), soort, privaat.lead_bron_stat(bron, extern_bron), nullif(bron, 'handmatig'),
  vacature_slug, coalesce(nullif(velden->>'herkomst', ''), herkomst_handmatig), herkomst_kanaal, utm_campaign, taal
from public.leads;
insert into public.lead_gebeurtenissen(lead_id, soort, dag, pipeline, bron_stat, formulier, vacature_slug, herkomst, kanaal, utm_campaign, taal, doorlooptijd_dagen)
select l.id, l.fase, privaat.brusselse_dag(coalesce(a.aangemaakt, l.gewijzigd)), l.soort, privaat.lead_bron_stat(l.bron, l.extern_bron), nullif(l.bron, 'handmatig'),
  l.vacature_slug, coalesce(nullif(l.velden->>'herkomst', ''), l.herkomst_handmatig), l.herkomst_kanaal, l.utm_campaign, l.taal,
  greatest(0, privaat.brusselse_dag(coalesce(a.aangemaakt, l.gewijzigd)) - privaat.brusselse_dag(l.ontstaan_op))
from public.leads l
left join lateral (
  select la.aangemaakt from public.lead_activiteiten la where la.lead_id = l.id and la.actie = 'fase' and la.naar = l.fase order by la.aangemaakt desc limit 1
) a on true
where l.fase in ('gewonnen', 'geplaatst', 'verloren', 'afgewezen');

create trigger leads_vacatureslug before insert or update of pagina, vacature_slug on public.leads
  for each row execute function privaat.lead_vacatureslug();
create trigger leads_statistiek after insert or update on public.leads
  for each row execute function privaat.lead_statistiek();

-- ── Bezoekerscode van de dag ───────────────────────────────────────────

create function privaat.bezoekerscode(p_ip text, p_ua text, p_host text) returns text
language plpgsql security definer set search_path = '' as $$
declare vandaag date := privaat.brusselse_dag(now()); z bytea;
begin
  insert into privaat.meting_zout(dag, zout)
    values (vandaag, uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()))
    on conflict (dag) do nothing;
  select m.zout into z from privaat.meting_zout m where m.dag = vandaag;
  return encode(sha256(z || convert_to(coalesce(p_ip, '') || '|' || coalesce(p_ua, '') || '|' || lower(coalesce(p_host, '')), 'UTF8')), 'hex');
end $$;

create function privaat.zout_wisselen() returns void
language sql security definer set search_path = '' as $$
  delete from privaat.meting_zout where dag < privaat.brusselse_dag(now())
$$;

create function privaat.statistiek_opruimen() returns void
language sql security definer set search_path = '' as $$
  delete from public.meting_weergaven where tijd < now() - interval '13 months';
  delete from public.meting_gebeurtenissen where tijd < now() - interval '13 months';
  delete from public.meting_vitals where tijd < now() - interval '13 months';
  delete from public.uptime_controles where tijd < now() - interval '13 months';
$$;

-- Ingang voor de server van het beheer (PostgREST stelt alleen public open).
create function public.meting_code(p_ip text, p_ua text, p_host text) returns text
language sql security definer set search_path = '' as $$ select privaat.bezoekerscode(p_ip, p_ua, p_host) $$;

create function public.meting_eerste_bezoek(p_code text)
returns table(kanaal text, verwijzer text, utm_source text, utm_medium text, utm_campaign text, pad text)
language sql stable security definer set search_path = '' as $$
  select w.kanaal, w.verwijzer, w.utm_source, w.utm_medium, w.utm_campaign, w.pad
  from public.meting_weergaven w
  where w.bezoeker = p_code and w.tijd >= (privaat.brusselse_dag(now())::timestamp at time zone 'Europe/Brussels')
  order by w.tijd
  limit 1
$$;

revoke all on function privaat.bezoekerscode(text, text, text), privaat.zout_wisselen(), privaat.statistiek_opruimen() from public, anon, authenticated;
revoke all on function public.meting_code(text, text, text), public.meting_eerste_bezoek(text) from public, anon, authenticated;
grant execute on function public.meting_code(text, text, text), public.meting_eerste_bezoek(text) to service_role;

-- ── Rechten ────────────────────────────────────────────────────────────

alter table public.meting_weergaven enable row level security;
alter table public.meting_gebeurtenissen enable row level security;
alter table public.meting_vitals enable row level security;
alter table public.uptime_controles enable row level security;
alter table public.statistiek_instellingen enable row level security;
alter table public.lead_gebeurtenissen enable row level security;
alter table privaat.meting_zout enable row level security;

revoke all on table public.meting_weergaven, public.meting_gebeurtenissen, public.meting_vitals, public.uptime_controles,
  public.statistiek_instellingen, public.lead_gebeurtenissen from anon, authenticated;
grant select on table public.meting_weergaven, public.meting_gebeurtenissen, public.meting_vitals, public.uptime_controles,
  public.statistiek_instellingen, public.lead_gebeurtenissen to authenticated;
grant update on table public.statistiek_instellingen to authenticated;
grant delete on table public.lead_gebeurtenissen to authenticated;
grant select, insert on table public.meting_weergaven, public.meting_gebeurtenissen, public.meting_vitals to service_role;

create policy "beheerder leest weergaven" on public.meting_weergaven for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder leest gebeurtenissen" on public.meting_gebeurtenissen for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder leest vitals" on public.meting_vitals for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder leest uptime" on public.uptime_controles for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder leest instellingen" on public.statistiek_instellingen for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder wijzigt instellingen" on public.statistiek_instellingen for update to authenticated using ((select privaat.is_beheerder())) with check ((select privaat.is_beheerder()));
create policy "beheerder leest leadgebeurtenissen" on public.lead_gebeurtenissen for select to authenticated using ((select privaat.is_beheerder()));
create policy "beheerder verwijdert leadgebeurtenissen" on public.lead_gebeurtenissen for delete to authenticated using ((select privaat.is_beheerder()));

-- ── Dashboard: alleen aggregaten, als de ingelogde gebruiker (RLS geldt) ─

create function privaat.periode_begin(p date) returns timestamptz
language sql immutable set search_path = '' as $$ select p::timestamp at time zone 'Europe/Brussels' $$;
create function privaat.periode_einde(p date) returns timestamptz
language sql immutable set search_path = '' as $$ select (p + 1)::timestamp at time zone 'Europe/Brussels' $$;
grant execute on function privaat.periode_begin(date), privaat.periode_einde(date), privaat.brusselse_dag(timestamptz) to authenticated;

create function public.stat_reeks(p_van date, p_tot date)
returns table(dag date, bezoekers int, weergaven int, nieuwe_leads int)
language sql stable set search_path = '' as $$
  with dagen as (select d::date as dag from generate_series(p_van, p_tot, interval '1 day') d),
  w as (
    select privaat.brusselse_dag(m.tijd) as dag, count(distinct m.bezoeker)::int as bezoekers, count(*)::int as weergaven
    from public.meting_weergaven m
    where m.tijd >= privaat.periode_begin(p_van) and m.tijd < privaat.periode_einde(p_tot)
    group by 1
  ),
  l as (
    select g.dag, count(*)::int as n from public.lead_gebeurtenissen g
    where g.soort = 'nieuw' and g.dag between p_van and p_tot group by 1
  )
  select d.dag, coalesce(w.bezoekers, 0), coalesce(w.weergaven, 0), coalesce(l.n, 0)
  from dagen d left join w on w.dag = d.dag left join l on l.dag = d.dag
  order by d.dag
$$;

create function public.stat_toppen(p_van date, p_tot date, p_dimensie text)
returns table(sleutel text, bezoekers int, weergaven int)
language plpgsql stable set search_path = '' as $$
begin
  if p_dimensie is null or p_dimensie not in ('pad', 'kanaal', 'verwijzer', 'utm_campaign', 'toestel', 'land', 'taal') then
    raise exception 'Onbekende dimensie' using errcode = '22023';
  end if;
  -- Herkomst (kanaal, verwijzer, campagne) telt per bezoek: de eerste weergave van de
  -- bezoeker (de code wisselt elke dag). Doorklikken binnen de site verandert dat niet.
  if p_dimensie in ('kanaal', 'verwijzer', 'utm_campaign') then
    return query execute format(
      'with w as (select bezoeker, tijd, %1$I as waarde from public.meting_weergaven where tijd >= $1 and tijd < $2),
       eerste as (select distinct on (bezoeker) bezoeker, waarde from w order by bezoeker, tijd),
       aantal as (select bezoeker, count(*) as n from w group by 1)
       select e.waarde::text, count(*)::int, sum(a.n)::int from eerste e join aantal a using (bezoeker)
       where e.waarde is not null group by 1 order by 2 desc, 3 desc limit 50', p_dimensie)
      using privaat.periode_begin(p_van), privaat.periode_einde(p_tot);
    return;
  end if;
  return query execute format(
    'select %1$I::text, count(distinct bezoeker)::int, count(*)::int from public.meting_weergaven
     where tijd >= $1 and tijd < $2 and %1$I is not null group by 1 order by 2 desc, 3 desc limit 50', p_dimensie)
    using privaat.periode_begin(p_van), privaat.periode_einde(p_tot);
end $$;

create function public.stat_klikken(p_van date, p_tot date)
returns table(soort text, aantal int)
language sql stable set search_path = '' as $$
  select g.soort, count(*)::int from public.meting_gebeurtenissen g
  where g.tijd >= privaat.periode_begin(p_van) and g.tijd < privaat.periode_einde(p_tot)
  group by 1 order by 2 desc
$$;

create function public.stat_vacatures(p_van date, p_tot date)
returns table(slug text, titel text, ingevuld boolean, bezoekers int, sollicitaties_web int, kandidaten_ander int, top_kanaal text)
language sql stable set search_path = '' as $$
  with alle as (
    select m.bezoeker, m.tijd, m.pad, first_value(m.kanaal) over (partition by m.bezoeker order by m.tijd) as kanaal
    from public.meting_weergaven m
    where m.tijd >= privaat.periode_begin(p_van) and m.tijd < privaat.periode_einde(p_tot)
  ),
  w as (
    select substring(a.pad from '^/(?:vacatures|en/jobs)/([a-z0-9]+(?:-[a-z0-9]+)*)$') as slug, a.bezoeker, a.kanaal
    from alle a where a.pad ~ '^/(vacatures|en/jobs)/[a-z0-9-]+$'
  ),
  b as (select w.slug, count(distinct w.bezoeker)::int as bezoekers from w group by 1),
  k as (
    select distinct on (w.slug) w.slug, w.kanaal from w
    group by w.slug, w.kanaal order by w.slug, count(distinct w.bezoeker) desc, w.kanaal
  ),
  l as (
    select g.vacature_slug as slug,
      (count(*) filter (where g.bron_stat = 'website' and g.formulier = 'sollicitatie'))::int as web,
      (count(*) filter (where g.bron_stat <> 'website'))::int as ander
    from public.lead_gebeurtenissen g
    where g.soort = 'nieuw' and g.pipeline = 'kandidaat' and g.dag between p_van and p_tot and g.vacature_slug is not null
    group by 1
  )
  select v.slug, v.titel, v.status = 'ingevuld', coalesce(b.bezoekers, 0), coalesce(l.web, 0), coalesce(l.ander, 0), k.kanaal
  from public.vacatures v
  left join b on b.slug = v.slug left join l on l.slug = v.slug left join k on k.slug = v.slug
  where v.status <> 'geannuleerd' or b.bezoekers > 0 or l.web > 0 or l.ander > 0
  order by coalesce(b.bezoekers, 0) desc, v.titel
$$;

create function public.stat_leads(p_van date, p_tot date, p_dimensie text)
returns table(sleutel text, pipeline text, nieuw int, gewonnen int)
language plpgsql stable set search_path = '' as $$
begin
  if p_dimensie is null or p_dimensie not in ('bron_stat', 'formulier', 'herkomst', 'kanaal', 'utm_campaign', 'vacature_slug') then
    raise exception 'Onbekende dimensie' using errcode = '22023';
  end if;
  return query execute format(
    'select coalesce(%1$I, ''onbekend'')::text, pipeline, (count(*) filter (where soort = ''nieuw''))::int,
       (count(*) filter (where soort in (''gewonnen'', ''geplaatst'')))::int
     from public.lead_gebeurtenissen where dag between $1 and $2 group by 1, 2 order by 3 desc, 4 desc', p_dimensie)
    using p_van, p_tot;
end $$;

create function public.stat_uitkomst(p_van date, p_tot date)
returns table(pipeline text, gewonnen int, afgesloten int, gem_doorlooptijd numeric)
language sql stable set search_path = '' as $$
  select g.pipeline,
    (count(*) filter (where g.soort in ('gewonnen', 'geplaatst')))::int,
    (count(*) filter (where g.soort <> 'nieuw'))::int,
    round(avg(g.doorlooptijd_dagen) filter (where g.soort in ('gewonnen', 'geplaatst')), 1)
  from public.lead_gebeurtenissen g
  where g.dag between p_van and p_tot
  group by 1
$$;

create function public.stat_vitals(p_van date, p_tot date)
returns table(pad text, toestel text, naam text, p75 double precision, metingen int)
language sql stable set search_path = '' as $$
  select v.pad, v.toestel, v.naam, percentile_cont(0.75) within group (order by v.waarde), count(*)::int
  from public.meting_vitals v
  where v.tijd >= privaat.periode_begin(p_van) and v.tijd < privaat.periode_einde(p_tot)
  group by 1, 2, 3
  order by 5 desc
$$;

create function public.stat_uptime(p_van date, p_tot date)
returns table(controles int, ok int, gem_ms int)
language sql stable set search_path = '' as $$
  select count(*)::int, (count(*) filter (where u.ok))::int, round(avg(u.ms) filter (where u.ok))::int
  from public.uptime_controles u
  where u.tijd >= privaat.periode_begin(p_van) and u.tijd < privaat.periode_einde(p_tot)
$$;

create function public.stat_storingen(p_van date, p_tot date)
returns table(begin_tijd timestamptz, einde_tijd timestamptz)
language sql stable set search_path = '' as $$
  with u as (
    select c.tijd, c.ok, sum(case when c.ok then 1 else 0 end) over (order by c.tijd) as groep
    from public.uptime_controles c
    where c.tijd >= privaat.periode_begin(p_van) and c.tijd < privaat.periode_einde(p_tot)
  )
  select min(u.tijd), max(u.tijd) from u where not u.ok group by u.groep order by 1 desc
$$;

revoke all on function public.stat_reeks(date, date), public.stat_toppen(date, date, text), public.stat_klikken(date, date),
  public.stat_vacatures(date, date), public.stat_leads(date, date, text), public.stat_uitkomst(date, date),
  public.stat_vitals(date, date), public.stat_uptime(date, date), public.stat_storingen(date, date) from public, anon;
grant execute on function public.stat_reeks(date, date), public.stat_toppen(date, date, text), public.stat_klikken(date, date),
  public.stat_vacatures(date, date), public.stat_leads(date, date, text), public.stat_uitkomst(date, date),
  public.stat_vitals(date, date), public.stat_uptime(date, date), public.stat_storingen(date, date) to authenticated;
