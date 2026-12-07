-- Toestemming voor nieuws en nieuwe vacatures (marketing), per lead.
-- Alleen de website (service_role) kan toestemming zetten, met tijdstip en de
-- letterlijke zin die de bezoeker aanvinkte als bewijs. Een beheerder kan ze
-- alleen intrekken; het oorspronkelijke tijdstip en de zin blijven bewaard.

alter table public.leads
  add column marketing_toestemming boolean not null default false,
  add column marketing_toestemming_op timestamptz,
  add column marketing_tekst text check (char_length(marketing_tekst) <= 400),
  add column marketing_ingetrokken_op timestamptz;

alter table public.lead_activiteiten drop constraint lead_activiteiten_actie_check;
alter table public.lead_activiteiten add constraint lead_activiteiten_actie_check
  check (actie in ('aangemaakt', 'fase', 'eigenaar', 'opvolgen', 'notitie', 'toestemming'));

create function privaat.lead_toestemming() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.marketing_toestemming then
      if auth.uid() is not null then
        raise exception 'Toestemming komt alleen van de bezoeker zelf' using errcode = '42501';
      end if;
      new.marketing_toestemming_op := clock_timestamp();
    else
      new.marketing_toestemming_op := null;
      new.marketing_tekst := null;
    end if;
    new.marketing_ingetrokken_op := null;
    return new;
  end if;

  if new.marketing_toestemming and not old.marketing_toestemming and auth.uid() is not null then
    raise exception 'Toestemming komt alleen van de bezoeker zelf' using errcode = '42501';
  end if;
  if old.marketing_toestemming and not new.marketing_toestemming then
    new.marketing_ingetrokken_op := clock_timestamp();
  end if;
  -- Bewijs blijft ongewijzigd.
  new.marketing_toestemming_op := old.marketing_toestemming_op;
  new.marketing_tekst := old.marketing_tekst;
  return new;
end $$;

create function privaat.lead_toestemming_log() returns trigger
language plpgsql security definer set search_path = '' as $$
declare naam text;
begin
  if old.marketing_toestemming is distinct from new.marketing_toestemming then
    if auth.uid() is null then
      naam := 'Website';
    else
      select coalesce(nullif(p.naam, ''), 'Teamlid') into naam from public.profielen p where p.id = auth.uid();
    end if;
    insert into public.lead_activiteiten(lead_id, auteur_naam, actie, van, naar)
      values(new.id, coalesce(naam, 'Teamlid'), 'toestemming',
        case when old.marketing_toestemming then 'ja' else 'nee' end,
        case when new.marketing_toestemming then 'ja' else 'nee' end);
  end if;
  return null;
end $$;

create trigger leads_toestemming before insert or update on public.leads
  for each row execute function privaat.lead_toestemming();
create trigger leads_toestemming_log after update of marketing_toestemming on public.leads
  for each row execute function privaat.lead_toestemming_log();

revoke all on function privaat.lead_toestemming(), privaat.lead_toestemming_log() from public, anon, authenticated;

-- Beheerders mogen alleen de vlag zelf wijzigen (de trigger laat enkel intrekken toe).
grant update (marketing_toestemming) on public.leads to authenticated;
