create table private.season_award_batch_definitions (
  batch_key text primary key check (char_length(trim(batch_key)) between 8 and 120),
  season text not null check (season ~ '^[0-9]{4}$'),
  manifest jsonb not null check (jsonb_typeof(manifest) = 'array'),
  manifest_hash text not null unique check (manifest_hash ~ '^[0-9a-f]{64}$'),
  expected_candidate_count integer not null check (expected_candidate_count > 0),
  expected_league_totals jsonb not null check (jsonb_typeof(expected_league_totals) = 'object'),
  registered_at timestamptz not null default clock_timestamp(),
  registered_by uuid references public.profiles(id) on delete set null,
  executed_at timestamptz,
  executed_by uuid references public.profiles(id) on delete set null,
  execution_result jsonb,
  constraint season_award_batch_execution_consistent check (
    (executed_at is null and executed_by is null and execution_result is null)
    or (executed_at is not null and executed_by is not null and execution_result is not null)
  )
);

create table private.season_award_batch_executions (
  id uuid primary key default gen_random_uuid(),
  batch_key text not null references private.season_award_batch_definitions(batch_key) on delete restrict,
  manifest_hash text not null,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  inserted_count integer not null check (inserted_count >= 0),
  replay boolean not null,
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  completed_at timestamptz not null default clock_timestamp()
);

create index season_award_batch_executions_batch_idx
  on private.season_award_batch_executions (batch_key, completed_at desc);

revoke all on table private.season_award_batch_definitions from public, anon, authenticated;
revoke all on table private.season_award_batch_executions from public, anon, authenticated;

create function private.register_season_award_batch(
  target_batch_key text,
  target_season text,
  target_manifest jsonb,
  target_expected_candidate_count integer,
  target_expected_league_totals jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_manifest_hash text;
  v_existing private.season_award_batch_definitions;
  v_actual_count integer;
  v_actual_totals jsonb;
begin
  if target_season <> '2026' then
    raise exception 'Only the explicitly approved 2026 season is supported' using errcode = '22023';
  end if;
  if jsonb_typeof(target_manifest) <> 'array' or jsonb_array_length(target_manifest) = 0 then
    raise exception 'Season-award manifest must be a non-empty array' using errcode = '22023';
  end if;

  v_actual_count := jsonb_array_length(target_manifest);
  select coalesce(jsonb_object_agg(league_id::text, league_points order by league_id::text), '{}'::jsonb)
  into v_actual_totals
  from (
    select item.league_id, sum(item.points)::integer as league_points
    from jsonb_to_recordset(target_manifest) as item(league_id uuid, points integer)
    group by item.league_id
  ) totals;

  if v_actual_count <> target_expected_candidate_count then
    raise exception 'Season-award manifest count does not match the approved oracle' using errcode = '22023';
  end if;
  if v_actual_totals <> target_expected_league_totals then
    raise exception 'Season-award manifest totals do not match the approved oracle' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_to_recordset(target_manifest) as item(idempotency_key text))
     <> (select count(distinct item.idempotency_key) from jsonb_to_recordset(target_manifest) as item(idempotency_key text)) then
    raise exception 'Season-award manifest contains duplicate idempotency keys' using errcode = '22023';
  end if;

  v_manifest_hash := encode(extensions.digest(convert_to(target_manifest::text, 'UTF8'), 'sha256'), 'hex');
  select * into v_existing from private.season_award_batch_definitions where batch_key = target_batch_key;
  if v_existing.batch_key is not null then
    if v_existing.manifest_hash <> v_manifest_hash or v_existing.manifest <> target_manifest then
      raise exception 'A changed manifest requires a new reviewed batch identity' using errcode = '22023';
    end if;
    return v_existing.manifest_hash;
  end if;

  insert into private.season_award_batch_definitions (
    batch_key, season, manifest, manifest_hash, expected_candidate_count,
    expected_league_totals, registered_by
  ) values (
    trim(target_batch_key), target_season, target_manifest, v_manifest_hash,
    target_expected_candidate_count, target_expected_league_totals, auth.uid()
  );
  return v_manifest_hash;
end;
$$;

create function private.post_approved_season_award_batch(
  target_batch_key text,
  target_manifest_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch private.season_award_batch_definitions;
  v_caller uuid := auth.uid();
  v_inserted integer := 0;
  v_expected_found integer;
  v_result jsonb;
begin
  if v_caller is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_batch_key, 2026));
  select * into v_batch
  from private.season_award_batch_definitions
  where batch_key = target_batch_key
  for update;

  if v_batch.batch_key is null then
    raise exception 'Approved season-award batch was not found' using errcode = '22023';
  end if;
  if v_batch.manifest_hash <> lower(trim(target_manifest_hash)) then
    raise exception 'Manifest hash does not match the reviewed batch' using errcode = '22023';
  end if;
  if v_batch.season <> '2026' then
    raise exception 'Wrong season for approved season-award posting' using errcode = '22023';
  end if;

  if exists (
    select 1
    from (
      select distinct item.league_id
      from jsonb_to_recordset(v_batch.manifest) as item(league_id uuid)
    ) requested
    left join public.leagues league on league.id = requested.league_id
    where league.id is null or league.season <> v_batch.season or league.commissioner_id <> v_caller
  ) then
    raise exception 'Caller is not commissioner of every league in the approved batch' using errcode = '42501';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(v_batch.manifest) as item(
      league_id uuid, league_member_id uuid, team_id uuid, scoring_rule_id uuid,
      rule_code text, points integer, event_date date, evidence_url text,
      idempotency_key text, proposed_payload jsonb
    )
    left join public.leagues league on league.id = item.league_id
    left join public.league_members member
      on member.id = item.league_member_id and member.league_id = item.league_id
    left join public.scoring_rules rule
      on rule.id = item.scoring_rule_id and rule.code = item.rule_code
      and rule.active and (rule.league_id is null or rule.league_id = item.league_id)
    where league.id is null
      or league.season <> v_batch.season
      or member.id is null
      or rule.id is null
      or rule.points <> item.points
      or item.evidence_url !~ '^https://'
      or item.idempotency_key <> concat('season-award:', v_batch.season, ':', item.league_id, ':', item.team_id, ':', item.rule_code)
      or item.proposed_payload <> jsonb_build_object(
        'league_id', item.league_id, 'league_member_id', item.league_member_id,
        'team_id', item.team_id, 'scoring_rule_id', item.scoring_rule_id,
        'season', v_batch.season, 'week', null, 'points', item.points,
        'base_points', item.points, 'scoring_multiplier', 1,
        'captain_at_scoring', false, 'counts_for_standings', true,
        'event_date', item.event_date, 'source_type', 'manual',
        'source_identifier', item.idempotency_key, 'origin', 'manual',
        'idempotency_key', item.idempotency_key
      )
      or not exists (
        select 1
        from public.drafts draft
        join public.draft_picks pick on pick.draft_id = draft.id
        where draft.league_id = item.league_id
          and draft.status = 'complete'
          and pick.team_id = item.team_id
          and pick.league_member_id = item.league_member_id
      )
  ) then
    raise exception 'Approved manifest no longer matches scoring, ownership, or payload authority' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(v_batch.manifest) as item(
      league_id uuid, team_id uuid, scoring_rule_id uuid, idempotency_key text
    )
    join public.scoring_events event
      on event.league_id = item.league_id
      and event.team_id = item.team_id
      and event.scoring_rule_id = item.scoring_rule_id
      and event.season = v_batch.season
      and event.week is null
      and event.voided_at is null
      and event.idempotency_key <> item.idempotency_key
  ) then
    raise exception 'A conflicting active season award already exists' using errcode = '23505';
  end if;

  if v_batch.executed_at is null then
    insert into public.scoring_events (
      league_id, league_member_id, team_id, scoring_rule_id, season, week,
      points, base_points, scoring_multiplier, captain_at_scoring,
      counts_for_standings, event_date, source_type, source_identifier,
      origin, idempotency_key, notes, metadata, created_by
    )
    select item.league_id, item.league_member_id, item.team_id, item.scoring_rule_id,
      v_batch.season, null, item.points, item.points, 1, false, true,
      item.event_date, 'manual', item.idempotency_key, 'manual', item.idempotency_key,
      concat('2026 season award: ', item.rule_code),
      jsonb_build_object(
        'kind', 'season_award', 'batch_key', v_batch.batch_key,
        'manifest_hash', v_batch.manifest_hash, 'rule_code', item.rule_code,
        'evidence_url', item.evidence_url, 'league_member_id', item.league_member_id
      ),
      v_caller
    from jsonb_to_recordset(v_batch.manifest) as item(
      league_id uuid, league_member_id uuid, team_id uuid, scoring_rule_id uuid,
      rule_code text, points integer, event_date date, evidence_url text,
      idempotency_key text, proposed_payload jsonb
    )
    on conflict (idempotency_key) do nothing;
    get diagnostics v_inserted = row_count;
  end if;

  select count(*)::integer into v_expected_found
  from jsonb_to_recordset(v_batch.manifest) as item(
    league_id uuid, league_member_id uuid, team_id uuid, scoring_rule_id uuid,
    rule_code text, points integer, event_date date, evidence_url text,
    idempotency_key text
  )
  join public.scoring_events event
    on event.idempotency_key = item.idempotency_key
    and event.league_id = item.league_id
    and event.league_member_id = item.league_member_id
    and event.team_id = item.team_id
    and event.scoring_rule_id = item.scoring_rule_id
    and event.season = v_batch.season
    and event.week is null
    and event.points = item.points
    and event.base_points = item.points
    and event.scoring_multiplier = 1
    and event.captain_at_scoring = false
    and event.counts_for_standings = true
    and event.event_date = item.event_date
    and event.source_type = 'manual'
    and event.source_identifier = item.idempotency_key
    and event.voided_at is null;

  if v_expected_found <> v_batch.expected_candidate_count then
    raise exception 'Atomic season-award posting did not produce the complete approved ledger' using errcode = 'P0001';
  end if;
  if v_batch.executed_at is null and v_inserted <> v_batch.expected_candidate_count then
    raise exception 'Initial season-award posting was not an all-new complete batch' using errcode = 'P0001';
  end if;

  v_result := jsonb_build_object(
    'ok', true,
    'batch_key', v_batch.batch_key,
    'manifest_hash', v_batch.manifest_hash,
    'candidate_count', v_batch.expected_candidate_count,
    'inserted_count', v_inserted,
    'replay', v_batch.executed_at is not null,
    'league_totals', v_batch.expected_league_totals
  );

  if v_batch.executed_at is null then
    update private.season_award_batch_definitions
    set executed_at = clock_timestamp(), executed_by = v_caller, execution_result = v_result
    where batch_key = v_batch.batch_key;
  end if;

  insert into private.season_award_batch_executions (
    batch_key, manifest_hash, requested_by, inserted_count, replay, result
  ) values (
    v_batch.batch_key, v_batch.manifest_hash, v_caller, v_inserted,
    v_batch.executed_at is not null, v_result
  );
  return v_result;
end;
$$;

create function public.post_approved_season_award_batch(
  target_batch_key text,
  target_manifest_hash text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.post_approved_season_award_batch(target_batch_key, target_manifest_hash);
$$;

create or replace function public.void_manual_scoring_event(target_event_id uuid, target_reason text)
returns public.scoring_events
language plpgsql
security definer
set search_path = ''
as $$
declare
  voided_event public.scoring_events;
begin
  if char_length(trim(coalesce(target_reason, ''))) < 2 then
    raise exception 'A void reason is required' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.scoring_events event
    where event.id = target_event_id and event.metadata->>'kind' = 'season_award'
  ) then
    raise exception 'Season awards require the dedicated correction path and a newly approved replacement batch' using errcode = '22023';
  end if;

  update public.scoring_events event
  set voided_at = now(), voided_by = auth.uid(), void_reason = trim(target_reason)
  from public.leagues league
  where event.id = target_event_id
    and event.league_id = league.id
    and league.commissioner_id = auth.uid()
    and event.source_type = 'manual'
    and event.voided_at is null
  returning event.* into voided_event;

  if voided_event.id is null then
    raise exception 'Manual event not found or access denied' using errcode = '42501';
  end if;
  return voided_event;
end;
$$;

create function private.void_season_award_event(target_event_id uuid, target_reason text)
returns public.scoring_events
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.scoring_events;
begin
  if char_length(trim(coalesce(target_reason, ''))) < 2 then
    raise exception 'A void reason is required' using errcode = '22023';
  end if;
  update public.scoring_events event
  set voided_at = clock_timestamp(), voided_by = auth.uid(), void_reason = trim(target_reason),
      idempotency_key = event.idempotency_key || ':void:' || event.id::text
  from public.leagues league
  where event.id = target_event_id
    and event.league_id = league.id
    and league.commissioner_id = auth.uid()
    and event.source_type = 'manual'
    and event.metadata->>'kind' = 'season_award'
    and event.voided_at is null
  returning event.* into v_event;
  if v_event.id is null then
    raise exception 'Season award not found or access denied' using errcode = '42501';
  end if;
  return v_event;
end;
$$;

create function public.void_season_award_event(target_event_id uuid, target_reason text)
returns public.scoring_events
language sql
security invoker
set search_path = ''
as $$
  select private.void_season_award_event(target_event_id, target_reason);
$$;

revoke all on function private.register_season_award_batch(text, text, jsonb, integer, jsonb) from public, anon, authenticated;
revoke all on function private.post_approved_season_award_batch(text, text) from public, anon;
revoke all on function private.void_season_award_event(uuid, text) from public, anon;
grant execute on function private.register_season_award_batch(text, text, jsonb, integer, jsonb) to service_role;
grant execute on function private.post_approved_season_award_batch(text, text) to authenticated;
grant execute on function private.void_season_award_event(uuid, text) to authenticated;

revoke all on function public.post_approved_season_award_batch(text, text) from public, anon;
revoke all on function public.void_season_award_event(uuid, text) from public, anon;
grant execute on function public.post_approved_season_award_batch(text, text) to authenticated;
grant execute on function public.void_season_award_event(uuid, text) to authenticated;
