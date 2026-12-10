create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema private;
create schema extensions;
create extension pgcrypto with schema extensions;
grant usage on schema public, private to authenticated;

create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.profiles (id uuid primary key, display_name text not null);
create table public.leagues (id uuid primary key, season text not null, commissioner_id uuid not null references public.profiles(id));
create table public.league_members (id uuid primary key, league_id uuid not null references public.leagues(id), user_id uuid not null references public.profiles(id));
create table public.teams (id uuid primary key, school_name text not null unique);
create table public.drafts (id uuid primary key, league_id uuid not null references public.leagues(id), status text not null, completed_at timestamptz, created_at timestamptz not null default now());
create table public.draft_picks (id uuid primary key, draft_id uuid not null references public.drafts(id), league_member_id uuid not null references public.league_members(id), team_id uuid not null references public.teams(id));
create table public.scoring_rules (id uuid primary key, code text not null unique, points integer not null, active boolean not null, league_id uuid);
create table public.scoring_events (
  id uuid primary key default gen_random_uuid(), league_id uuid not null references public.leagues(id),
  team_id uuid not null references public.teams(id), scoring_rule_id uuid not null references public.scoring_rules(id),
  season text not null, week integer, points integer not null, event_date date not null,
  source_type text not null, source_identifier text, origin text not null,
  idempotency_key text not null unique, notes text, metadata jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id), created_at timestamptz not null default now(),
  voided_at timestamptz, voided_by uuid references public.profiles(id), void_reason text,
  league_member_id uuid references public.league_members(id), weekly_lineup_entry_id uuid,
  lineup_status_at_scoring text, counts_for_standings boolean not null default true,
  base_points integer not null, scoring_multiplier smallint not null default 1,
  captain_at_scoring boolean not null default false
);
revoke all on public.scoring_events from anon, authenticated;

create function private.test_scoring_defaults() returns trigger language plpgsql as $$
begin
  new.base_points := coalesce(new.base_points, new.points);
  new.points := new.base_points;
  new.scoring_multiplier := 1;
  new.captain_at_scoring := false;
  if new.week is null then
    new.counts_for_standings := true;
    new.lineup_status_at_scoring := 'legacy';
  end if;
  return new;
end;
$$;
create trigger scoring_defaults before insert on public.scoring_events
for each row execute function private.test_scoring_defaults();

insert into public.profiles(id, display_name) values
  ('94b95da0-ea99-40c5-8b11-21b1c0e66d2d', 'Commissioner'),
  ('00000000-0000-4000-8000-000000000002', 'Owner');
insert into public.leagues(id, season, commissioner_id) values
  ('f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b', '2026', '94b95da0-ea99-40c5-8b11-21b1c0e66d2d');
insert into public.league_members(id, league_id, user_id) values
  ('00000000-0000-4000-8000-000000000003', 'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b', '00000000-0000-4000-8000-000000000002');
insert into public.teams(id, school_name) values
  ('00000000-0000-4000-8000-000000000004', 'Test University');
insert into public.drafts(id, league_id, status, completed_at) values
  ('00000000-0000-4000-8000-000000000005', 'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b', 'complete', now());
insert into public.draft_picks(id, draft_id, league_member_id, team_id) values
  ('00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004');
insert into public.scoring_rules(id, code, points, active) values
  ('00000000-0000-4000-8000-000000000007', 'BOWL_ELIGIBLE', 5, true);
