-- De oude CMS (Payload) is verwijderd. Haar schema bevatte alleen de oude
-- kopie van de inhoud en een recruitment-CRM met testgegevens. Een export staat
-- buiten de repo. Dit is niet terug te draaien.
do $$
begin
  if exists (select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace where n.nspname = 'payload') then
    raise exception 'Er staat een extensie in schema payload, eerst verplaatsen';
  end if;
end $$;

drop schema payload cascade;
