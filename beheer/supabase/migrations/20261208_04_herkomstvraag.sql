-- Herstel bij 20261208_03: de website bewaart formuliervelden onder hun Nederlandse
-- label (lib/leads-doorsturen.ts), dus het antwoord op de herkomstvraag staat onder
-- "Hoe ben je bij ons terechtgekomen?", niet onder "herkomst". De trigger las de
-- verkeerde sleutel; vanaf nu leest één functie beide, met de handmatige keuze als terugval.

create function privaat.lead_herkomstvraag(p_velden jsonb, p_handmatig text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(
    nullif(left(p_velden->>'Hoe ben je bij ons terechtgekomen?', 200), ''),
    nullif(left(p_velden->>'herkomst', 200), ''),
    p_handmatig)
$$;
revoke all on function privaat.lead_herkomstvraag(jsonb, text) from public, anon, authenticated;

create or replace function privaat.lead_statistiek() returns trigger
language plpgsql security definer set search_path = '' as $$
declare afgesloten constant text[] := array['gewonnen', 'geplaatst', 'verloren', 'afgewezen'];
begin
  if tg_op = 'INSERT' then
    insert into public.lead_gebeurtenissen(lead_id, soort, dag, pipeline, bron_stat, formulier, vacature_slug, herkomst, kanaal, utm_campaign, taal)
    values (new.id, 'nieuw', privaat.brusselse_dag(new.ontstaan_op), new.soort, privaat.lead_bron_stat(new.bron, new.extern_bron),
      nullif(new.bron, 'handmatig'), new.vacature_slug, privaat.lead_herkomstvraag(new.velden, new.herkomst_handmatig),
      new.herkomst_kanaal, new.utm_campaign, new.taal);
    return null;
  end if;

  -- Bron, vacature, herkomst of datum gecorrigeerd: werkt door zolang de lead bestaat.
  if (old.bron, old.extern_bron, old.soort, old.vacature_slug, privaat.lead_herkomstvraag(old.velden, old.herkomst_handmatig), old.herkomst_kanaal, old.utm_campaign, old.taal, old.ontstaan_op)
     is distinct from
     (new.bron, new.extern_bron, new.soort, new.vacature_slug, privaat.lead_herkomstvraag(new.velden, new.herkomst_handmatig), new.herkomst_kanaal, new.utm_campaign, new.taal, new.ontstaan_op) then
    update public.lead_gebeurtenissen set
      pipeline = new.soort,
      bron_stat = privaat.lead_bron_stat(new.bron, new.extern_bron),
      formulier = nullif(new.bron, 'handmatig'),
      vacature_slug = new.vacature_slug,
      herkomst = privaat.lead_herkomstvraag(new.velden, new.herkomst_handmatig),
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
        nullif(new.bron, 'handmatig'), new.vacature_slug, privaat.lead_herkomstvraag(new.velden, new.herkomst_handmatig),
        new.herkomst_kanaal, new.utm_campaign, new.taal,
        greatest(0, privaat.brusselse_dag(now()) - privaat.brusselse_dag(new.ontstaan_op)));
    end if;
  end if;
  return null;
end $$;

-- Bestaande gebeurtenissen rechtzetten.
update public.lead_gebeurtenissen g
set herkomst = privaat.lead_herkomstvraag(l.velden, l.herkomst_handmatig)
from public.leads l
where l.id = g.lead_id and g.herkomst is distinct from privaat.lead_herkomstvraag(l.velden, l.herkomst_handmatig);

-- Leads die je zelf toevoegt krijgen een antwoord op "Hoe kwam deze lead bij ons?":
-- de beheerder mag die ene kolom invullen en wijzigen (leads heeft rechten per kolom).
grant insert (herkomst_handmatig), update (herkomst_handmatig) on public.leads to authenticated;
