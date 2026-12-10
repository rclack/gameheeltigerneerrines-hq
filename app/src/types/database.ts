export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          favorite_team_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          favorite_team_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          favorite_team_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      leagues: {
        Row: {
          id: string;
          name: string;
          season: string;
          commissioner_id: string;
          owner_count: number;
          teams_per_owner: number;
          starters_per_week: number | null;
          lineups_enabled_from_week: number | null;
          captain_uses_per_team: number | null;
          captain_usage_policy: "optional" | "required";
          captain_enabled_from_week: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          season: string;
          commissioner_id: string;
          owner_count: number;
          teams_per_owner: number;
          starters_per_week?: number | null;
          lineups_enabled_from_week?: number | null;
          captain_uses_per_team?: number | null;
          captain_usage_policy?: "optional" | "required";
          captain_enabled_from_week?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          season?: string;
          commissioner_id?: string;
          owner_count?: number;
          teams_per_owner?: number;
          starters_per_week?: number | null;
          lineups_enabled_from_week?: number | null;
          captain_uses_per_team?: number | null;
          captain_usage_policy?: "optional" | "required";
          captain_enabled_from_week?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      league_members: {
        Row: {
          id: string;
          league_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["league_member_role"];
          team_name: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          league_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["league_member_role"];
          team_name?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          league_id?: string;
          user_id?: string;
          role?: Database["public"]["Enums"]["league_member_role"];
          team_name?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      league_invitations: {
        Row: {
          id: string;
          league_id: string;
          invited_email: string;
          invited_by: string;
          status: Database["public"]["Enums"]["league_invitation_status"];
          invitation_token: string;
          expires_at: string;
          accepted_by: string | null;
          accepted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          league_id: string;
          invited_email: string;
          invited_by: string;
          status?: Database["public"]["Enums"]["league_invitation_status"];
          invitation_token?: string;
          expires_at?: string;
          accepted_by?: string | null;
          accepted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          league_id?: string;
          invited_email?: string;
          invited_by?: string;
          status?: Database["public"]["Enums"]["league_invitation_status"];
          invitation_token?: string;
          expires_at?: string;
          accepted_by?: string | null;
          accepted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      league_creation_requests: {
        Row: { id: string; requester_id: string; requester_email: string; proposed_name: string; season: string; owner_count: number; teams_per_owner: number; roster_rules: Json; status: Database["public"]["Enums"]["league_creation_request_status"]; expires_at: string; approved_league_id: string | null; decided_at: string | null; decided_by: string | null; notification_status: "pending" | "sent" | "failed"; notification_version: number; notification_sent_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; requester_id: string; requester_email: string; proposed_name: string; season: string; owner_count: number; teams_per_owner: number; roster_rules?: Json; status?: Database["public"]["Enums"]["league_creation_request_status"]; expires_at: string; approved_league_id?: string | null; decided_at?: string | null; decided_by?: string | null; notification_status?: "pending" | "sent" | "failed"; notification_version?: number; notification_sent_at?: string | null; created_at?: string; updated_at?: string };
        Update: { requester_email?: string; proposed_name?: string; season?: string; owner_count?: number; teams_per_owner?: number; roster_rules?: Json; status?: Database["public"]["Enums"]["league_creation_request_status"]; expires_at?: string; approved_league_id?: string | null; decided_at?: string | null; decided_by?: string | null; notification_status?: "pending" | "sent" | "failed"; notification_version?: number; notification_sent_at?: string | null; updated_at?: string };
        Relationships: [];
      };
      teams: {
        Row: { id: string; school_name: string; short_name: string; abbreviation: string; conference: string; logo_url: string | null; primary_color: string | null; secondary_color: string | null; active: boolean; created_at: string };
        Insert: { id?: string; school_name: string; short_name: string; abbreviation: string; conference: string; logo_url?: string | null; primary_color?: string | null; secondary_color?: string | null; active?: boolean; created_at?: string };
        Update: { id?: string; school_name?: string; short_name?: string; abbreviation?: string; conference?: string; logo_url?: string | null; primary_color?: string | null; secondary_color?: string | null; active?: boolean; created_at?: string };
        Relationships: [];
      };
      drafts: {
        Row: { id: string; league_id: string; status: Database["public"]["Enums"]["draft_status"]; current_round: number; current_pick: number; started_at: string | null; completed_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; league_id: string; status?: Database["public"]["Enums"]["draft_status"]; current_round?: number; current_pick?: number; started_at?: string | null; completed_at?: string | null; created_at?: string; updated_at?: string };
        Update: { id?: string; league_id?: string; status?: Database["public"]["Enums"]["draft_status"]; current_round?: number; current_pick?: number; started_at?: string | null; completed_at?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      draft_slots: {
        Row: { id: string; draft_id: string; league_member_id: string; draft_position: number; created_at: string };
        Insert: { id?: string; draft_id: string; league_member_id: string; draft_position: number; created_at?: string };
        Update: { id?: string; draft_id?: string; league_member_id?: string; draft_position?: number; created_at?: string };
        Relationships: [];
      };
      draft_picks: {
        Row: { id: string; draft_id: string; league_member_id: string; team_id: string; roster_slot_id: string | null; round_number: number; pick_number: number; overall_pick: number; created_at: string };
        Insert: { id?: string; draft_id: string; league_member_id: string; team_id: string; roster_slot_id?: string | null; round_number: number; pick_number: number; overall_pick: number; created_at?: string };
        Update: { id?: string; draft_id?: string; league_member_id?: string; team_id?: string; roster_slot_id?: string | null; round_number?: number; pick_number?: number; overall_pick?: number; created_at?: string };
        Relationships: [];
      };
      league_draft_roster_slots: {
        Row: { id: string; league_id: string; slot_position: number; label: string; unrestricted: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; league_id: string; slot_position: number; label: string; unrestricted?: boolean; created_at?: string; updated_at?: string };
        Update: { id?: string; league_id?: string; slot_position?: number; label?: string; unrestricted?: boolean; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      league_draft_roster_slot_criteria: {
        Row: { id: string; roster_slot_id: string; dimension: "conference" | "classification"; value: string; created_at: string };
        Insert: { id?: string; roster_slot_id: string; dimension: "conference" | "classification"; value: string; created_at?: string };
        Update: { id?: string; roster_slot_id?: string; dimension?: "conference" | "classification"; value?: string; created_at?: string };
        Relationships: [];
      };
      team_draft_rule_memberships: {
        Row: { id: string; season: string; team_id: string; dimension: "conference" | "classification"; value: string; note: string; created_at: string };
        Insert: { id?: string; season: string; team_id: string; dimension: "conference" | "classification"; value: string; note: string; created_at?: string };
        Update: { id?: string; season?: string; team_id?: string; dimension?: "conference" | "classification"; value?: string; note?: string; created_at?: string };
        Relationships: [];
      };
      draft_queue_items: {
        Row: { id: string; draft_id: string; league_member_id: string; team_id: string; queue_position: number; created_at: string; updated_at: string };
        Insert: { id?: string; draft_id: string; league_member_id: string; team_id: string; queue_position: number; created_at?: string; updated_at?: string };
        Update: { id?: string; draft_id?: string; league_member_id?: string; team_id?: string; queue_position?: number; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      scoring_rules: {
        Row: { id: string; league_id: string | null; code: string; display_name: string; description: string; category: string; points: number; active: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; league_id?: string | null; code: string; display_name: string; description: string; category: string; points: number; active?: boolean; created_at?: string; updated_at?: string };
        Update: { id?: string; league_id?: string | null; code?: string; display_name?: string; description?: string; category?: string; points?: number; active?: boolean; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      conference_classifications: {
        Row: { id: string; season: string; conference: string; classification: string; created_at: string; updated_at: string };
        Insert: { id?: string; season: string; conference: string; classification: string; created_at?: string; updated_at?: string };
        Update: { id?: string; season?: string; conference?: string; classification?: string; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      cfb_games: {
        Row: { id: string; league_id: string; external_id: string | null; external_provider: string | null; data_source: string; provider_payload_hash: string | null; provider_synced_at: string | null; manual_override: boolean; season: string; provider_week: number | null; week: number; game_date: string; start_at: string | null; home_team_id: string | null; away_team_id: string | null; home_external_opponent_id: string | null; away_external_opponent_id: string | null; home_score: number | null; away_score: number | null; status: string; neutral_site: boolean; postseason: boolean; scoring_fingerprint: string | null; scored_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; league_id: string; external_id?: string | null; external_provider?: string | null; data_source?: string; provider_payload_hash?: string | null; provider_synced_at?: string | null; manual_override?: boolean; season: string; provider_week?: number | null; week: number; game_date: string; start_at?: string | null; home_team_id?: string | null; away_team_id?: string | null; home_external_opponent_id?: string | null; away_external_opponent_id?: string | null; home_score?: number | null; away_score?: number | null; status?: string; neutral_site?: boolean; postseason?: boolean; scoring_fingerprint?: string | null; scored_at?: string | null; created_at?: string; updated_at?: string };
        Update: { id?: string; league_id?: string; external_id?: string | null; external_provider?: string | null; data_source?: string; provider_payload_hash?: string | null; provider_synced_at?: string | null; manual_override?: boolean; season?: string; provider_week?: number | null; week?: number; game_date?: string; start_at?: string | null; home_team_id?: string | null; away_team_id?: string | null; home_external_opponent_id?: string | null; away_external_opponent_id?: string | null; home_score?: number | null; away_score?: number | null; status?: string; neutral_site?: boolean; postseason?: boolean; scoring_fingerprint?: string | null; scored_at?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      external_opponents: {
        Row: { id: string; provider: string; external_id: string; display_name: string; classification: "fcs" | "other"; created_at: string; updated_at: string };
        Insert: { id?: string; provider: string; external_id: string; display_name: string; classification: "fcs" | "other"; created_at?: string; updated_at?: string };
        Update: { id?: string; provider?: string; external_id?: string; display_name?: string; classification?: "fcs" | "other"; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      external_team_mappings: {
        Row: { id: string; provider: string; team_id: string; external_team_id: string; external_name: string; created_at: string; updated_at: string };
        Insert: { id?: string; provider: string; team_id: string; external_team_id: string; external_name: string; created_at?: string; updated_at?: string };
        Update: { id?: string; provider?: string; team_id?: string; external_team_id?: string; external_name?: string; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      external_sync_runs: {
        Row: { id: string; league_id: string; provider: string; sync_type: string; season: string; started_at: string; completed_at: string | null; status: string; fetched_count: number; created_count: number; updated_count: number; unchanged_count: number; skipped_count: number; error_count: number; summary: Json; initiated_by: string | null };
        Insert: { id?: string; league_id: string; provider: string; sync_type: string; season: string; started_at?: string; completed_at?: string | null; status?: string; fetched_count?: number; created_count?: number; updated_count?: number; unchanged_count?: number; skipped_count?: number; error_count?: number; summary?: Json; initiated_by?: string | null };
        Update: { id?: string; league_id?: string; provider?: string; sync_type?: string; season?: string; started_at?: string; completed_at?: string | null; status?: string; fetched_count?: number; created_count?: number; updated_count?: number; unchanged_count?: number; skipped_count?: number; error_count?: number; summary?: Json; initiated_by?: string | null };
        Relationships: [];
      };
      team_ranking_snapshots: {
        Row: { id: string; league_id: string; game_id: string | null; team_id: string; season: string; provider_week: number | null; week: number; ranking_source: string; rank: number | null; captured_at: string; created_at: string };
        Insert: { id?: string; league_id: string; game_id?: string | null; team_id: string; season: string; provider_week?: number | null; week: number; ranking_source: string; rank?: number | null; captured_at?: string; created_at?: string };
        Update: { id?: string; league_id?: string; game_id?: string | null; team_id?: string; season?: string; provider_week?: number | null; week?: number; ranking_source?: string; rank?: number | null; captured_at?: string; created_at?: string };
        Relationships: [];
      };
      scoring_events: {
        Row: { id: string; league_id: string; team_id: string; scoring_rule_id: string; season: string; week: number | null; points: number; base_points: number; scoring_multiplier: 1 | 2; captain_at_scoring: boolean; event_date: string; source_type: string; source_identifier: string | null; origin: string; idempotency_key: string; notes: string | null; metadata: Json; created_by: string | null; created_at: string; voided_at: string | null; voided_by: string | null; void_reason: string | null; league_member_id: string | null; weekly_lineup_entry_id: string | null; lineup_status_at_scoring: "starter" | "bench" | "no_game" | "legacy" | null; counts_for_standings: boolean };
        Insert: { id?: string; league_id: string; team_id: string; scoring_rule_id: string; season: string; week?: number | null; points: number; base_points?: number; scoring_multiplier?: 1 | 2; captain_at_scoring?: boolean; event_date: string; source_type: string; source_identifier?: string | null; origin: string; idempotency_key: string; notes?: string | null; metadata?: Json; created_by?: string | null; created_at?: string; voided_at?: string | null; voided_by?: string | null; void_reason?: string | null; league_member_id?: string | null; weekly_lineup_entry_id?: string | null; lineup_status_at_scoring?: "starter" | "bench" | "no_game" | "legacy" | null; counts_for_standings?: boolean };
        Update: { id?: string; league_id?: string; team_id?: string; scoring_rule_id?: string; season?: string; week?: number | null; points?: number; base_points?: number; scoring_multiplier?: 1 | 2; captain_at_scoring?: boolean; event_date?: string; source_type?: string; source_identifier?: string | null; origin?: string; idempotency_key?: string; notes?: string | null; metadata?: Json; created_by?: string | null; created_at?: string; voided_at?: string | null; voided_by?: string | null; void_reason?: string | null; league_member_id?: string | null; weekly_lineup_entry_id?: string | null; lineup_status_at_scoring?: "starter" | "bench" | "no_game" | "legacy" | null; counts_for_standings?: boolean };
        Relationships: [];
      };
      weekly_lineups: {
        Row: { id: string; league_id: string; league_member_id: string; season: string; week: number; starters_limit_snapshot: number; materialization_version: number; materialized_at: string; created_at: string; updated_at: string };
        Insert: { id?: string; league_id: string; league_member_id: string; season: string; week: number; starters_limit_snapshot: number; materialization_version?: number; materialized_at?: string; created_at?: string; updated_at?: string };
        Update: { starters_limit_snapshot?: number; materialization_version?: number; materialized_at?: string; updated_at?: string };
        Relationships: [];
      };
      weekly_lineup_entries: {
        Row: { id: string; weekly_lineup_id: string; draft_pick_id: string; team_id: string; game_id: string | null; status: "starter" | "bench" | "no_game"; selection_source: "week0_auto" | "week1_auto" | "carry_forward" | "bye_replacement" | "owner" | "commissioner"; kickoff_at_snapshot: string | null; lock_at: string | null; locked_at: string | null; is_captain: boolean; captain_selected_at: string | null; captain_locked_at: string | null; captain_selection_source: "owner" | "commissioner" | null; created_at: string; updated_at: string };
        Insert: { id?: string; weekly_lineup_id: string; draft_pick_id: string; team_id: string; game_id?: string | null; status: "starter" | "bench" | "no_game"; selection_source: "week0_auto" | "week1_auto" | "carry_forward" | "bye_replacement" | "owner" | "commissioner"; kickoff_at_snapshot?: string | null; lock_at?: string | null; locked_at?: string | null; is_captain?: boolean; captain_selected_at?: string | null; captain_locked_at?: string | null; captain_selection_source?: "owner" | "commissioner" | null; created_at?: string; updated_at?: string };
        Update: { status?: "starter" | "bench" | "no_game"; selection_source?: "week0_auto" | "week1_auto" | "carry_forward" | "bye_replacement" | "owner" | "commissioner"; game_id?: string | null; kickoff_at_snapshot?: string | null; lock_at?: string | null; locked_at?: string | null; is_captain?: boolean; captain_selected_at?: string | null; captain_locked_at?: string | null; captain_selection_source?: "owner" | "commissioner" | null; updated_at?: string };
        Relationships: [];
      };
      weekly_lineup_changes: {
        Row: { id: string; weekly_lineup_entry_id: string; from_status: "starter" | "bench" | "no_game" | null; to_status: "starter" | "bench" | "no_game"; change_source: "materialization" | "schedule" | "owner" | "commissioner"; reason: string | null; actor_id: string | null; request_key: string; kickoff_at_snapshot: string | null; changed_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      weekly_captain_changes: {
        Row: { id: string; weekly_lineup_id: string; from_weekly_lineup_entry_id: string | null; to_weekly_lineup_entry_id: string | null; action: "select" | "change" | "clear" | "lock" | "commissioner_correct" | "schedule_clear"; change_source: "owner" | "commissioner" | "schedule" | "scoring"; reason: string | null; actor_id: string | null; request_key: string; kickoff_at_snapshot: string | null; changed_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      live_scoreboard_games: {
        Row: { provider: "cfbd"; provider_game_id: string; start_at: string; status: "scheduled" | "in_progress" | "completed"; period: number | null; clock: string | null; situation: string | null; possession: string | null; last_play: string | null; home_external_team_id: string; home_name: string; home_score: number | null; home_win_probability: number | null; away_external_team_id: string; away_name: string; away_score: number | null; away_win_probability: number | null; state_fingerprint: string; fetched_at: string; changed_at: string; first_seen_at: string; first_in_progress_at: string | null; first_completed_at: string | null };
        Insert: never; Update: never; Relationships: [];
      };
      live_scoreboard_snapshots: {
        Row: { id: number; provider: "cfbd"; provider_game_id: string; status: "scheduled" | "in_progress" | "completed"; period: number | null; clock: string | null; situation: string | null; possession: string | null; last_play: string | null; home_score: number | null; home_win_probability: number | null; away_score: number | null; away_win_probability: number | null; state_fingerprint: string; fetched_at: string; created_at: string };
        Insert: never; Update: never; Relationships: [];
      };
      live_scoreboard_poll_runs: {
        Row: { id: string; provider: "cfbd"; trigger_type: "manual" | "scheduled"; league_ids: string[]; lease_token: string; started_at: string; completed_at: string | null; status: "running" | "succeeded" | "failed"; provider_calls: number; scoreboard_calls: number; info_calls: number; provider_game_count: number; relevant_game_count: number; canonical_game_count: number; drafted_relevant_game_count: number; drafted_live_game_count: number; changed_game_count: number; unchanged_game_count: number; unmatched_game_count: number; quota_tier: string | null; quota_monthly_limit: number | null; quota_used: number | null; quota_remaining: number | null; quota_checked_at: string | null; error_category: string | null; error_message: string | null };
        Insert: never; Update: never; Relationships: [];
      };
      league_chaos_settings: {
        Row: { league_id: string; enabled: boolean; retention_months: number; last_success_at: string | null; last_observation_at: string | null; last_observation_key: string | null; consecutive_failures: number; last_error_category: string | null; updated_at: string };
        Insert: { league_id: string; enabled?: boolean; retention_months?: number; last_success_at?: string | null; last_observation_at?: string | null; last_observation_key?: string | null; consecutive_failures?: number; last_error_category?: string | null; updated_at?: string };
        Update: { enabled?: boolean; retention_months?: number; last_success_at?: string | null; last_observation_at?: string | null; last_observation_key?: string | null; consecutive_failures?: number; last_error_category?: string | null; updated_at?: string };
        Relationships: [];
      };
      league_chaos_events: {
        Row: { event_key: string; episode_id: string; league_id: string; season: string; week: number; event_type: string; severity: string; lifecycle_state: "active" | "suspended" | "resolved"; state_fingerprint: string; source_identity: Json; facts: Json; reason_codes: string[]; game_id: string | null; provider_game_id: string | null; team_id: string | null; league_member_id: string | null; opponent_team_id: string | null; opponent_league_member_id: string | null; first_observed_at: string; last_observed_at: string; last_changed_at: string; resolved_at: string | null; resolution_reason: string | null; last_processed_observation_key: string; transition_sequence: number; created_at: string; updated_at: string };
        Insert: never; Update: never; Relationships: [];
      };
      league_chaos_transitions: {
        Row: { id: string; transition_identity: string; event_key: string; episode_id: string; league_id: string; season: string; week: number; sequence: number; transition_type: string; old_lifecycle_state: string | null; new_lifecycle_state: string; old_severity: string | null; new_severity: string; state_fingerprint: string; event_type: string; game_id: string | null; team_id: string | null; league_member_id: string | null; facts: Json; reason_codes: string[]; source_observation: Json; resolution_reason: string | null; observed_at: string; created_at: string };
        Insert: never; Update: never; Relationships: [];
      };
      league_chaos_reconciliation_runs: {
        Row: { id: string; league_id: string; observation_key: string; trigger_type: string; authority_state: string; observed_at: string; started_at: string; completed_at: string; status: string; candidates_evaluated: number; transitions_inserted: number; duplicate_observations: number; episodes_created: number; episodes_suspended: number; episodes_resumed: number; episodes_resolved: number; error_category: string | null };
        Insert: never; Update: never; Relationships: [];
      };
      league_recap_settings: {
        Row: { league_id: string; enabled: boolean; updated_by: string | null; created_at: string; updated_at: string };
        Insert: { league_id: string; enabled?: boolean; updated_by?: string | null; created_at?: string; updated_at?: string };
        Update: { league_id?: string; enabled?: boolean; updated_by?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      weekly_recap_snapshots: {
        Row: { id: string; league_id: string; season: string; week: number; league_member_id: string; total_points: number; standing_position: number; weekly_points: number; prior_position: number | null; created_at: string };
        Insert: { id?: string; league_id: string; season: string; week: number; league_member_id: string; total_points: number; standing_position: number; weekly_points: number; prior_position?: number | null; created_at?: string };
        Update: { id?: string; league_id?: string; season?: string; week?: number; league_member_id?: string; total_points?: number; standing_position?: number; weekly_points?: number; prior_position?: number | null; created_at?: string };
        Relationships: [];
      };
      sunday_recaps: {
        Row: { id: string; league_id: string; season: string; week: number; status: string; factual_payload: Json; narrative: Json | null; model: string | null; error_message: string | null; generated_by: string | null; generated_at: string | null; sent_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; league_id: string; season: string; week: number; status?: string; factual_payload: Json; narrative?: Json | null; model?: string | null; error_message?: string | null; generated_by?: string | null; generated_at?: string | null; sent_at?: string | null; created_at?: string; updated_at?: string };
        Update: { id?: string; league_id?: string; season?: string; week?: number; status?: string; factual_payload?: Json; narrative?: Json | null; model?: string | null; error_message?: string | null; generated_by?: string | null; generated_at?: string | null; sent_at?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      sunday_recap_deliveries: {
        Row: { id: string; recap_id: string; league_member_id: string; status: string; provider_message_id: string | null; error_message: string | null; sent_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; recap_id: string; league_member_id: string; status?: string; provider_message_id?: string | null; error_message?: string | null; sent_at?: string | null; created_at?: string; updated_at?: string };
        Update: { id?: string; recap_id?: string; league_member_id?: string; status?: string; provider_message_id?: string | null; error_message?: string | null; sent_at?: string | null; created_at?: string; updated_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_league_invitation: {
        Args: { target_league_id: string; target_email: string };
        Returns: Database["public"]["Tables"]["league_invitations"]["Row"];
      };
      revoke_league_invitation: {
        Args: { target_invitation_id: string };
        Returns: boolean;
      };
      accept_league_invitation: {
        Args: { target_token: string };
        Returns: string | null;
      };
      inspect_league_invitation: {
        Args: { target_token: string };
        Returns: Array<{
          invited_email: string;
          invitation_status: Database["public"]["Enums"]["league_invitation_status"];
          expires_at: string;
          league_id: string;
          accepted_by_current_user: boolean;
        }>;
      };
      randomize_draft_order: { Args: { target_league_id: string }; Returns: string };
      set_manual_draft_order: { Args: { target_league_id: string; target_member_ids: string[] }; Returns: string };
      reset_draft: { Args: { target_draft_id: string }; Returns: boolean };
      start_draft: { Args: { target_draft_id: string }; Returns: boolean };
      set_draft_paused: { Args: { target_draft_id: string; should_pause: boolean }; Returns: Database["public"]["Enums"]["draft_status"] };
      submit_draft_pick: { Args: { target_draft_id: string; target_team_id: string; target_roster_slot_id?: string | null }; Returns: Database["public"]["Tables"]["draft_picks"]["Row"] };
      save_draft_roster_rules: { Args: { target_league_id: string; target_slots: Json }; Returns: Array<Database["public"]["Tables"]["league_draft_roster_slots"]["Row"]> };
      update_my_team_name: { Args: { target_league_id: string; new_team_name: string }; Returns: boolean };
      add_team_to_my_draft_queue: { Args: { target_draft_id: string; target_team_id: string }; Returns: Database["public"]["Tables"]["draft_queue_items"]["Row"] };
      remove_team_from_my_draft_queue: { Args: { target_queue_item_id: string }; Returns: boolean };
      move_team_in_my_draft_queue: { Args: { target_queue_item_id: string; move_direction: number }; Returns: boolean };
      save_cfb_game: {
        Args: { target_game_id: string | null; target_league_id: string; target_season: string; target_week: number; target_game_date: string; target_home_team_id: string; target_away_team_id: string; target_home_score: number | null; target_away_score: number | null; target_status: string; target_neutral_site: boolean; target_postseason: boolean; target_ranking_source: string | null; target_home_rank: number | null; target_away_rank: number | null };
        Returns: Database["public"]["Tables"]["cfb_games"]["Row"];
      };
      process_cfb_game_scoring: { Args: { target_game_id: string }; Returns: number };
      scheduled_process_cfb_game_scoring: { Args: { target_game_id: string }; Returns: number };
      record_scheduled_scoring_sweep: { Args: { target_sync_run_id: string; target_summary: Json }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      add_manual_scoring_event: {
        Args: { target_league_id: string; target_team_id: string; target_rule_id: string; target_week: number | null; target_event_date: string | null; target_notes: string | null };
        Returns: Database["public"]["Tables"]["scoring_events"]["Row"];
      };
      void_manual_scoring_event: {
        Args: { target_event_id: string; target_reason: string };
        Returns: Database["public"]["Tables"]["scoring_events"]["Row"];
      };
      begin_external_sync: { Args: { target_league_id: string; target_provider: string; target_sync_type: string }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      fail_external_sync: { Args: { target_sync_run_id: string; target_summary: Json }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      save_external_team_mappings: { Args: { target_league_id: string; target_provider: string; target_mappings: Json }; Returns: number };
      apply_external_game_sync: { Args: { target_sync_run_id: string; target_games: Json; target_external_opponents: Json; target_mapping_summary: Json }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      apply_cfb_ranking_snapshot_sync: { Args: { target_sync_run_id: string; target_snapshots: Json; target_missing_count: number }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      scheduled_begin_external_sync: { Args: { target_league_id: string; target_provider: string; target_sync_type: string }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      scheduled_fail_external_sync: { Args: { target_sync_run_id: string; target_summary: Json }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      scheduled_save_external_team_mappings: { Args: { target_league_id: string; target_provider: string; target_mappings: Json }; Returns: number };
      scheduled_apply_external_game_sync: { Args: { target_sync_run_id: string; target_games: Json; target_external_opponents: Json; target_mapping_summary: Json }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      scheduled_apply_cfb_ranking_snapshot_sync: { Args: { target_sync_run_id: string; target_snapshots: Json; target_missing_count: number }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      get_draft_team_prior_records: {
        Args: { target_league_id: string };
        Returns: Array<{ team_id: string; season: string; wins: number; losses: number; ties: number }>;
      };
      set_sunday_recap_enabled: { Args: { target_league_id: string; should_enable: boolean }; Returns: Database["public"]["Tables"]["league_recap_settings"]["Row"] };
      materialize_weekly_lineup: { Args: { target_league_id: string; target_week: number; target_member_id?: string | null }; Returns: Database["public"]["Tables"]["weekly_lineups"]["Row"][] };
      scheduled_materialize_weekly_lineups: { Args: { target_league_id: string; target_week: number }; Returns: Database["public"]["Tables"]["weekly_lineups"]["Row"][] };
      get_scheduled_weekly_lineup_readiness: { Args: { target_league_id: string; target_week: number }; Returns: Json };
      record_scheduled_weekly_lineup_preparation: { Args: { target_sync_run_id: string; target_summary: Json }; Returns: Database["public"]["Tables"]["external_sync_runs"]["Row"] };
      set_weekly_lineup_starters: { Args: { target_lineup_id: string; target_starter_team_ids: string[]; target_request_key: string }; Returns: Database["public"]["Tables"]["weekly_lineups"]["Row"] | null };
      set_weekly_lineup_captain: { Args: { target_lineup_id: string; target_entry_id: string | null; target_request_key: string }; Returns: Database["public"]["Tables"]["weekly_lineups"]["Row"] | null };
      get_my_captain_usage: { Args: { target_lineup_id: string }; Returns: Array<{ draft_pick_id: string; team_id: string; allowed: number; used: number; reserved: number; remaining: number }> };
      correct_weekly_lineup_captain: { Args: { target_lineup_id: string; target_entry_id: string | null; target_reason: string }; Returns: Database["public"]["Tables"]["weekly_lineups"]["Row"] };
      correct_weekly_lineup_entry: { Args: { target_entry_id: string; target_status: string; target_reason: string }; Returns: Database["public"]["Tables"]["weekly_lineup_entries"]["Row"] };
      create_weekly_recap_snapshot: { Args: { target_league_id: string; target_week: number }; Returns: Database["public"]["Tables"]["weekly_recap_snapshots"]["Row"][] };
      create_league_creation_request: { Args: { target_name: string; target_season: string; target_owner_count: number; target_teams_per_owner: number; target_roster_rules: Json; target_approve_token_hash: string; target_deny_token_hash: string }; Returns: Database["public"]["Tables"]["league_creation_requests"]["Row"] };
      rotate_league_creation_review_tokens: { Args: { target_request_id: string; target_approve_token_hash: string; target_deny_token_hash: string }; Returns: Database["public"]["Tables"]["league_creation_requests"]["Row"] };
      mark_league_request_notification: { Args: { target_request_id: string; was_sent: boolean }; Returns: boolean };
      inspect_league_creation_review: { Args: { target_token: string; target_decision: string }; Returns: Array<{ request_id: string; requester_email: string; requester_name: string; proposed_name: string; season: string; owner_count: number; teams_per_owner: number; roster_rules: Json; expires_at: string }> };
      decide_league_creation_request: { Args: { target_token: string; target_decision: string }; Returns: string | null };
      begin_live_scoreboard_poll: { Args: { target_trigger: string; target_league_ids: string[] }; Returns: Database["public"]["Tables"]["live_scoreboard_poll_runs"]["Row"] | null };
      record_live_scoreboard_quota_sample: { Args: { target_quota: Json }; Returns: boolean };
      record_live_scoreboard_call_breakdown: { Args: { target_run_id: string; target_lease_token: string; target_scoreboard_calls: number; target_info_calls: number }; Returns: boolean };
      complete_live_scoreboard_poll: { Args: { target_run_id: string; target_lease_token: string; target_games: Json; target_provider_calls: number; target_quota: Json }; Returns: Database["public"]["Tables"]["live_scoreboard_poll_runs"]["Row"] };
      fail_live_scoreboard_poll: { Args: { target_run_id: string; target_lease_token: string; target_provider_calls: number; target_error_category: string; target_error_message: string }; Returns: Database["public"]["Tables"]["live_scoreboard_poll_runs"]["Row"] };
      reconcile_league_chaos: { Args: { target_league_id: string; target_observation_key: string; target_observed_at: string; target_trigger: string; target_authority_state: string; target_candidates: Json; target_stale_game_ids?: string[]; target_settled_game_ids?: string[] }; Returns: Json };
      touch_duplicate_chaos_observation: { Args: { target_league_id: string; target_observation_key: string; target_observed_at: string }; Returns: undefined };
      record_league_chaos_reconciliation_failure: { Args: { target_league_id: string; target_trigger: string; target_error_category: string }; Returns: string | null };
      cleanup_league_chaos_history: { Args: { target_now?: string }; Returns: number };
      post_approved_season_award_batch: {
        Args: { target_batch_key: string; target_manifest_hash: string };
        Returns: Json;
      };
    };
    Enums: {
      league_member_role: "commissioner" | "owner";
      league_invitation_status: "pending" | "accepted" | "revoked" | "expired";
      league_creation_request_status: "pending" | "approved" | "denied" | "expired";
      draft_status: "not_started" | "live" | "paused" | "complete";
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type League = Database["public"]["Tables"]["leagues"]["Row"];
export type LeagueInsert = Database["public"]["Tables"]["leagues"]["Insert"];
export type LeagueMember = Database["public"]["Tables"]["league_members"]["Row"];
export type LeagueInvitation = Database["public"]["Tables"]["league_invitations"]["Row"];
export type LeagueCreationRequest = Database["public"]["Tables"]["league_creation_requests"]["Row"];
export type Team = Database["public"]["Tables"]["teams"]["Row"];
export type Draft = Database["public"]["Tables"]["drafts"]["Row"];
export type DraftSlot = Database["public"]["Tables"]["draft_slots"]["Row"];
export type DraftPick = Database["public"]["Tables"]["draft_picks"]["Row"];
export type DraftQueueItem = Database["public"]["Tables"]["draft_queue_items"]["Row"];
export type ScoringRule = Database["public"]["Tables"]["scoring_rules"]["Row"];
export type ConferenceClassification = Database["public"]["Tables"]["conference_classifications"]["Row"];
export type DraftRosterSlot = Database["public"]["Tables"]["league_draft_roster_slots"]["Row"];
export type DraftRosterCriterion = Database["public"]["Tables"]["league_draft_roster_slot_criteria"]["Row"];
export type TeamDraftRuleMembership = Database["public"]["Tables"]["team_draft_rule_memberships"]["Row"];
export type CfbGame = Database["public"]["Tables"]["cfb_games"]["Row"];
export type TeamRankingSnapshot = Database["public"]["Tables"]["team_ranking_snapshots"]["Row"];
export type ScoringEvent = Database["public"]["Tables"]["scoring_events"]["Row"];
export type ExternalTeamMapping = Database["public"]["Tables"]["external_team_mappings"]["Row"];
export type ExternalOpponent = Database["public"]["Tables"]["external_opponents"]["Row"];
export type ExternalSyncRun = Database["public"]["Tables"]["external_sync_runs"]["Row"];
export type LeagueRecapSetting = Database["public"]["Tables"]["league_recap_settings"]["Row"];
export type WeeklyRecapSnapshot = Database["public"]["Tables"]["weekly_recap_snapshots"]["Row"];
export type SundayRecap = Database["public"]["Tables"]["sunday_recaps"]["Row"];
export type SundayRecapDelivery = Database["public"]["Tables"]["sunday_recap_deliveries"]["Row"];
