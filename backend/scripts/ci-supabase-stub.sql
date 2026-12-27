-- The parts of a Supabase database that backend/drizzle refers to, for trying migrations on plain
-- Postgres in CI. Never run against a real project.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
