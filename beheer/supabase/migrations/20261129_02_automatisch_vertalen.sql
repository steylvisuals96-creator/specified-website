-- Automatisch vertalen: het Engels van vacatures, artikels en teamleden staat
-- in de kolom `en` ({ velden, bron }). Bij pagina_inhoud staat op de rij
-- "en:<sleutel>" uit welke Nederlandse tekst elk veld gemaakt is.
alter table public.vacatures add column if not exists en jsonb not null default '{}'::jsonb;
alter table public.blog add column if not exists en jsonb not null default '{}'::jsonb;
alter table public.team add column if not exists en jsonb not null default '{}'::jsonb;
alter table public.pagina_inhoud add column if not exists vertaald_bron jsonb not null default '{}'::jsonb;

-- Een bewaarde vertaling is geen wijziging van de redactie: geen nieuwe
-- datum "gewijzigd" en geen regel in het logboek.
drop trigger if exists vacatures_gewijzigd on public.vacatures;
drop trigger if exists blog_gewijzigd on public.blog;
drop trigger if exists team_gewijzigd on public.team;
drop trigger if exists vacatures_log on public.vacatures;
drop trigger if exists blog_log on public.blog;
drop trigger if exists team_log on public.team;

do $$
declare t text;
begin
  foreach t in array array['vacatures', 'blog', 'team'] loop
    execute format(
      'create trigger %1$s_gewijzigd before update on public.%1$s for each row
         when ((to_jsonb(old) - ''en'') is distinct from (to_jsonb(new) - ''en''))
         execute function privaat.zet_gewijzigd()', t);
    execute format(
      'create trigger %1$s_log after insert or delete on public.%1$s for each row execute function privaat.log_wijziging()', t);
    execute format(
      'create trigger %1$s_log_wijziging after update on public.%1$s for each row
         when ((to_jsonb(old) - ''en'' - ''gewijzigd'' - ''gewijzigd_door'') is distinct from (to_jsonb(new) - ''en'' - ''gewijzigd'' - ''gewijzigd_door''))
         execute function privaat.log_wijziging()', t);
  end loop;
end $$;
