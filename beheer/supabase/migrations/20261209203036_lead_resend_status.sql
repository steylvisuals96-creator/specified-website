begin;

create table public.lead_mailstatus (
  mail_id uuid not null,
  ontvanger text not null check (char_length(ontvanger) between 3 and 320),
  lead_id uuid not null references public.leads(id) on delete cascade,
  soort text not null check (soort in ('melding', 'bevestiging')),
  status text not null check (status in ('sent', 'delivery_delayed', 'delivered', 'bounced', 'failed', 'suppressed', 'complained')),
  bijgewerkt timestamptz not null,
  primary key (mail_id, ontvanger)
);

create index lead_mailstatus_lead_idx on public.lead_mailstatus (lead_id, bijgewerkt desc);

alter table public.lead_mailstatus enable row level security;
revoke all on public.lead_mailstatus from public, anon, authenticated, service_role;
grant select on public.lead_mailstatus to authenticated;
grant select, insert, update on public.lead_mailstatus to service_role;
create policy "beheerder leest status van formuliermails" on public.lead_mailstatus
  for select to authenticated using (
    (select privaat.is_beheerder()) and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create function public.noteer_lead_mailstatus(
  p_mail uuid, p_lead uuid, p_soort text, p_ontvangers text[], p_status text, p_tijdstip timestamptz
) returns void language sql set search_path = '' as $$
  insert into public.lead_mailstatus as m (mail_id, lead_id, soort, ontvanger, status, bijgewerkt)
  select p_mail, p_lead, p_soort, r.ontvanger, p_status, p_tijdstip
  from (select distinct lower(btrim(adres)) as ontvanger from unnest(p_ontvangers) as a(adres)) as r
  on conflict (mail_id, ontvanger) do update
    set status = excluded.status, bijgewerkt = excluded.bijgewerkt
    where m.lead_id = excluded.lead_id and m.soort = excluded.soort
      and (
        m.bijgewerkt < excluded.bijgewerkt
        or (m.bijgewerkt = excluded.bijgewerkt and
          array_position(array['sent', 'delivery_delayed', 'delivered', 'bounced', 'failed', 'suppressed', 'complained'], m.status)
          < array_position(array['sent', 'delivery_delayed', 'delivered', 'bounced', 'failed', 'suppressed', 'complained'], excluded.status))
      );
$$;

revoke all on function public.noteer_lead_mailstatus(uuid, uuid, text, text[], text, timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.noteer_lead_mailstatus(uuid, uuid, text, text[], text, timestamptz) to service_role;

commit;
