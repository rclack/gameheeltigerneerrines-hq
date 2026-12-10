import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync(
  new URL("../../supabase/migrations/20261210171912_season_award_batch_posting_safety.sql", import.meta.url),
  "utf8",
);
const stagingSql = readFileSync(
  new URL("../../supabase/production-repairs/20261210171913_stage_2026_batch_1_season_awards.sql", import.meta.url),
  "utf8",
);

const DADDIES = "f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b";
const GHTNR = "f4cefefc-dc19-4ca9-b7b6-74fe6357faeb";
const COMMISSIONER = "94b95da0-ea99-40c5-8b11-21b1c0e66d2d";
const OTHER_USER = "00000000-0000-4000-8000-000000000099";

const uuid = (value: number) => `00000000-0000-4000-8000-${value.toString().padStart(12, "0")}`;

type ProposedPayload = {
  league_id: string; league_member_id: string; team_id: string; scoring_rule_id: string;
  season: string; week: null; points: number; base_points: number; scoring_multiplier: number;
  captain_at_scoring: boolean; counts_for_standings: boolean; event_date: string;
  source_type: string; source_identifier: string; origin: string; idempotency_key: string;
};
type ManifestRow = {
  league_id: string; league_member_id: string; owner_name: string; team_id: string;
  team_name: string; scoring_rule_id: string; rule_code: string; points: number;
  event_date: string; evidence_url: string; idempotency_key: string;
  existing_event_status: string; proposed_payload: ProposedPayload;
};
type PostResult = { inserted_count: number; replay: boolean };
type ScoringEventRow = Record<string, unknown> & {
  id: string; idempotency_key: string; league_member_id: string | null; week: number | null;
  points: number; base_points: number; counts_for_standings: boolean;
  scoring_multiplier: number; captain_at_scoring: boolean; lineup_status_at_scoring: string | null;
  voided_at: string | null;
};

const rosters = {
  [DADDIES]: {
    Alex: ["Notre Dame", "Texas", "James Madison", "Houston", "USC", "Ole Miss"],
    Andrew: ["Georgia", "Oregon", "Utah", "Clemson", "Memphis", "Navy"],
    Jamey: ["Ohio State", "BYU", "Alabama", "Louisville", "Boise State", "Oklahoma"],
    Lennon: ["Indiana", "LSU", "SMU", "Arizona", "North Dakota State", "Michigan"],
    Randy: ["Miami (FL)", "Texas Tech", "Texas A&M", "UCLA", "TCU", "UNLV"],
  },
  [GHTNR]: {
    Aaron: ["Texas", "Utah", "South Florida"],
    Carson: ["Ohio State", "SMU", "UNLV"],
    Erin: ["Oregon", "Clemson", "North Texas"],
    Keith: ["Miami (FL)", "Oklahoma", "New Mexico"],
    Nicholas: ["Notre Dame", "LSU", "Boise State"],
    Randy: ["Georgia", "James Madison", "Louisville"],
    unc8689: ["Texas A&M", "Texas Tech", "Tulane"],
    WVUMike: ["Indiana", "BYU", "Navy"],
  },
} as const;

const rulePoints = {
  BOWL_ELIGIBLE: 5,
  NOT_BOWL_ELIGIBLE: -5,
  MAKE_CONFERENCE_CHAMPIONSHIP: 5,
  WIN_CONFERENCE: 10,
  MAKE_CFP: 5,
  HEISMAN_INVITEE: 10,
  COACH_FIRED: -5,
  COACH_FIRED_BEFORE_END_OF_SEASON: -10,
  DECLINE_BOWL_INVITE: -1,
} as const;

const facts: Array<{ teams: string[]; rule: keyof typeof rulePoints; date: string }> = [
  { teams: ["Alabama", "Arizona", "Boise State", "BYU", "Clemson", "Georgia", "Houston", "Indiana", "James Madison", "Louisville", "LSU", "Memphis", "Miami (FL)", "Michigan", "North Dakota State", "New Mexico", "North Texas", "Notre Dame", "Ohio State", "Oklahoma", "Ole Miss", "Oregon", "SMU", "South Florida", "Texas", "Texas Tech", "Tulane", "UCLA", "UNLV", "USC", "Utah"], rule: "BOWL_ELIGIBLE", date: "2026-12-06" },
  { teams: ["TCU", "Texas A&M"], rule: "NOT_BOWL_ELIGIBLE", date: "2026-12-06" },
  { teams: ["Georgia", "Texas", "Indiana", "UCLA", "Miami (FL)", "Utah", "Texas Tech", "North Texas", "Boise State", "New Mexico", "North Dakota State"], rule: "MAKE_CONFERENCE_CHAMPIONSHIP", date: "2026-12-05" },
  { teams: ["Georgia", "Indiana", "Utah", "Boise State", "New Mexico"], rule: "WIN_CONFERENCE", date: "2026-12-05" },
  { teams: ["Georgia", "Utah", "Notre Dame", "Texas", "Miami (FL)", "BYU", "Indiana", "Texas Tech", "Boise State"], rule: "MAKE_CFP", date: "2026-12-06" },
  { teams: ["Utah", "Miami (FL)", "Ohio State"], rule: "HEISMAN_INVITEE", date: "2026-12-07" },
  { teams: ["Michigan"], rule: "COACH_FIRED", date: "2026-12-06" },
  { teams: ["TCU"], rule: "COACH_FIRED_BEFORE_END_OF_SEASON", date: "2026-11-22" },
];

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema private; create schema extensions;
    grant usage on schema public, private to authenticated;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function extensions.digest(data bytea, kind text) returns bytea language sql immutable as $$
      select decode(md5(convert_from(data, 'UTF8')) || md5(convert_from(data, 'UTF8')), 'hex')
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
      new.points := new.base_points; new.scoring_multiplier := 1; new.captain_at_scoring := false;
      if new.week is null then new.counts_for_standings := true; new.lineup_status_at_scoring := 'legacy'; end if;
      return new;
    end $$;
    create trigger scoring_defaults before insert on public.scoring_events for each row execute function private.test_scoring_defaults();
  `);

  await db.query("insert into public.profiles(id,display_name) values ($1,'Commissioner'),($2,'Other')", [COMMISSIONER, OTHER_USER]);
  await db.query("insert into public.leagues(id,season,commissioner_id) values ($1,'2026',$3),($2,'2026',$3)", [DADDIES, GHTNR, COMMISSIONER]);

  const allTeams = [...new Set<string>(Object.values(rosters).flatMap((owners) => Object.values(owners).flatMap((teams) => [...teams])))];
  const teamIds = new Map(allTeams.map((name, index) => [name, uuid(1000 + index)]));
  for (const [name, id] of teamIds) await db.query("insert into public.teams(id,school_name) values ($1,$2)", [id, name]);

  const memberIds = new Map<string, string>();
  let memberIndex = 2000;
  let userIndex = 3000;
  let pickIndex = 4000;
  for (const [leagueId, owners] of Object.entries(rosters)) {
    const draftId = uuid(5000 + (leagueId === DADDIES ? 1 : 2));
    await db.query("insert into public.drafts(id,league_id,status,completed_at) values ($1,$2,'complete',now())", [draftId, leagueId]);
    for (const [owner, teams] of Object.entries(owners)) {
      const memberId = uuid(memberIndex++);
      const userId = owner === "Randy" ? COMMISSIONER : uuid(userIndex++);
      if (userId !== COMMISSIONER) await db.query("insert into public.profiles(id,display_name) values ($1,$2)", [userId, owner]);
      await db.query("insert into public.league_members(id,league_id,user_id) values ($1,$2,$3)", [memberId, leagueId, userId]);
      memberIds.set(`${leagueId}:${owner}`, memberId);
      for (const team of teams) await db.query("insert into public.draft_picks(id,draft_id,league_member_id,team_id) values ($1,$2,$3,$4)", [uuid(pickIndex++), draftId, memberId, teamIds.get(team)]);
    }
  }

  const ruleIds = new Map<string, string>();
  let ruleIndex = 6000;
  for (const [code, points] of Object.entries(rulePoints)) {
    const id = uuid(ruleIndex++); ruleIds.set(code, id);
    await db.query("insert into public.scoring_rules(id,code,points,active) values ($1,$2,$3,true)", [id, code, points]);
  }

  await db.exec(migration);
  await setUser(db, COMMISSIONER);
  const manifest = buildManifest(teamIds, memberIds, ruleIds);
  return { db, manifest, teamIds, memberIds, ruleIds };
}

function buildManifest(teamIds: Map<string, string>, memberIds: Map<string, string>, ruleIds: Map<string, string>) {
  const rows: ManifestRow[] = [];
  for (const [leagueId, owners] of Object.entries(rosters)) for (const [owner, teams] of Object.entries(owners)) {
    for (const team of teams) for (const fact of facts) if (fact.teams.includes(team)) {
      const teamId = teamIds.get(team)!; const memberId = memberIds.get(`${leagueId}:${owner}`)!;
      const ruleId = ruleIds.get(fact.rule)!; const points = rulePoints[fact.rule];
      const key = `season-award:2026:${leagueId}:${teamId}:${fact.rule}`;
      rows.push({
        league_id: leagueId, league_member_id: memberId, owner_name: owner,
        team_id: teamId, team_name: team, scoring_rule_id: ruleId, rule_code: fact.rule,
        points, event_date: fact.date, evidence_url: "https://example.test/official-evidence",
        idempotency_key: key, existing_event_status: "missing",
        proposed_payload: { league_id: leagueId, league_member_id: memberId, team_id: teamId,
          scoring_rule_id: ruleId, season: "2026", week: null, points, base_points: points,
          scoring_multiplier: 1, captain_at_scoring: false, counts_for_standings: true,
          event_date: fact.date, source_type: "manual", source_identifier: key,
          origin: "manual", idempotency_key: key },
      });
    }
  }
  return rows.sort((a, b) => `${a.league_id}:${a.team_id}:${a.rule_code}`.localeCompare(`${b.league_id}:${b.team_id}:${b.rule_code}`));
}

async function setUser(db: PGlite, id: string | null) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? ""]);
}

async function register(db: PGlite, key: string, manifest: ManifestRow[], season = "2026") {
  const totals = Object.fromEntries([DADDIES, GHTNR]
    .map((leagueId) => [leagueId, manifest.filter((row) => row.league_id === leagueId).reduce((sum, row) => sum + row.points, 0)] as const)
    .filter(([, points]) => points !== 0));
  const result = await db.query<{ register_season_award_batch: string }>(
    "select private.register_season_award_batch($1,$2,$3::jsonb,$4,$5::jsonb)",
    [key, season, JSON.stringify(manifest), manifest.length, JSON.stringify(totals)],
  );
  return result.rows[0].register_season_award_batch;
}

async function post(db: PGlite, key: string, hash: string) {
  const result = await db.query<{ post_approved_season_award_batch: PostResult }>(
    "select public.post_approved_season_award_batch($1,$2)", [key, hash],
  );
  return result.rows[0].post_approved_season_award_batch;
}

test("full 105-row batch is atomic, attributed, week-null, non-Captain, and idempotent", async (t) => {
  const { db, manifest } = await fixture(); t.after(() => db.close());
  assert.equal(manifest.length, 105);
  assert.equal(manifest.filter((row) => row.league_id === DADDIES).reduce((sum, row) => sum + row.points, 0), 270);
  assert.equal(manifest.filter((row) => row.league_id === GHTNR).reduce((sum, row) => sum + row.points, 0), 275);

  const historical = manifest[0];
  await db.query(`insert into public.scoring_events(
    league_id,league_member_id,team_id,scoring_rule_id,season,week,points,base_points,
    event_date,source_type,source_identifier,origin,idempotency_key,metadata,created_by
  ) values ($1,$2,$3,$4,'2026',3,1,1,'2026-09-12','game','historical-game','automatic','game:historical','{}'::jsonb,$5)`,
  [historical.league_id, historical.league_member_id, historical.team_id, historical.scoring_rule_id, COMMISSIONER]);
  const historicalBefore = (await db.query<ScoringEventRow>("select * from public.scoring_events where idempotency_key='game:historical'")).rows[0];

  const hash = await register(db, "2026-batch-1-season-awards", manifest);
  const first = await post(db, "2026-batch-1-season-awards", hash);
  assert.equal(first.inserted_count, 105); assert.equal(first.replay, false);

  const ledger = await db.query<ScoringEventRow>("select * from public.scoring_events where metadata->>'kind'='season_award' order by idempotency_key");
  assert.equal(ledger.rows.length, 105);
  for (const row of ledger.rows) {
    assert.equal(row.week, null); assert.ok(row.league_member_id);
    assert.equal(row.counts_for_standings, true); assert.equal(row.scoring_multiplier, 1);
    assert.equal(row.captain_at_scoring, false); assert.equal(row.points, row.base_points);
    assert.equal(row.lineup_status_at_scoring, "legacy");
  }

  const replay = await post(db, "2026-batch-1-season-awards", hash);
  assert.equal(replay.inserted_count, 0); assert.equal(replay.replay, true);
  assert.equal((await db.query<{ count: number }>("select count(*)::integer as count from public.scoring_events")).rows[0].count, 106);

  const historicalAfter = (await db.query<ScoringEventRow>("select * from public.scoring_events where idempotency_key='game:historical'")).rows[0];
  assert.deepEqual(historicalAfter, historicalBefore, "historical game scoring remains byte-for-byte unchanged");

  const byOwner = await db.query<{ league_member_id: string; points: number }>("select league_member_id,sum(points)::integer as points from public.scoring_events where voided_at is null group by league_member_id");
  assert.equal(byOwner.rows.length, 13, "standings/My Score/recap can attribute every award to an owner");
});

test("a single approved season award uses the same authoritative path", async (t) => {
  const { db, manifest } = await fixture(); t.after(() => db.close());
  const single = manifest.slice(0, 1);
  const hash = await register(db, "2026-single-season-award", single);
  const result = await post(db, "2026-single-season-award", hash);
  assert.equal(result.inserted_count, 1);
  const event = (await db.query<ScoringEventRow>("select * from public.scoring_events")).rows[0];
  assert.equal(event.league_member_id, single[0].league_member_id);
  assert.equal(event.week, null); assert.equal(event.points, event.base_points);
  assert.equal(event.scoring_multiplier, 1); assert.equal(event.captain_at_scoring, false);
});

test("authorization, direct-write denial, and immutable hash boundary are enforced", async (t) => {
  const { db, manifest } = await fixture(); t.after(() => db.close());
  const hash = await register(db, "2026-batch-1-auth", manifest);

  await setUser(db, OTHER_USER);
  await assert.rejects(() => post(db, "2026-batch-1-auth", hash), /not commissioner/i);
  await setUser(db, COMMISSIONER);
  await assert.rejects(() => post(db, "2026-batch-1-auth", "0".repeat(64)), /Manifest hash/i);

  await db.exec("set role authenticated");
  await assert.rejects(() => db.query("insert into public.scoring_events(id) values (gen_random_uuid())"), /permission denied/i);
  await db.exec("reset role");
  assert.match(migration, /revoke all on function public\.post_approved_season_award_batch\(text, text\) from public, anon/i);
  assert.doesNotMatch(migration, /grant execute on function public\.post_approved_season_award_batch\(text, text\) to anon/i);
});

test("wrong season, stale ownership, inactive rules, and partial manifests fail before any insert", async (t) => {
  const { db, manifest, ruleIds } = await fixture(); t.after(() => db.close());
  await assert.rejects(() => register(db, "wrong-season-batch", manifest, "2025"), /2026 season/i);

  const badOwner = structuredClone(manifest.slice(0, 2));
  badOwner[1].league_member_id = uuid(999999);
  badOwner[1].proposed_payload.league_member_id = uuid(999999);
  const badOwnerHash = await register(db, "bad-owner-batch", badOwner);
  await assert.rejects(() => post(db, "bad-owner-batch", badOwnerHash), /ownership|payload authority/i);
  assert.equal((await db.query<{ count: number }>("select count(*)::integer as count from public.scoring_events")).rows[0].count, 0);

  await db.query("update public.scoring_rules set active=false where id=$1", [ruleIds.get("BOWL_ELIGIBLE")]);
  const inactive = structuredClone(manifest.slice(0, 1));
  const inactiveHash = await register(db, "inactive-rule-batch", inactive);
  await assert.rejects(() => post(db, "inactive-rule-batch", inactiveHash), /scoring.*authority/i);
  assert.equal((await db.query<{ count: number }>("select count(*)::integer as count from public.scoring_events")).rows[0].count, 0);
});

test("season-award correction voids safely and requires a newly approved replacement batch", async (t) => {
  const { db, manifest } = await fixture(); t.after(() => db.close());
  const hash = await register(db, "2026-batch-1-correction", manifest);
  await post(db, "2026-batch-1-correction", hash);
  const event = (await db.query<Pick<ScoringEventRow, "id" | "idempotency_key">>("select id,idempotency_key from public.scoring_events order by id limit 1")).rows[0];
  await assert.rejects(
    () => db.query("select public.void_manual_scoring_event($1,'Wrong correction path')", [event.id]),
    /dedicated correction path/i,
  );
  await db.query("select public.void_season_award_event($1,'Evidence corrected after commissioner review')", [event.id]);
  const voided = (await db.query<ScoringEventRow>("select * from public.scoring_events where id=$1", [event.id])).rows[0];
  assert.ok(voided.voided_at); assert.match(voided.idempotency_key, /:void:/);
  await assert.rejects(() => post(db, "2026-batch-1-correction", hash), /complete approved ledger/i);
});

test("migration and production staging encode concurrency, exact oracle, and excluded policy rows", () => {
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /on conflict \(idempotency_key\) do nothing/i);
  assert.match(migration, /v_inserted <> v_batch\.expected_candidate_count/i);
  assert.match(stagingSql, /'2026-batch-1-season-awards'/);
  assert.match(stagingSql, /v_manifest,\s*105,/);
  assert.match(stagingSql, /'f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b', 270/);
  assert.match(stagingSql, /'f4cefefc-dc19-4ca9-b7b6-74fe6357faeb', 275/);
  assert.doesNotMatch(stagingSql, /DECLINE_BOWL_INVITE/);
  assert.doesNotMatch(stagingSql, /'Navy','(?:BOWL_ELIGIBLE|NOT_BOWL_ELIGIBLE)'/);
  assert.equal((stagingSql.match(/'TCU','COACH_FIRED/g) ?? []).length, 1);
  assert.match(stagingSql, /\('Texas','MAKE_CONFERENCE_CHAMPIONSHIP',date '2026-12-05','https:\/\/www\.secsports\.com\//);
});

test("the exact production staging artifact resolves 105 rows with corrected evidence and totals", async (t) => {
  const { db } = await fixture(); t.after(() => db.close());
  await db.exec(stagingSql);
  const definition = (await db.query<{
    expected_candidate_count: number; expected_league_totals: Record<string, number>;
    manifest: ManifestRow[]; executed_at: string | null;
  }>("select expected_candidate_count,expected_league_totals,manifest,executed_at from private.season_award_batch_definitions where batch_key='2026-batch-1-season-awards'"))
    .rows[0];
  assert.equal(definition.expected_candidate_count, 105);
  assert.deepEqual(definition.expected_league_totals, { [DADDIES]: 270, [GHTNR]: 275 });
  assert.equal(definition.manifest.length, 105); assert.equal(definition.executed_at, null);
  const texasGhtnr = definition.manifest.find((row) => row.league_id === GHTNR && row.team_name === "Texas" && row.rule_code === "MAKE_CONFERENCE_CHAMPIONSHIP");
  assert.equal(texasGhtnr?.event_date, "2026-12-05");
  assert.match(texasGhtnr?.evidence_url ?? "", /secsports\.com/);
  assert.equal((await db.query<{ count: number }>("select count(*)::integer as count from public.scoring_events")).rows[0].count, 0);
});
