import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  ARMY_NAVY_2026_PROVIDER_GAME_ID,
  CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS,
  STATISTICAL_CLASSIFICATION_2026_EVIDENCE,
  classify2026SeasonGame,
} from "../../src/lib/season-statistics/classification.ts";
import {
  build2026CfbdGameTeamStatsRequestPlan,
  parseCfbdGameTeamStatistics,
} from "../../src/lib/season-statistics/cfbd.ts";
import {
  rankTeamStatistic,
  reconcile2026RegularSeasonStatistics,
} from "../../src/lib/season-statistics/reconciliation.ts";
import {
  hashIndependentTeamSeasonTotals,
  hashNationalPopulation,
  hashNormalizedGameTeamStatistics,
  hashSeasonSchedule,
  sha256Utf8,
} from "../../src/lib/season-statistics/evidence.ts";
import type {
  DraftedTeamOwnership,
  GameTeamStatisticsEvidence,
  NationalPopulationEvidence,
  NcaaFbsTeam,
  NormalizedTeamGameStatistics,
  SeasonScheduleEvidence,
  SeasonGameIdentity,
  TeamSeasonStatTotal,
} from "../../src/lib/season-statistics/types.ts";

const ncaaEvidence: NationalPopulationEvidence = {
  sourceUrl: "https://www.ncaa.com/stats/football/fbs",
  retrievedAt: "2026-12-13T12:00:00.000Z",
  rawPayload: "frozen NCAA FBS population fixture",
  sha256: sha256Utf8("frozen NCAA FBS population fixture"),
  normalizedSha256: "",
  expectedTeamCount: 138,
};

const cfbdEvidence: GameTeamStatisticsEvidence = {
  sourceUrl: "https://api.collegefootballdata.com/games/teams",
  retrievedAt: "2026-12-13T12:05:00.000Z",
  rawPayload: "frozen CFBD game-team statistics fixture",
  sha256: sha256Utf8("frozen CFBD game-team statistics fixture"),
  normalizedSha256: "",
  requestKeys: build2026CfbdGameTeamStatsRequestPlan().map((request) => request.evidenceKey),
  providerVersion: "cfbd-api-v2@322a5538921b145c99328c44a872531a8e51d359",
};

const independentEvidence = {
  sourceUrls: ["https://www.ncaa.com/stats/football/fbs/current/team/27"],
  retrievedAt: "2026-12-13T12:10:00.000Z",
  rawPayload: "frozen independent NCAA statistical totals fixture",
  sha256: sha256Utf8("frozen independent NCAA statistical totals fixture"),
  normalizedSha256: "",
  passingTouchdownDefinition: "team_offensive_passing_touchdowns" as const,
};

function game(overrides: Partial<SeasonGameIdentity> = {}): SeasonGameIdentity {
  return {
    providerGameId: "500001",
    season: 2026,
    providerWeek: 1,
    applicationWeek: 0,
    seasonType: "regular",
    status: "final",
    postseason: false,
    playoff: false,
    homeTeamId: 1,
    awayTeamId: 2,
    ...overrides,
  };
}

test("classifies Week 0 and Army–Navy as regular season by season type plus exact identity", () => {
  const weekZero = classify2026SeasonGame(game());
  assert.equal(weekZero.classification, "regular_season");

  const armyNavy = classify2026SeasonGame(game({
    providerGameId: ARMY_NAVY_2026_PROVIDER_GAME_ID,
    providerWeek: 15,
    applicationWeek: 15,
  }));
  assert.equal(armyNavy.classification, "regular_season");
  assert.match(armyNavy.reason, /Exact provider game identity/);
});

test("excludes all ten exact-ID conference championships despite false postseason flags", () => {
  assert.equal(CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS.length, 10);
  assert.equal(new Set(CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS).size, 10);
  for (const providerGameId of CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS) {
    const decision = classify2026SeasonGame(game({
      providerGameId,
      providerWeek: 14,
      applicationWeek: 14,
      postseason: false,
    }));
    assert.equal(decision.classification, "conference_championship");
    assert.equal(STATISTICAL_CLASSIFICATION_2026_EVIDENCE[providerGameId].providerGameId, providerGameId);
  }
});

test("separates bowl and CFP games and fails closed on unknown or conflicting classification", () => {
  assert.equal(classify2026SeasonGame(game({ seasonType: "postseason", postseason: true, playoff: false })).classification, "bowl");
  assert.equal(classify2026SeasonGame(game({ seasonType: "postseason", postseason: true, playoff: true })).classification, "cfp");
  assert.equal(classify2026SeasonGame(game({ seasonType: null })).classification, "unresolved");
  assert.equal(classify2026SeasonGame(game({ seasonType: "regular", postseason: true })).classification, "unresolved");
  assert.equal(classify2026SeasonGame(game({ seasonType: "regular", postseason: false, playoff: true })).classification, "unresolved");
  assert.equal(classify2026SeasonGame(game({ seasonType: "postseason", postseason: false, playoff: false })).classification, "unresolved");
  assert.equal(classify2026SeasonGame(game({
    providerGameId: CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS[0],
    seasonType: "regular",
    postseason: false,
    playoff: true,
  })).classification, "unresolved");
  assert.equal(classify2026SeasonGame(game({
    providerGameId: ARMY_NAVY_2026_PROVIDER_GAME_ID,
    seasonType: "postseason",
    postseason: true,
  })).classification, "unresolved");
});

test("plans exactly fifteen bounded, deduplicated CFBD requests before retrieval", () => {
  const plan = build2026CfbdGameTeamStatsRequestPlan();
  assert.equal(plan.length, 15);
  assert.equal(new Set(plan.map((request) => request.evidenceKey)).size, 15);
  assert.deepEqual(plan.map((request) => request.params.week), Array.from({ length: 15 }, (_, index) => String(index + 1)));
  for (const request of plan) {
    assert.equal(request.endpoint, "/games/teams");
    assert.deepEqual({
      year: request.params.year,
      seasonType: request.params.seasonType,
      classification: request.params.classification,
    }, { year: "2026", seasonType: "regular", classification: "fbs" });
  }
});

test("strictly parses team game totals and derives sacks allowed from the opponent", () => {
  const parsed = parseCfbdGameTeamStatistics([{
    id: 100,
    teams: [
      { teamId: 1, team: "Alpha", homeAway: "home", stats: [
        { category: "rushingTDs", stat: "2" },
        { category: "passingTDs", stat: "3" },
        { category: "passesIntercepted", stat: "1" },
        { category: "sacks", stat: "4" },
        { category: "interceptions", stat: "2" },
      ] },
      { teamId: 2, team: "Beta", homeAway: "away", stats: [
        { category: "rushingTDs", stat: "1" },
        { category: "passingTDs", stat: "0" },
        { category: "passesIntercepted", stat: "2" },
        { category: "sacks", stat: "3" },
        { category: "interceptions", stat: "1" },
      ] },
    ],
  }]);

  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], {
    providerGameId: "100",
    teamId: 1,
    teamName: "Alpha",
    opponentTeamId: 2,
    rushingTouchdowns: 2,
    passingTouchdowns: 3,
    defensiveInterceptions: 1,
    defensiveSacks: 4,
    interceptionsThrown: 2,
    sacksAllowed: 3,
  });
  assert.equal(parsed[1].defensiveSacks, 3);
  assert.equal(parsed[1].sacksAllowed, 4);
});

test("does not coerce missing or malformed provider statistics to zero", () => {
  const missing = parseCfbdGameTeamStatistics([{
    id: 101,
    teams: [
      { teamId: 1, team: "Alpha", homeAway: "home", stats: [{ category: "sacks", stat: "0" }] },
      { teamId: 2, team: "Beta", homeAway: "away", stats: [{ category: "sacks", stat: "1" }] },
    ],
  }]);
  assert.equal(missing[0].rushingTouchdowns, null);
  assert.equal(missing[0].sacksAllowed, 1);
  assert.throws(() => parseCfbdGameTeamStatistics([{
    id: 102,
    teams: [
      { teamId: 1, team: "Alpha", homeAway: "home", stats: [{ category: "rushingTDs", stat: "2.5" }] },
      { teamId: 2, team: "Beta", homeAway: "away", stats: [] },
    ],
  }]), /invalid numeric statistic/);
  assert.throws(() => parseCfbdGameTeamStatistics([{
    id: 103,
    teams: [
      { teamId: 1, team: "Alpha", homeAway: "home", stats: [{ category: "sacks", stat: "2" }, { category: "defensiveSacks", stat: "3" }] },
      { teamId: 2, team: "Beta", homeAway: "away", stats: [] },
    ],
  }]), /duplicate values/);
});

test("uses standard competition ranking and includes every tie at the third-place cutline", () => {
  const totals = [10, 9, 8, 8, 7].map((value, index) => total(index + 1, value));
  assert.deepEqual(rankTeamStatistic(totals, "rushingTouchdowns", "highest").map(({ value, rank }) => ({ value, rank })), [
    { value: 10, rank: 1 },
    { value: 9, rank: 2 },
    { value: 8, rank: 3 },
    { value: 8, rank: 3 },
    { value: 7, rank: 5 },
  ]);
  assert.deepEqual(rankTeamStatistic(totals, "rushingTouchdowns", "lowest").map(({ value, rank }) => ({ value, rank })), [
    { value: 7, rank: 1 },
    { value: 8, rank: 2 },
    { value: 8, rank: 2 },
    { value: 9, rank: 4 },
    { value: 10, rank: 5 },
  ]);
});

test("reconciles all eight settled rules over one verified 138-team universe", () => {
  const fixture = completeFixture();
  const result = reconcile2026RegularSeasonStatistics(fixture);
  assert.equal(result.status, "ready");
  assert.deepEqual(result.blockers, []);
  assert.equal(result.populationSize, 138);
  assert.equal(result.eligibleGameCount, 69);
  assert.equal(result.excludedGameCount, 12);
  assert.equal(result.rankings.length, 8);
  assert.equal(result.totals.find((team) => team.teamId === 138)?.transitional, true);

  const rushTop = result.rankings.find((ranking) => ranking.ruleCode === "TOP_3_RUSHING_TDS")!;
  assert.deepEqual(rushTop.qualifiers.map(({ teamId, value, rank }) => ({ teamId, value, rank })), [
    { teamId: 1, value: 38, rank: 1 },
    { teamId: 2, value: 38, rank: 1 },
    { teamId: 3, value: 37, rank: 3 },
  ]);
  const passBottom = result.rankings.find((ranking) => ranking.ruleCode === "BOTTOM_3_RECEIVING_TDS")!;
  assert.deepEqual(passBottom.qualifiers.map(({ teamId, value, rank }) => ({ teamId, value, rank })), [
    { teamId: 7, value: 4, rank: 1 },
    { teamId: 8, value: 6, rank: 2 },
    { teamId: 9, value: 7, rank: 3 },
    { teamId: 10, value: 7, rank: 3 },
  ]);

  const defense = result.rankings.find((ranking) => ranking.ruleCode === "TOP_3_DEFENSIVE_SACKS")!;
  const allowed = result.rankings.find((ranking) => ranking.ruleCode === "TOP_3_SACKS_ALLOWED")!;
  assert.notDeepEqual(defense.qualifiers.map((team) => team.teamId), allowed.qualifiers.map((team) => team.teamId));
  assert.deepEqual(defense.qualifiers.map((team) => team.teamId), [14, 15, 16]);
  assert.deepEqual(allowed.qualifiers.map((team) => team.teamId), [13, 15, 16]);
});

test("expands one national result independently across leagues with stable unique award keys", () => {
  const fixture = completeFixture();
  const result = reconcile2026RegularSeasonStatistics(fixture);
  const teamOneRush = result.candidates.filter((candidate) =>
    candidate.providerTeamId === 1 && candidate.ruleCode === "TOP_3_RUSHING_TDS");
  assert.equal(teamOneRush.length, 2);
  assert.equal(new Set(teamOneRush.map((candidate) => candidate.idempotencyKey)).size, 2);
  assert.ok(teamOneRush.every((candidate) => candidate.approvalStatus === "pending_commissioner_approval"));
  assert.ok(result.candidates.every((candidate) => candidate.idempotencyKey ===
    `season-award:2026:${candidate.leagueId}:${candidate.teamId}:${candidate.ruleCode}`));
  assert.equal(new Set(result.candidates.map((candidate) => candidate.idempotencyKey)).size, result.candidates.length);
});

test("blocks finalization while Army–Navy is unfinished and does not label provisional candidates approved", () => {
  const fixture = completeFixture();
  fixture.games = fixture.games.map((item) => item.providerGameId === ARMY_NAVY_2026_PROVIDER_GAME_ID
    ? { ...item, status: "scheduled" as const }
    : item);
  const result = reconcile2026RegularSeasonStatistics(fixture);
  assert.equal(result.status, "blocked");
  assert.ok(result.blockers.some((blocker) => blocker.code === "army_navy_not_final"));
  assert.ok(result.candidates.every((candidate) => candidate.approvalStatus === "blocked_by_finality"));
});

test("requires Army–Navy to be final even when the schedule marks it canceled", () => {
  const fixture = completeFixture();
  fixture.games = fixture.games.map((item) => item.providerGameId === ARMY_NAVY_2026_PROVIDER_GAME_ID
    ? { ...item, status: "canceled" as const }
    : item);
  fixture.seasonScheduleEvidence = refreshScheduleEvidence(fixture.seasonScheduleEvidence, fixture.games);
  const result = reconcile2026RegularSeasonStatistics(fixture);
  assert.equal(result.status, "blocked");
  assert.ok(result.blockers.some((blocker) => blocker.code === "army_navy_not_final"));
});

test("blocks ambiguous classification, missing stats, mismatched evidence, and incomplete population", () => {
  const fixture = completeFixture();
  fixture.games.push(game({ providerGameId: "ambiguous", seasonType: null, homeTeamId: 1, awayTeamId: 2 }));
  fixture.gameTeamStatistics[0] = { ...fixture.gameTeamStatistics[0], passingTouchdowns: null };
  fixture.nationalPopulation = fixture.nationalPopulation.slice(0, -1);
  fixture.gameTeamStatisticsEvidence = { ...fixture.gameTeamStatisticsEvidence, requestKeys: fixture.gameTeamStatisticsEvidence.requestKeys.slice(0, -1) };
  const result = reconcile2026RegularSeasonStatistics(fixture);
  const codes = new Set(result.blockers.map((blocker) => blocker.code));
  assert.ok(codes.has("unresolved_game_classification"));
  assert.ok(codes.has("missing_required_statistic"));
  assert.ok(codes.has("national_population_mismatch"));
  assert.ok(codes.has("game_statistics_evidence_invalid"));
});

test("is deterministic across input ordering and does not introduce weekly lineup or Captain state", () => {
  const fixture = completeFixture();
  const first = reconcile2026RegularSeasonStatistics(fixture);
  const reordered = reconcile2026RegularSeasonStatistics({
    ...fixture,
    games: [...fixture.games].reverse(),
    gameTeamStatistics: [...fixture.gameTeamStatistics].reverse(),
    nationalPopulation: [...fixture.nationalPopulation].reverse(),
    ownership: [...fixture.ownership].reverse(),
  });
  assert.deepEqual(reordered, first);
  for (const candidate of first.candidates) {
    assert.equal("week" in candidate, false);
    assert.equal("captain" in candidate, false);
    assert.equal("lineup" in candidate, false);
  }
});

test("collapses equivalent multi-league schedule rows but blocks conflicting duplicates", () => {
  const fixture = completeFixture();
  const duplicate = { ...fixture.games[0] };
  const equivalent = reconcile2026RegularSeasonStatistics({ ...fixture, games: [...fixture.games, duplicate] });
  assert.equal(equivalent.status, "ready");
  assert.equal(equivalent.eligibleGameCount, 69);

  const conflicting = reconcile2026RegularSeasonStatistics({
    ...fixture,
    games: [...fixture.games, { ...duplicate, applicationWeek: duplicate.applicationWeek + 1 }],
  });
  assert.equal(conflicting.status, "blocked");
  assert.ok(conflicting.blockers.some((blocker) => blocker.code === "conflicting_duplicate_game_identity"));
});

test("requires exact frozen schedule coverage and rejects orphan game-stat rows", () => {
  const fixture = completeFixture();
  const omittedGameId = fixture.games.find((item) => item.providerGameId !== ARMY_NAVY_2026_PROVIDER_GAME_ID
    && !CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS.includes(item.providerGameId as never)
    && item.seasonType === "regular")!.providerGameId;
  fixture.games = fixture.games.filter((item) => item.providerGameId !== omittedGameId);
  fixture.seasonScheduleEvidence = {
    ...fixture.seasonScheduleEvidence,
    normalizedSha256: hashSeasonSchedule(fixture.games),
  };
  const result = reconcile2026RegularSeasonStatistics(fixture);
  assert.equal(result.status, "blocked");
  assert.ok(result.blockers.some((blocker) => blocker.code === "schedule_coverage_mismatch"));
  assert.ok(result.blockers.some((blocker) => blocker.code === "orphan_game_statistics"
    && blocker.providerGameId === omittedGameId));
});

test("blocks duplicate candidate keys while returning a deduplicated provisional ledger", () => {
  const fixture = completeFixture();
  fixture.ownership.push({ ...fixture.ownership[0] });
  const result = reconcile2026RegularSeasonStatistics(fixture);
  assert.equal(result.status, "blocked");
  assert.ok(result.blockers.some((blocker) => blocker.code === "duplicate_award_key"));
  assert.equal(new Set(result.candidates.map((candidate) => candidate.idempotencyKey)).size, result.candidates.length);
  assert.ok(result.candidates.every((candidate) => candidate.approvalStatus === "blocked_by_finality"));
});

test("recomputes raw evidence hashes and rejects deceptive source hostnames", () => {
  const fixture = completeFixture();
  fixture.nationalPopulationEvidence = {
    ...fixture.nationalPopulationEvidence,
    rawPayload: `${fixture.nationalPopulationEvidence.rawPayload} tampered`,
    sourceUrl: "https://evilncaa.com/stats/football/fbs",
  };
  fixture.gameTeamStatisticsEvidence = {
    ...fixture.gameTeamStatisticsEvidence,
    sourceUrl: "https://notcollegefootballdata.com/games/teams",
  };
  const result = reconcile2026RegularSeasonStatistics(fixture);
  assert.equal(result.status, "blocked");
  assert.ok(result.blockers.some((blocker) => blocker.code === "national_population_evidence_invalid"));
  assert.ok(result.blockers.some((blocker) => blocker.code === "game_statistics_evidence_invalid"));
});

test("settled rule codes and points remain aligned with the authoritative scoring seed while QBR stays deferred", () => {
  const migration = readFileSync(new URL("../../supabase/migrations/20260816000001_season_scoring.sql", import.meta.url), "utf8");
  const expected: Record<string, number> = {
    TOP_3_RUSHING_TDS: 3,
    TOP_3_RECEIVING_TDS: 3,
    TOP_3_DEFENSIVE_INTERCEPTIONS: 3,
    TOP_3_DEFENSIVE_SACKS: 3,
    BOTTOM_3_RUSHING_TDS: -3,
    BOTTOM_3_RECEIVING_TDS: -3,
    TOP_3_INTERCEPTIONS_THROWN: -3,
    TOP_3_SACKS_ALLOWED: -3,
  };
  for (const [code, points] of Object.entries(expected)) {
    assert.match(migration, new RegExp(`\\('${code}',[^\\n]+, ${points}\\)`));
  }
  assert.match(migration, /\('TOP_3_QBR'/);
  assert.match(migration, /\('BOTTOM_3_QBR'/);
  const implementation = readFileSync(new URL("../../src/lib/season-statistics/types.ts", import.meta.url), "utf8");
  assert.doesNotMatch(implementation, /TOP_3_QBR|BOTTOM_3_QBR/);
});

test("the reconciliation slice is read-only and provider access remains server-only", () => {
  const reconciliation = readFileSync(new URL("../../src/lib/season-statistics/reconciliation.ts", import.meta.url), "utf8");
  const client = readFileSync(new URL("../../src/lib/cfbd/client.ts", import.meta.url), "utf8");
  assert.doesNotMatch(reconciliation, /\.insert\(|\.update\(|\.upsert\(|\.delete\(|\.rpc\(|fetch\(|process\.env/);
  assert.match(client, /^import "server-only";/);
  assert.match(client, /fetchCfbdGameTeamStatisticsWeek/);
  assert.match(client, /seasonType: "regular"/);
  assert.match(client, /classification: "fbs"/);
});

function total(teamId: number, rushingTouchdowns: number): TeamSeasonStatTotal {
  return {
    teamId,
    teamName: `Team ${String(teamId).padStart(3, "0")}`,
    transitional: false,
    eligibleGameCount: 1,
    rushingTouchdowns,
    passingTouchdowns: 0,
    defensiveInterceptions: 0,
    defensiveSacks: 0,
    interceptionsThrown: 0,
    sacksAllowed: 0,
  };
}

function completeFixture() {
  const nationalPopulation: NcaaFbsTeam[] = Array.from({ length: 138 }, (_, index) => ({
    teamId: index + 1,
    teamName: index === 0 ? "Army" : index === 1 ? "Navy" : `Team ${String(index + 1).padStart(3, "0")}`,
    transitional: index + 1 === 138,
  }));
  const rushing = new Map<number, number>([[1, 38], [2, 38], [3, 37], [136, 5], [137, 7], [138, 8]]);
  const passing = new Map<number, number>([[4, 37], [5, 36], [6, 35], [7, 4], [8, 6], [9, 7], [10, 7]]);
  const defensiveInterceptions = new Map<number, number>([[11, 21], [12, 21], [13, 19]]);
  const defensiveSacks = new Map<number, number>([[14, 51], [15, 44], [16, 44]]);
  const interceptionsThrown = new Map<number, number>([[17, 17], [18, 16], [19, 15], [20, 15]]);
  const games: SeasonGameIdentity[] = [];
  const gameTeamStatistics: NormalizedTeamGameStatistics[] = [];

  for (let homeTeamId = 1; homeTeamId <= 137; homeTeamId += 2) {
    const awayTeamId = homeTeamId + 1;
    const providerGameId = homeTeamId === 1 ? ARMY_NAVY_2026_PROVIDER_GAME_ID : String(500000 + homeTeamId);
    games.push(game({
      providerGameId,
      providerWeek: homeTeamId === 1 ? 15 : 1 + (Math.floor(homeTeamId / 2) % 13),
      applicationWeek: homeTeamId === 3 ? 0 : 1 + (Math.floor(homeTeamId / 2) % 13),
      homeTeamId,
      awayTeamId,
    }));
    gameTeamStatistics.push(
      statRow(providerGameId, homeTeamId, awayTeamId, rushing, passing, defensiveInterceptions, defensiveSacks, interceptionsThrown),
      statRow(providerGameId, awayTeamId, homeTeamId, rushing, passing, defensiveInterceptions, defensiveSacks, interceptionsThrown),
    );
  }

  for (const providerGameId of CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS) {
    games.push(game({ providerGameId, providerWeek: 14, applicationWeek: 14, homeTeamId: 1, awayTeamId: 2 }));
  }
  games.push(
    game({ providerGameId: "600001", providerWeek: 1, applicationWeek: 16, seasonType: "postseason", postseason: true, playoff: false }),
    game({ providerGameId: "600002", providerWeek: 1, applicationWeek: 17, seasonType: "postseason", postseason: true, playoff: true }),
  );

  const ownership: DraftedTeamOwnership[] = [
    owner("league-a", "Daddies", "member-a", "Randy", "team-a-1", 1),
    owner("league-b", "GHTNR", "member-b", "Keith", "team-b-1", 1),
    owner("league-a", "Daddies", "member-c", "Alex", "team-a-4", 4),
    owner("league-b", "GHTNR", "member-d", "Aaron", "team-b-4", 4),
    owner("league-a", "Daddies", "member-e", "Lennon", "team-a-11", 11),
  ];

  const independentTotals = nationalPopulation.map((team) => {
    const row = gameTeamStatistics.find((candidate) => candidate.teamId === team.teamId)!;
    return {
      teamId: team.teamId,
      rushingTouchdowns: row.rushingTouchdowns!,
      passingTouchdowns: row.passingTouchdowns!,
      defensiveInterceptions: row.defensiveInterceptions!,
      defensiveSacks: row.defensiveSacks!,
      interceptionsThrown: row.interceptionsThrown!,
      sacksAllowed: row.sacksAllowed!,
    };
  });

  const scheduleRawPayload = "frozen CFBD 2026 FBS schedule fixture";
  const seasonScheduleEvidence: SeasonScheduleEvidence = {
    sourceUrl: "https://api.collegefootballdata.com/games?year=2026&classification=fbs",
    retrievedAt: "2026-12-13T12:02:00.000Z",
    rawPayload: scheduleRawPayload,
    sha256: sha256Utf8(scheduleRawPayload),
    normalizedSha256: hashSeasonSchedule(games),
    expectedProviderGameIds: games.map((item) => item.providerGameId),
    expectedGameCount: games.length,
    providerVersion: "cfbd-api-v2@322a5538921b145c99328c44a872531a8e51d359",
  };

  return {
    season: 2026,
    games,
    seasonScheduleEvidence,
    gameTeamStatistics,
    nationalPopulation,
    nationalPopulationEvidence: { ...ncaaEvidence, normalizedSha256: hashNationalPopulation(nationalPopulation) },
    gameTeamStatisticsEvidence: {
      ...cfbdEvidence,
      normalizedSha256: hashNormalizedGameTeamStatistics(gameTeamStatistics),
      requestKeys: [...cfbdEvidence.requestKeys],
    },
    independentTotals,
    independentStatisticalEvidence: {
      ...independentEvidence,
      normalizedSha256: hashIndependentTeamSeasonTotals(independentTotals),
      sourceUrls: [...independentEvidence.sourceUrls],
    },
    ownership,
    existingAwards: [],
  };
}

function refreshScheduleEvidence(evidence: SeasonScheduleEvidence, games: SeasonGameIdentity[]) {
  return {
    ...evidence,
    normalizedSha256: hashSeasonSchedule(games),
    expectedProviderGameIds: games.map((item) => item.providerGameId),
    expectedGameCount: games.length,
  };
}

function statRow(
  providerGameId: string,
  teamId: number,
  opponentTeamId: number,
  rushing: Map<number, number>,
  passing: Map<number, number>,
  defensiveInterceptions: Map<number, number>,
  defensiveSacks: Map<number, number>,
  interceptionsThrown: Map<number, number>,
): NormalizedTeamGameStatistics {
  return {
    providerGameId,
    teamId,
    teamName: teamId === 1 ? "Army" : teamId === 2 ? "Navy" : `Team ${String(teamId).padStart(3, "0")}`,
    opponentTeamId,
    rushingTouchdowns: rushing.get(teamId) ?? 20,
    passingTouchdowns: passing.get(teamId) ?? 20,
    defensiveInterceptions: defensiveInterceptions.get(teamId) ?? 5,
    defensiveSacks: defensiveSacks.get(teamId) ?? 10,
    interceptionsThrown: interceptionsThrown.get(teamId) ?? 5,
    sacksAllowed: defensiveSacks.get(opponentTeamId) ?? 10,
  };
}

function owner(
  leagueId: string,
  leagueName: string,
  leagueMemberId: string,
  ownerName: string,
  teamId: string,
  providerTeamId: number,
): DraftedTeamOwnership {
  return {
    leagueId,
    leagueName,
    leagueMemberId,
    ownerName,
    teamId,
    providerTeamId,
    teamName: providerTeamId === 1 ? "Army" : `Team ${String(providerTeamId).padStart(3, "0")}`,
  };
}
