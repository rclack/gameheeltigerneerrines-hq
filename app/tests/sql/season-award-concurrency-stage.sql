select private.register_season_award_batch(
  '2026-concurrency-proof',
  '2026',
  jsonb_build_array(jsonb_build_object(
    'league_id', 'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b',
    'league_member_id', '00000000-0000-4000-8000-000000000003',
    'owner_name', 'Owner',
    'team_id', '00000000-0000-4000-8000-000000000004',
    'team_name', 'Test University',
    'scoring_rule_id', '00000000-0000-4000-8000-000000000007',
    'rule_code', 'BOWL_ELIGIBLE',
    'points', 5,
    'event_date', '2026-12-06',
    'evidence_url', 'https://example.test/official-evidence',
    'idempotency_key', 'season-award:2026:f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b:00000000-0000-4000-8000-000000000004:BOWL_ELIGIBLE',
    'existing_event_status', 'missing',
    'proposed_payload', jsonb_build_object(
      'league_id', 'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b',
      'league_member_id', '00000000-0000-4000-8000-000000000003',
      'team_id', '00000000-0000-4000-8000-000000000004',
      'scoring_rule_id', '00000000-0000-4000-8000-000000000007',
      'season', '2026', 'week', null, 'points', 5, 'base_points', 5,
      'scoring_multiplier', 1, 'captain_at_scoring', false,
      'counts_for_standings', true, 'event_date', '2026-12-06',
      'source_type', 'manual',
      'source_identifier', 'season-award:2026:f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b:00000000-0000-4000-8000-000000000004:BOWL_ELIGIBLE',
      'origin', 'manual',
      'idempotency_key', 'season-award:2026:f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b:00000000-0000-4000-8000-000000000004:BOWL_ELIGIBLE'
    )
  )),
  1,
  jsonb_build_object('f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b', 5)
);
