-- Geplande taken voor de statistieken (pg_cron) en de uptimecontrole (pg_net).
-- Niet in de lokale databasetest: die Postgres heeft pg_cron en pg_net niet.
--
-- - statistiek-zout: wist het zout van gisteren, zodat bezoekerscodes van verschillende
--   dagen nooit aan elkaar te koppelen zijn. 23:05 UTC valt in Brussel altijd na middernacht
--   (00:05 in de winter, 01:05 in de zomer).
-- - statistiek-opruimen: meetgegevens ouder dan 13 maanden weg.
-- - statistiek-uptime: elke 5 minuten de vorige controle verwerken en een nieuwe starten.

create extension if not exists pg_cron with schema pg_catalog;
-- pg_net in "extensions", niet in public (Supabase-advies; de functies staan altijd in schema net).
create extension if not exists pg_net with schema extensions;

update public.statistiek_instellingen set health_url = 'https://specified-website.vercel.app/api/health' where id;

-- Lopende verzoeken van pg_net (asynchroon: het antwoord komt pas na de aanroep).
create table privaat.uptime_verzoeken (
  verzoek bigint primary key,
  gestart timestamptz not null default now()
);
revoke all on table privaat.uptime_verzoeken from public, anon, authenticated, service_role;

create function privaat.uptime_starten() returns void
language plpgsql security definer set search_path = '' as $$
declare adres text; verzoek_id bigint;
begin
  select s.health_url into adres from public.statistiek_instellingen s where s.id;
  if adres is null or adres = '' then return; end if;
  verzoek_id := net.http_get(url := adres, timeout_milliseconds := 10000);
  insert into privaat.uptime_verzoeken(verzoek) values (verzoek_id);
end $$;

-- Antwoordtijd: /api/health meet zijn eigen duur en zet die in Server-Timing (health;dur=123).
-- pg_net houdt zelf geen duur bij; zonder header blijft ms leeg.
create function privaat.server_timing_ms(p_headers jsonb) returns int
language sql immutable set search_path = '' as $$
  -- Let op: least() negeert NULL, dus eerst de duur apart en pas begrenzen als die er is.
  select case when d is null then null else least(round(d), 600000)::int end
  from (select substring(coalesce(p_headers->>'server-timing', p_headers->>'Server-Timing') from 'dur=([0-9]+(?:\.[0-9]+)?)')::numeric as d) t
$$;

-- Een antwoord met status 200 is ok; een time-out, fout of ander antwoord niet. Een verzoek
-- zonder antwoord na 2 minuten telt ook als niet ok (pg_net raakte het kwijt).
create function privaat.uptime_verwerken() returns void
language plpgsql security definer set search_path = '' as $$
declare v record; r record;
begin
  for v in select * from privaat.uptime_verzoeken order by gestart loop
    select h.status_code, h.timed_out, h.headers into r from net._http_response h where h.id = v.verzoek;
    if found then
      insert into public.uptime_controles(tijd, status, ms, ok)
      values (v.gestart, r.status_code,
        case when coalesce(r.timed_out, false) then null else privaat.server_timing_ms(r.headers) end,
        coalesce(r.status_code = 200, false) and not coalesce(r.timed_out, false));
      delete from privaat.uptime_verzoeken where verzoek = v.verzoek;
    elsif v.gestart < now() - interval '2 minutes' then
      insert into public.uptime_controles(tijd, status, ms, ok) values (v.gestart, null, null, false);
      delete from privaat.uptime_verzoeken where verzoek = v.verzoek;
    end if;
  end loop;
end $$;

revoke all on function privaat.uptime_starten(), privaat.uptime_verwerken(), privaat.server_timing_ms(jsonb) from public, anon, authenticated;

select cron.schedule('statistiek-zout', '5 23 * * *', 'select privaat.zout_wisselen()');
select cron.schedule('statistiek-opruimen', '20 3 * * *', 'select privaat.statistiek_opruimen()');
select cron.schedule('statistiek-uptime', '*/5 * * * *', 'select privaat.uptime_verwerken(); select privaat.uptime_starten()');
