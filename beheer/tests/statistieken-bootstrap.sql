-- Aanvulling op revisies-bootstrap.sql voor de statistiekentests.
create role service_role nologin bypassrls;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
grant execute on function auth.role() to anon, authenticated, service_role;
grant usage on schema auth to service_role;
grant execute on all functions in schema auth to service_role;
-- Zoals Supabase: standaardrechten op alles in public voor de drie API-rollen; RLS en expliciete revokes doen de rest.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
