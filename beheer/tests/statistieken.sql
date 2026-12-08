-- Uitsluitend lokaal uitvoeren in een wegwerpdatabase; alles wordt teruggedraaid.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222'), ('33333333-3333-4333-8333-333333333333');
insert into public.profielen(id,naam,rol) values ('11111111-1111-4111-8111-111111111111','Sam','creator'),('22222222-2222-4222-8222-222222222222','Simon','beheerder'),('33333333-3333-4333-8333-333333333333','Redacteur','redacteur');

-- De server van het beheer (geheime sleutel) bewaart meldingen en leads van de website.
select set_config('request.jwt.claim.role','service_role',true);
set local role service_role;
select set_config('test.code_a', public.meting_code('203.0.113.5', 'Mozilla/5.0 Safari', 'specified.be'), true);
do $$ begin
  if public.meting_code('203.0.113.5', 'Mozilla/5.0 Safari', 'specified.be') <> current_setting('test.code_a') then raise exception 'Bezoekerscode niet stabiel binnen de dag'; end if;
  if length(current_setting('test.code_a')) is distinct from 64 then raise exception 'Bezoekerscode is geen sha256-hex'; end if;
  if public.meting_code('203.0.113.6', 'Mozilla/5.0 Safari', 'specified.be') = current_setting('test.code_a') then raise exception 'Ander IP geeft dezelfde code'; end if;
end $$;
reset role;
-- Een nieuwe dag: het zout van gisteren verdwijnt bij de wissel en een nieuw zout geeft een andere code.
insert into privaat.meting_zout(dag, zout) values (current_date - 3, '\x00');
select privaat.zout_wisselen();
do $$ begin
  if exists(select from privaat.meting_zout where dag < (now() at time zone 'Europe/Brussels')::date) then raise exception 'Oud zout niet gewist'; end if;
end $$;
delete from privaat.meting_zout;
select set_config('request.jwt.claim.role','service_role',true);
set local role service_role;
do $$
declare c text;
begin
  c := public.meting_code('203.0.113.5', 'Mozilla/5.0 Safari', 'specified.be');
  if c = current_setting('test.code_a') then raise exception 'Nieuw zout geeft dezelfde code'; end if;
  insert into public.meting_weergaven(pad,taal,kanaal,verwijzer,utm_source,utm_campaign,toestel,land,bezoeker)
    values ('/vacatures/plc-engineer','nl','linkedin','www.linkedin.com','linkedin','plc-engineer','mobiel','BE',c);
  insert into public.meting_weergaven(pad,taal,kanaal,toestel,bezoeker,tijd)
    values ('/contact','nl','rechtstreeks','desktop',c, now() + interval '1 minute');
  if (select kanaal from public.meting_eerste_bezoek(c)) is distinct from 'linkedin' then raise exception 'Eerste bezoek niet gevonden'; end if;
  if (select utm_campaign from public.meting_eerste_bezoek(c)) is distinct from 'plc-engineer' then raise exception 'Campagne eerste bezoek ontbreekt'; end if;
  if exists(select from public.meting_eerste_bezoek('onbekend')) then raise exception 'Onbekende code geeft een bezoek'; end if;
end $$;

insert into public.leads(soort,bron,naam,pagina,velden) values ('kandidaat','sollicitatie','Test Sollicitant','/vacatures/plc-engineer','{"Hoe ben je bij ons terechtgekomen?":"LinkedIn"}');
insert into public.leads(soort,bron,naam,extern_bron,extern_id) values ('kandidaat','handmatig','Test Bullhorn','bullhorn','BH-1');
reset role;

do $$ begin
  if (select vacature_slug from public.leads where naam='Test Sollicitant') is distinct from 'plc-engineer' then raise exception 'Vacatureslug niet uit pagina'; end if;
  if (select count(*) from public.lead_gebeurtenissen where soort='nieuw') is distinct from 2 then raise exception 'Gebeurtenis nieuw ontbreekt'; end if;
  if (select bron_stat from public.lead_gebeurtenissen g join public.leads l on l.id=g.lead_id where l.naam='Test Sollicitant') is distinct from 'website' then raise exception 'Bron website fout'; end if;
  if (select herkomst from public.lead_gebeurtenissen g join public.leads l on l.id=g.lead_id where l.naam='Test Sollicitant') is distinct from 'LinkedIn' then raise exception 'Herkomstantwoord ontbreekt'; end if;
  if (select bron_stat from public.lead_gebeurtenissen g join public.leads l on l.id=g.lead_id where l.naam='Test Bullhorn') is distinct from 'bullhorn' then raise exception 'Bron Bullhorn fout'; end if;
  if exists(select from public.lead_gebeurtenissen where to_jsonb(lead_gebeurtenissen)::text ilike '%Test Sollicitant%') then raise exception 'Naam in anonieme gebeurtenis'; end if;
end $$;

-- Een beheerder volgt op: plaatsing telt, terugzetten wist ze weer.
select set_config('request.jwt.claim.role','authenticated',true),set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true),set_config('request.jwt.claim.aal','aal2',true);
set local role authenticated;
update public.leads set fase='geplaatst' where naam='Test Sollicitant';
do $$ begin
  if (select count(*) from public.lead_gebeurtenissen where soort='geplaatst') is distinct from 1 then raise exception 'Plaatsing niet geteld'; end if;
  if (select doorlooptijd_dagen from public.lead_gebeurtenissen where soort='geplaatst') is distinct from 0 then raise exception 'Doorlooptijd fout'; end if;
end $$;
update public.leads set fase='gesprek' where naam='Test Sollicitant';
do $$ begin
  if exists(select from public.lead_gebeurtenissen where soort='geplaatst') then raise exception 'Plaatsing blijft na terugzetten'; end if;
end $$;
update public.leads set fase='geplaatst' where naam='Test Sollicitant';

-- De beheerder leest de statistieken.
do $$ begin
  if (select count(*) from public.meting_weergaven) is distinct from 2 then raise exception 'Beheerder ziet de weergaven niet'; end if;
  if (select count(*) from public.stat_reeks(current_date - 6, current_date)) is distinct from 7 then raise exception 'Reeks heeft niet 7 dagen'; end if;
  if (select sum(bezoekers) from public.stat_reeks(current_date - 6, current_date)) is distinct from 1 then raise exception 'Bezoekers per dag fout'; end if;
  if (select sum(nieuwe_leads) from public.stat_reeks(current_date - 6, current_date)) is distinct from 2 then raise exception 'Nieuwe leads per dag fout'; end if;
  if (select bezoekers from public.stat_toppen(current_date - 6, current_date, 'kanaal') where sleutel='linkedin') is distinct from 1 then raise exception 'Top kanalen fout'; end if;
  -- Een bezoeker telt bij het kanaal waarlangs hij binnenkwam, niet bij elke volgende pagina.
  if exists(select from public.stat_toppen(current_date - 6, current_date, 'kanaal') where sleutel='rechtstreeks') then raise exception 'Doorklikken telt als nieuw kanaal'; end if;
  if (select weergaven from public.stat_toppen(current_date - 6, current_date, 'kanaal') where sleutel='linkedin') is distinct from 2 then raise exception 'Weergaven per kanaal fout'; end if;
  if (select count(*) from public.stat_toppen(current_date - 6, current_date, 'pad')) is distinct from 2 then raise exception 'Top paginas fout'; end if;
  if (select gewonnen from public.stat_uitkomst(current_date - 6, current_date) where pipeline='kandidaat') is distinct from 1 then raise exception 'Uitkomst fout'; end if;
  if (select nieuw from public.stat_leads(current_date - 6, current_date, 'bron_stat') where sleutel='bullhorn') is distinct from 1 then raise exception 'Leads per bron fout'; end if;
  begin perform * from public.stat_toppen(current_date - 6, current_date, 'drop table'); raise exception 'Onbekende dimensie aanvaard'; exception when invalid_parameter_value then null; end;
  begin perform * from public.stat_leads(current_date - 6, current_date, 'naam'); raise exception 'Onbekende leaddimensie aanvaard'; exception when invalid_parameter_value then null; end;
  begin insert into public.meting_weergaven(pad,taal,kanaal,toestel,bezoeker) values ('/','nl','andere','desktop','x'); raise exception 'Beheerder kan weergave invoegen'; exception when insufficient_privilege then null; end;
  begin perform public.meting_code('1.1.1.1','ua','specified.be'); raise exception 'Beheerder kan code berekenen'; exception when insufficient_privilege then null; end;
  begin perform * from privaat.meting_zout; raise exception 'Zout leesbaar'; exception when insufficient_privilege then null; end;
end $$;

-- Zelf toegevoegd met herkomst (Task 5): de beheerder mag de kolom invullen en wijzigen.
insert into public.leads(soort,bron,naam,herkomst_handmatig) values ('bedrijf','handmatig','Test Beurs','beurs');
update public.leads set herkomst_handmatig='netwerk' where naam='Test Beurs';
do $$ begin
  if (select g.herkomst from public.lead_gebeurtenissen g join public.leads l on l.id=g.lead_id where l.naam='Test Beurs') is distinct from 'netwerk' then raise exception 'Handmatige herkomst niet geteld'; end if;
end $$;
delete from public.lead_gebeurtenissen where lead_id = (select id from public.leads where naam='Test Beurs');
delete from public.leads where naam='Test Beurs';

-- Handmatig verwijderen (Task 5): eerst de gebeurtenissen, dan de lead.
delete from public.lead_gebeurtenissen where lead_id = (select id from public.leads where naam='Test Bullhorn');
delete from public.leads where naam='Test Bullhorn';
do $$ begin
  if exists(select from public.lead_gebeurtenissen where bron_stat='bullhorn') then raise exception 'Gebeurtenis blijft na handmatig verwijderen'; end if;
end $$;
reset role;

-- De bewaarcron (geheime sleutel) verwijdert een kandidaat: de anonieme gebeurtenissen blijven.
select set_config('request.jwt.claim.role','service_role',true),set_config('request.jwt.claim.sub','',true);
set local role service_role;
delete from public.leads where naam='Test Sollicitant';
reset role;
do $$ begin
  if (select count(*) from public.lead_gebeurtenissen where lead_id is null) is distinct from 2 then raise exception 'Gebeurtenissen weg na bewaarcron'; end if;
end $$;

-- Redacteur en zonder tweestapslogin: niets.
select set_config('request.jwt.claim.role','authenticated',true),set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
set local role authenticated;
do $$ begin
  if (select count(*) from public.meting_weergaven) <> 0 or (select count(*) from public.lead_gebeurtenissen) is distinct from 0 then raise exception 'Redacteur leest statistieken'; end if;
  if (select coalesce(sum(bezoekers),0) from public.stat_reeks(current_date - 6, current_date)) is distinct from 0 then raise exception 'Redacteur leest reeks'; end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true),set_config('request.jwt.claim.aal','aal1',true);
do $$ begin
  if (select count(*) from public.meting_weergaven) is distinct from 0 then raise exception 'Zonder MFA leesbaar'; end if;
end $$;
reset role;

-- Anoniem: geen toegang.
select set_config('request.jwt.claim.role','anon',true),set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
  begin perform 1 from public.meting_weergaven; raise exception 'Anoniem leesbaar'; exception when insufficient_privilege then null; end;
  begin perform public.meting_code('1.1.1.1','ua','specified.be'); raise exception 'Anoniem kan code berekenen'; exception when insufficient_privilege then null; end;
  begin insert into public.meting_gebeurtenissen(soort,pad,bezoeker) values ('telefoon','/','x'); raise exception 'Anoniem kan invoegen'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Opruimen na 13 maanden.
insert into public.meting_weergaven(pad,taal,kanaal,toestel,bezoeker,tijd) values ('/oud','nl','andere','desktop','x', now() - interval '14 months');
select privaat.statistiek_opruimen();
do $$ begin
  if exists(select from public.meting_weergaven where pad='/oud') then raise exception 'Oude weergave niet opgeruimd'; end if;
end $$;
rollback;
select 'Statistiektests geslaagd: dagcode, eerste bezoek, leadgebeurtenissen, rollen, MFA, anoniem en opruimen' as resultaat;
