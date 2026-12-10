do $$
declare
  v_manifest jsonb;
  v_hash text;
begin
  with award_facts(team_name, rule_code, event_date, evidence_url) as (
    select unnest(array[
      'Alabama','Arizona','Boise State','BYU','Clemson','Georgia','Houston','Indiana',
      'James Madison','Louisville','LSU','Memphis','Miami (FL)',
      'North Dakota State','New Mexico','North Texas','Notre Dame',
      'Oklahoma','Ole Miss','Oregon','SMU','Texas','Texas Tech',
      'Tulane','UCLA','UNLV','USC','Utah'
    ]::text[]), 'BOWL_ELIGIBLE', date '2026-12-06',
    'https://www.ncaa.com/news/football/article/2026-12-06/2026-27-college-football-bowl-game-schedule-scores-tv-channels-times'
    union all values
      ('Michigan','BOWL_ELIGIBLE',date '2026-12-06','https://mgoblue.com/news/2026/12/6/michigan-announces-change-in-football-leadership-launches-national-coaching-search-and-informs-big-ten-of-decision-to-withdraw-from-bowl-consideration'),
      ('Ohio State','BOWL_ELIGIBLE',date '2026-12-06','https://ohiostatebuckeyes.com/news/2026/12/4/football-ohio-states-victory-over-michigan-closes-2026-season'),
      ('South Florida','BOWL_ELIGIBLE',date '2026-12-06','https://www.wusf.org/text/sports/2026-12-06/usf-wont-play-in-a-bowl-game-as-the-bulls-are-stuck-on-the-bottom-of-the-postseason-pool'),
      ('TCU','NOT_BOWL_ELIGIBLE',date '2026-12-06','https://www.ncaa.com/news/football/article/2026-12-06/2026-27-college-football-bowl-game-schedule-scores-tv-channels-times'),
      ('Texas A&M','NOT_BOWL_ELIGIBLE',date '2026-12-06','https://www.ncaa.com/news/football/article/2026-12-06/2026-27-college-football-bowl-game-schedule-scores-tv-channels-times'),
      ('Georgia','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-05','https://www.secsports.com/news/2026/12/gunner-stockton-carries-no-1-georgia-to-sec-title-over-no-3-texas'),
      ('Texas','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-05','https://www.secsports.com/news/2026/12/gunner-stockton-carries-no-1-georgia-to-sec-title-over-no-3-texas'),
      ('Indiana','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-06','https://bigten.org/news/2026/12/6/indiana-wins-2026-discover-big-ten-football-championship-game-31-21.aspx'),
      ('UCLA','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-06','https://bigten.org/news/2026/12/6/indiana-wins-2026-discover-big-ten-football-championship-game-31-21.aspx'),
      ('Miami (FL)','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-05','https://theacc.com/news/2026/12/5/football-2026-acc-championship-game-notes.aspx'),
      ('Utah','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-04','https://big12sports.com/boxscore.aspx?id=7ltyipP022aUJKmSgYVs3wXi7up73ghniwD5ElWyd07J7BNseBaMQePf0fY%2F3yUPxdIjrtKcYhy%2BE2U0PjFSVu9LfyNTdqiO5jPa5WsOboixqoRSCO%2Box21TGjPcg6Ol4fbG3sOFcUI6ElGhfcsnWvTKvOpJZtQXo25NDnpu6jDuKoaMGx5Ctc%2FlYl68X%2BGi&path=football'),
      ('Texas Tech','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-04','https://big12sports.com/boxscore.aspx?id=7ltyipP022aUJKmSgYVs3wXi7up73ghniwD5ElWyd07J7BNseBaMQePf0fY%2F3yUPxdIjrtKcYhy%2BE2U0PjFSVu9LfyNTdqiO5jPa5WsOboixqoRSCO%2Box21TGjPcg6Ol4fbG3sOFcUI6ElGhfcsnWvTKvOpJZtQXo25NDnpu6jDuKoaMGx5Ctc%2FlYl68X%2BGi&path=football'),
      ('North Texas','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-06','https://theamerican.org/news/2026/12/6/utsa-wins-2026-llh-healthcare-american-football-championship-defeats-unt-39-38-in-overtime.aspx'),
      ('Boise State','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-04','https://pac-12.com/news/2026/12/5/football-boise-state-claims-pac-12-crown-punctuates-cfp-case.aspx'),
      ('New Mexico','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-05','https://themw.com/news/2026/12/5/football-champions-romeros-late-fg-lifts-unm-30-27.aspx'),
      ('North Dakota State','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-05','https://themw.com/news/2026/12/5/football-champions-romeros-late-fg-lifts-unm-30-27.aspx'),
      ('Georgia','WIN_CONFERENCE',date '2026-12-05','https://www.secsports.com/news/2026/12/gunner-stockton-carries-no-1-georgia-to-sec-title-over-no-3-texas'),
      ('Indiana','WIN_CONFERENCE',date '2026-12-06','https://bigten.org/news/2026/12/6/indiana-wins-2026-discover-big-ten-football-championship-game-31-21.aspx'),
      ('Utah','WIN_CONFERENCE',date '2026-12-04','https://big12sports.com/boxscore.aspx?id=7ltyipP022aUJKmSgYVs3wXi7up73ghniwD5ElWyd07J7BNseBaMQePf0fY%2F3yUPxdIjrtKcYhy%2BE2U0PjFSVu9LfyNTdqiO5jPa5WsOboixqoRSCO%2Box21TGjPcg6Ol4fbG3sOFcUI6ElGhfcsnWvTKvOpJZtQXo25NDnpu6jDuKoaMGx5Ctc%2FlYl68X%2BGi&path=football'),
      ('Boise State','WIN_CONFERENCE',date '2026-12-04','https://pac-12.com/news/2026/12/5/football-boise-state-claims-pac-12-crown-punctuates-cfp-case.aspx'),
      ('New Mexico','WIN_CONFERENCE',date '2026-12-05','https://themw.com/news/2026/12/5/football-champions-romeros-late-fg-lifts-unm-30-27.aspx'),
      ('Georgia','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Utah','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Notre Dame','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Texas','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Miami (FL)','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('BYU','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Indiana','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Texas Tech','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Boise State','MAKE_CFP',date '2026-12-06','https://collegefootballplayoff.com/news/2026/12/6/inside-rankings'),
      ('Utah','HEISMAN_INVITEE',date '2026-12-07','https://www.heisman.com/articles/dampier-lopez-mensah-smith-named-2026-heisman-finalists/'),
      ('Miami (FL)','HEISMAN_INVITEE',date '2026-12-07','https://www.heisman.com/articles/dampier-lopez-mensah-smith-named-2026-heisman-finalists/'),
      ('Ohio State','HEISMAN_INVITEE',date '2026-12-07','https://www.heisman.com/articles/dampier-lopez-mensah-smith-named-2026-heisman-finalists/'),
      ('Michigan','COACH_FIRED',date '2026-12-06','https://mgoblue.com/news/2026/12/6/michigan-announces-change-in-football-leadership-launches-national-coaching-search-and-informs-big-ten-of-decision-to-withdraw-from-bowl-consideration'),
      ('TCU','COACH_FIRED_BEFORE_END_OF_SEASON',date '2026-11-22','https://gofrogs.com/news/2026/11/22/tcu-football-announces-change-in-leadership')
  ),
  target_leagues as (
    select * from public.leagues
    where id in (
      'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b'::uuid,
      'f4cefefc-dc19-4ca9-b7b6-74fe6357faeb'::uuid
    ) and season = '2026'
  ),
  target_drafts as (
    select distinct on (draft.league_id) draft.*
    from public.drafts draft
    join target_leagues league on league.id = draft.league_id
    where draft.status = 'complete'
    order by draft.league_id, draft.completed_at desc nulls last, draft.created_at desc
  ),
  resolved as (
    select league.id as league_id, member.id as league_member_id,
      profile.display_name as owner_name, team.id as team_id, team.school_name,
      rule.id as scoring_rule_id, fact.rule_code, rule.points, fact.event_date,
      fact.evidence_url,
      concat('season-award:2026:', league.id, ':', team.id, ':', fact.rule_code) as idempotency_key
    from award_facts fact
    join public.teams team on team.school_name = fact.team_name
    join target_drafts draft on true
    join target_leagues league on league.id = draft.league_id
    join public.draft_picks pick on pick.draft_id = draft.id and pick.team_id = team.id
    join public.league_members member on member.id = pick.league_member_id and member.league_id = league.id
    join public.profiles profile on profile.id = member.user_id
    join public.scoring_rules rule on rule.code = fact.rule_code and rule.active
      and (rule.league_id is null or rule.league_id = league.id)
  ),
  manifest_rows as (
    select jsonb_build_object(
      'league_id', league_id,
      'league_member_id', league_member_id,
      'owner_name', owner_name,
      'team_id', team_id,
      'team_name', school_name,
      'scoring_rule_id', scoring_rule_id,
      'rule_code', rule_code,
      'points', points,
      'event_date', event_date,
      'evidence_url', evidence_url,
      'idempotency_key', idempotency_key,
      'existing_event_status', 'missing',
      'proposed_payload', jsonb_build_object(
        'league_id', league_id, 'league_member_id', league_member_id,
        'team_id', team_id, 'scoring_rule_id', scoring_rule_id,
        'season', '2026', 'week', null, 'points', points,
        'base_points', points, 'scoring_multiplier', 1,
        'captain_at_scoring', false, 'counts_for_standings', true,
        'event_date', event_date, 'source_type', 'manual',
        'source_identifier', idempotency_key, 'origin', 'manual',
        'idempotency_key', idempotency_key
      )
    ) as row_data, league_id, team_id, rule_code
    from resolved
  )
  select jsonb_agg(row_data order by league_id, team_id, rule_code)
  into v_manifest
  from manifest_rows;

  if exists (
    select 1
    from jsonb_to_recordset(v_manifest) as item(
      league_id uuid, team_id uuid, scoring_rule_id uuid, idempotency_key text
    )
    join public.scoring_events event
      on event.league_id = item.league_id
      and event.team_id = item.team_id
      and event.scoring_rule_id = item.scoring_rule_id
      and event.season = '2026'
      and event.week is null
  ) then
    raise exception 'Batch 1 already has an active or voided matching season award';
  end if;

  v_hash := private.register_season_award_batch(
    '2026-batch-1-season-awards',
    '2026',
    v_manifest,
    105,
    jsonb_build_object(
      'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b', 270,
      'f4cefefc-dc19-4ca9-b7b6-74fe6357faeb', 275
    )
  );

  raise notice 'Staged 2026 Batch 1 season-award manifest hash % without posting awards', v_hash;
end;
$$;
