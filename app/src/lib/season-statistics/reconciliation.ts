import {
  ARMY_NAVY_2026_PROVIDER_GAME_ID,
  CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS,
  STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
  classify2026SeasonGame,
} from "./classification.ts";
import {
  SETTLED_STATISTICAL_RULES,
  type DraftedTeamOwnership,
  type ExistingSeasonAward,
  type GameTeamStatisticsEvidence,
  type IndependentStatisticalEvidence,
  type IndependentTeamSeasonTotal,
  type NationalStatisticalRanking,
  type NationalPopulationEvidence,
  type NcaaFbsTeam,
  type NormalizedTeamGameStatistics,
  type RankedTeamStatistic,
  type SeasonScheduleEvidence,
  type SeasonGameIdentity,
  type StatisticalAwardCandidate,
  type StatisticalFinalityBlocker,
  type StatisticalMetric,
  type StatisticalReconciliationResult,
  type TeamSeasonStatTotal,
} from "./types.ts";
import { build2026CfbdGameTeamStatsRequestPlan } from "./cfbd.ts";
import {
  hashIndependentTeamSeasonTotals,
  hashNationalPopulation,
  hashNormalizedGameTeamStatistics,
  hashSeasonSchedule,
  sha256Utf8,
} from "./evidence.ts";

export const STATISTICAL_SEASON_CUTOFF_2026 = "2026-12-12";
export const NCAA_FBS_POPULATION_SOURCE_URL = "https://www.ncaa.com/stats/football/fbs";
export const CFBD_GAME_TEAM_STATS_SOURCE_URL = "https://apinext.collegefootballdata.com/api/games";

interface ReconcileStatisticalSeasonInput {
  season: number;
  games: SeasonGameIdentity[];
  seasonScheduleEvidence: SeasonScheduleEvidence;
  gameTeamStatistics: NormalizedTeamGameStatistics[];
  nationalPopulation: NcaaFbsTeam[];
  nationalPopulationEvidence: NationalPopulationEvidence;
  gameTeamStatisticsEvidence: GameTeamStatisticsEvidence;
  independentTotals: IndependentTeamSeasonTotal[];
  independentStatisticalEvidence: IndependentStatisticalEvidence;
  ownership: DraftedTeamOwnership[];
  existingAwards?: ExistingSeasonAward[];
}

const metrics: StatisticalMetric[] = [
  "rushingTouchdowns",
  "passingTouchdowns",
  "defensiveInterceptions",
  "defensiveSacks",
  "interceptionsThrown",
  "sacksAllowed",
];

export function reconcile2026RegularSeasonStatistics(
  input: ReconcileStatisticalSeasonInput,
): StatisticalReconciliationResult {
  const blockers: StatisticalFinalityBlocker[] = [];
  if (input.season !== 2026) {
    blockers.push({ code: "season_mismatch", message: `Expected season 2026 but received ${input.season}.` });
  }

  validatePopulationEvidence(input.nationalPopulationEvidence, input.nationalPopulation, blockers);
  validateGameStatisticsEvidence(input.gameTeamStatisticsEvidence, input.gameTeamStatistics, blockers);
  validateIndependentStatisticalEvidence(input.independentStatisticalEvidence, input.independentTotals, blockers);
  const populationById = new Map<number, NcaaFbsTeam>();
  for (const team of input.nationalPopulation) {
    if (populationById.has(team.teamId)) {
      blockers.push({ code: "duplicate_population_team", teamId: team.teamId, message: `FBS population repeats team ${team.teamName}.` });
    }
    populationById.set(team.teamId, team);
  }
  if (populationById.size !== input.nationalPopulationEvidence.expectedTeamCount) {
    blockers.push({
      code: "national_population_mismatch",
      message: `The frozen NCAA evidence expects ${input.nationalPopulationEvidence.expectedTeamCount} unique FBS teams but received ${populationById.size}.`,
    });
  }

  const games = deduplicateGames(input.games, blockers);
  validateSeasonScheduleEvidence(input.seasonScheduleEvidence, games, blockers);
  const classificationDecisions = games.map(classify2026SeasonGame);
  for (const decision of classificationDecisions) {
    if (decision.classification === "unresolved") {
      blockers.push({
        code: "unresolved_game_classification",
        providerGameId: decision.providerGameId,
        message: decision.reason,
      });
    }
  }

  const gameIds = new Set(games.map((game) => game.providerGameId));
  for (const id of [ARMY_NAVY_2026_PROVIDER_GAME_ID, ...CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS]) {
    if (!gameIds.has(id)) {
      blockers.push({
        code: "classification_evidence_incomplete",
        providerGameId: id,
        message: `The authoritative schedule is missing required exact-ID classification evidence for game ${id}.`,
      });
    }
  }

  const armyNavy = games.find((game) => game.providerGameId === ARMY_NAVY_2026_PROVIDER_GAME_ID);
  if (armyNavy && armyNavy.status !== "final") {
    blockers.push({
      code: "army_navy_not_final",
      providerGameId: armyNavy.providerGameId,
      message: `Army–Navy is part of the regular-season window and is ${armyNavy.status}, not final.`,
    });
  }

  const decisionByGameId = new Map(classificationDecisions.map((decision) => [decision.providerGameId, decision]));
  const eligibleGames = games.filter((game) => decisionByGameId.get(game.providerGameId)?.classification === "regular_season" && game.status !== "canceled");
  const excludedGameCount = games.length - eligibleGames.length;
  for (const game of eligibleGames) {
    if (game.providerGameId !== ARMY_NAVY_2026_PROVIDER_GAME_ID && game.status !== "final") {
      blockers.push({
        code: "eligible_game_not_final",
        providerGameId: game.providerGameId,
        message: `Eligible regular-season game ${game.providerGameId} is ${game.status}, not final.`,
      });
    }
  }

  const eligibleFinalGameIds = new Set(eligibleGames.filter((game) => game.status === "final").map((game) => game.providerGameId));
  const scheduleGameIds = new Set(games.map((game) => game.providerGameId));
  const statisticsByGameAndTeam = new Map<string, NormalizedTeamGameStatistics>();
  for (const row of input.gameTeamStatistics) {
    if (!scheduleGameIds.has(row.providerGameId)) {
      blockers.push({
        code: "orphan_game_statistics",
        providerGameId: row.providerGameId,
        teamId: row.teamId,
        message: `Game-level statistics reference provider game ${row.providerGameId}, which is absent from the frozen authoritative schedule.`,
      });
      continue;
    }
    if (!eligibleFinalGameIds.has(row.providerGameId)) continue;
    const key = `${row.providerGameId}:${row.teamId}`;
    if (statisticsByGameAndTeam.has(key)) {
      blockers.push({
        code: "duplicate_team_game_statistics",
        providerGameId: row.providerGameId,
        teamId: row.teamId,
        message: `Statistics repeat game ${row.providerGameId} and team ${row.teamName}.`,
      });
      continue;
    }
    statisticsByGameAndTeam.set(key, row);
  }

  const totalsByTeamId = new Map<number, TeamSeasonStatTotal>();
  for (const team of input.nationalPopulation) {
    totalsByTeamId.set(team.teamId, {
      teamId: team.teamId,
      teamName: team.teamName,
      transitional: team.transitional,
      eligibleGameCount: 0,
      rushingTouchdowns: 0,
      passingTouchdowns: 0,
      defensiveInterceptions: 0,
      defensiveSacks: 0,
      interceptionsThrown: 0,
      sacksAllowed: 0,
    });
  }

  for (const game of eligibleGames.filter((item) => item.status === "final")) {
    const fbsParticipants = [game.homeTeamId, game.awayTeamId]
      .filter((teamId): teamId is number => teamId !== null && populationById.has(teamId));
    for (const teamId of fbsParticipants) {
      const row = statisticsByGameAndTeam.get(`${game.providerGameId}:${teamId}`);
      if (!row) {
        blockers.push({
          code: "missing_team_game_statistics",
          providerGameId: game.providerGameId,
          teamId,
          message: `Missing game-level statistics for FBS team ${teamId} in game ${game.providerGameId}.`,
        });
        continue;
      }
      const opponentTeamId = game.homeTeamId === teamId ? game.awayTeamId : game.homeTeamId;
      if (opponentTeamId === null || row.opponentTeamId !== opponentTeamId) {
        blockers.push({
          code: "mismatched_team_game_statistics",
          providerGameId: game.providerGameId,
          teamId,
          message: `Game ${game.providerGameId} team ${row.teamName} statistics identify opponent ${row.opponentTeamId}, not authoritative opponent ${String(opponentTeamId)}.`,
        });
        continue;
      }
      const missing = metrics.filter((metric) => row[metric] === null);
      if (missing.length > 0) {
        blockers.push({
          code: "missing_required_statistic",
          providerGameId: game.providerGameId,
          teamId,
          message: `Game ${game.providerGameId} team ${row.teamName} is missing ${missing.join(", ")}; no zero was inferred.`,
        });
        continue;
      }

      const total = totalsByTeamId.get(teamId);
      if (!total) continue;
      total.eligibleGameCount += 1;
      for (const metric of metrics) total[metric] += row[metric] as number;
    }
  }

  for (const total of totalsByTeamId.values()) {
    if (total.eligibleGameCount === 0) {
      blockers.push({
        code: "team_has_no_eligible_games",
        teamId: total.teamId,
        message: `NCAA FBS population team ${total.teamName} has no complete eligible regular-season game evidence.`,
      });
    }
  }

  const totals = [...totalsByTeamId.values()].sort((left, right) => left.teamName.localeCompare(right.teamName));
  reconcileIndependentTotals(totals, input.independentTotals, blockers);
  const rankings = buildNationalRankings(totals);
  validateCandidateKeys(rankings, input.ownership, input.existingAwards ?? [], blockers);
  const ready = blockers.length === 0;
  const candidates = buildCandidates({
    rankings,
    ownership: input.ownership,
    existingAwards: input.existingAwards ?? [],
    sourceUrls: [
      input.seasonScheduleEvidence.sourceUrl,
      input.nationalPopulationEvidence.sourceUrl,
      input.gameTeamStatisticsEvidence.sourceUrl,
      ...input.independentStatisticalEvidence.sourceUrls,
    ],
    approvalStatus: ready ? "pending_commissioner_approval" : "blocked_by_finality",
  });

  return {
    status: ready ? "ready" : "blocked",
    evidenceVersion: STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
    populationSize: populationById.size,
    eligibleGameCount: eligibleGames.length,
    excludedGameCount,
    blockers: deduplicateBlockers(blockers),
    totals,
    rankings,
    candidates,
  };
}

function deduplicateGames(
  games: SeasonGameIdentity[],
  blockers: StatisticalFinalityBlocker[],
) {
  const byProviderId = new Map<string, SeasonGameIdentity>();
  for (const game of games) {
    const existing = byProviderId.get(game.providerGameId);
    if (!existing) {
      byProviderId.set(game.providerGameId, game);
      continue;
    }
    if (JSON.stringify(gameIdentityFields(existing)) !== JSON.stringify(gameIdentityFields(game))) {
      blockers.push({
        code: "conflicting_duplicate_game_identity",
        providerGameId: game.providerGameId,
        message: `Provider game ${game.providerGameId} appears more than once with conflicting schedule/classification fields.`,
      });
    }
  }
  return [...byProviderId.values()].sort((left, right) => left.providerGameId.localeCompare(right.providerGameId));
}

function gameIdentityFields(game: SeasonGameIdentity) {
  return {
    season: game.season,
    providerWeek: game.providerWeek,
    applicationWeek: game.applicationWeek,
    seasonType: game.seasonType,
    status: game.status,
    postseason: game.postseason,
    playoff: game.playoff,
    homeTeamId: game.homeTeamId,
    awayTeamId: game.awayTeamId,
  };
}

function validateGameStatisticsEvidence(
  evidence: GameTeamStatisticsEvidence,
  statistics: NormalizedTeamGameStatistics[],
  blockers: StatisticalFinalityBlocker[],
) {
  const expected = build2026CfbdGameTeamStatsRequestPlan().map((request) => request.evidenceKey).sort();
  const actual = [...new Set(evidence.requestKeys)].sort();
  const validTimestamp = Number.isFinite(Date.parse(evidence.retrievedAt));
  const validHash = evidence.rawPayload.length > 0 && evidence.sha256 === sha256Utf8(evidence.rawPayload);
  const validUrl = isAuthoritativeHostname(evidence.sourceUrl, "collegefootballdata.com");
  if (
    !validTimestamp
    || !validHash
    || evidence.normalizedSha256 !== hashNormalizedGameTeamStatistics(statistics)
    || !validUrl
    || !evidence.providerVersion.trim()
    || evidence.requestKeys.length !== actual.length
    || JSON.stringify(actual) !== JSON.stringify(expected)
  ) {
    blockers.push({
      code: "game_statistics_evidence_invalid",
      message: "Game statistics require one frozen, hashed CFBD evidence response for each bounded 2026 regular-season FBS week request.",
    });
  }
}

function validateIndependentStatisticalEvidence(
  evidence: IndependentStatisticalEvidence,
  totals: IndependentTeamSeasonTotal[],
  blockers: StatisticalFinalityBlocker[],
) {
  const validTimestamp = Number.isFinite(Date.parse(evidence.retrievedAt));
  const validHash = evidence.rawPayload.length > 0 && evidence.sha256 === sha256Utf8(evidence.rawPayload);
  const validUrls = evidence.sourceUrls.length > 0
    && evidence.sourceUrls.every((sourceUrl) => isAuthoritativeHostname(sourceUrl, "ncaa.com"));
  if (
    !validTimestamp
    || !validHash
    || evidence.normalizedSha256 !== hashIndependentTeamSeasonTotals(totals)
    || !validUrls
    || evidence.passingTouchdownDefinition !== "team_offensive_passing_touchdowns"
  ) {
    blockers.push({
      code: "independent_statistical_evidence_invalid",
      message: "Independent NCAA totals require frozen source URLs, retrieval time, SHA-256, and the approved offensive passing-touchdown definition.",
    });
  }
}

function reconcileIndependentTotals(
  totals: TeamSeasonStatTotal[],
  independentTotals: IndependentTeamSeasonTotal[],
  blockers: StatisticalFinalityBlocker[],
) {
  const independentByTeamId = new Map<number, IndependentTeamSeasonTotal>();
  for (const total of independentTotals) {
    if (independentByTeamId.has(total.teamId)) {
      blockers.push({
        code: "independent_statistical_reconciliation_failed",
        teamId: total.teamId,
        message: `Independent NCAA totals repeat team ${total.teamId}.`,
      });
    }
    independentByTeamId.set(total.teamId, total);
  }

  const totalIds = new Set(totals.map((total) => total.teamId));
  for (const total of totals) {
    const control = independentByTeamId.get(total.teamId);
    if (!control) {
      blockers.push({
        code: "independent_statistical_reconciliation_failed",
        teamId: total.teamId,
        message: `Independent NCAA totals are missing team ${total.teamName}.`,
      });
      continue;
    }
    for (const metric of metrics) {
      if (!Number.isFinite(control[metric]) || control[metric] < 0 || control[metric] !== total[metric]) {
        blockers.push({
          code: "independent_statistical_reconciliation_failed",
          teamId: total.teamId,
          message: `Independent NCAA ${metric} for ${total.teamName} (${String(control[metric])}) does not match game-level total ${total[metric]}.`,
        });
      }
    }
  }
  for (const teamId of independentByTeamId.keys()) {
    if (!totalIds.has(teamId)) {
      blockers.push({
        code: "independent_statistical_reconciliation_failed",
        teamId,
        message: `Independent NCAA totals include team ${teamId}, which is absent from the verified FBS population.`,
      });
    }
  }
}

function validatePopulationEvidence(
  evidence: NationalPopulationEvidence,
  population: NcaaFbsTeam[],
  blockers: StatisticalFinalityBlocker[],
) {
  const validTimestamp = Number.isFinite(Date.parse(evidence.retrievedAt));
  const validHash = evidence.rawPayload.length > 0 && evidence.sha256 === sha256Utf8(evidence.rawPayload);
  const validCount = Number.isInteger(evidence.expectedTeamCount) && evidence.expectedTeamCount > 0;
  const validUrl = isAuthoritativeHostname(evidence.sourceUrl, "ncaa.com");
  if (!validTimestamp || !validHash || evidence.normalizedSha256 !== hashNationalPopulation(population) || !validCount || !validUrl) {
    blockers.push({
      code: "national_population_evidence_invalid",
      message: "The NCAA FBS population requires an ncaa.com source URL, retrieval timestamp, SHA-256, and positive expected team count.",
    });
  }
}

function validateSeasonScheduleEvidence(
  evidence: SeasonScheduleEvidence,
  games: SeasonGameIdentity[],
  blockers: StatisticalFinalityBlocker[],
) {
  const expectedIds = [...new Set(evidence.expectedProviderGameIds)].sort();
  const actualIds = games.map((game) => game.providerGameId).sort();
  const validTimestamp = Number.isFinite(Date.parse(evidence.retrievedAt));
  const validHash = evidence.rawPayload.length > 0 && evidence.sha256 === sha256Utf8(evidence.rawPayload);
  const validCount = Number.isInteger(evidence.expectedGameCount) && evidence.expectedGameCount > 0;
  const validUrl = isAuthoritativeHostname(evidence.sourceUrl, "collegefootballdata.com");
  if (
    !validTimestamp
    || !validHash
    || evidence.normalizedSha256 !== hashSeasonSchedule(games)
    || !validCount
    || !validUrl
    || !evidence.providerVersion.trim()
    || evidence.expectedProviderGameIds.length !== expectedIds.length
    || evidence.expectedGameCount !== expectedIds.length
  ) {
    blockers.push({
      code: "schedule_evidence_invalid",
      message: "The authoritative schedule requires frozen raw content, a matching content hash, normalized hash, provider version, and unique expected provider identities.",
    });
  }
  if (JSON.stringify(actualIds) !== JSON.stringify(expectedIds)) {
    blockers.push({
      code: "schedule_coverage_mismatch",
      message: `The frozen schedule expects ${expectedIds.length} provider games but the reconciliation input contains ${actualIds.length} different provider identities.`,
    });
  }
}

function isAuthoritativeHostname(sourceUrl: string, rootHostname: string) {
  try {
    const hostname = new URL(sourceUrl).hostname.toLowerCase();
    return hostname === rootHostname || hostname.endsWith(`.${rootHostname}`);
  } catch {
    return false;
  }
}

export function rankTeamStatistic(
  totals: TeamSeasonStatTotal[],
  metric: StatisticalMetric,
  direction: "highest" | "lowest",
): RankedTeamStatistic[] {
  const sorted = totals
    .map((team) => ({ teamId: team.teamId, teamName: team.teamName, value: team[metric], rank: 0 }))
    .sort((left, right) => {
      const valueOrder = direction === "highest" ? right.value - left.value : left.value - right.value;
      return valueOrder || left.teamName.localeCompare(right.teamName) || left.teamId - right.teamId;
    });

  let previousValue: number | null = null;
  let previousRank = 0;
  return sorted.map((team, index) => {
    const rank = previousValue !== null && team.value === previousValue ? previousRank : index + 1;
    previousValue = team.value;
    previousRank = rank;
    return { ...team, rank };
  });
}

function buildNationalRankings(totals: TeamSeasonStatTotal[]): NationalStatisticalRanking[] {
  return Object.entries(SETTLED_STATISTICAL_RULES).map(([ruleCode, definition]) => {
    const allTeams = rankTeamStatistic(totals, definition.metric, definition.direction);
    return {
      ruleCode: ruleCode as keyof typeof SETTLED_STATISTICAL_RULES,
      metric: definition.metric,
      direction: definition.direction,
      qualifiers: allTeams.filter((team) => team.rank <= 3),
      allTeams,
    };
  });
}

function buildCandidates({
  rankings,
  ownership,
  existingAwards,
  sourceUrls,
  approvalStatus,
}: {
  rankings: NationalStatisticalRanking[];
  ownership: DraftedTeamOwnership[];
  existingAwards: ExistingSeasonAward[];
  sourceUrls: string[];
  approvalStatus: StatisticalAwardCandidate["approvalStatus"];
}) {
  const awardsByKey = new Map(existingAwards.map((award) => [award.idempotencyKey, award]));
  const emittedKeys = new Set<string>();
  const candidates: StatisticalAwardCandidate[] = [];
  for (const ranking of rankings) {
    for (const qualifier of ranking.qualifiers) {
      for (const owner of ownership.filter((row) => row.providerTeamId === qualifier.teamId)) {
        const idempotencyKey = `season-award:2026:${owner.leagueId}:${owner.teamId}:${ranking.ruleCode}`;
        if (emittedKeys.has(idempotencyKey)) continue;
        emittedKeys.add(idempotencyKey);
        const existing = awardsByKey.get(idempotencyKey);
        candidates.push({
          ...owner,
          ruleCode: ranking.ruleCode,
          points: SETTLED_STATISTICAL_RULES[ranking.ruleCode].points,
          nationalRank: qualifier.rank,
          statisticValue: qualifier.value,
          finalSeasonCutoff: STATISTICAL_SEASON_CUTOFF_2026,
          classificationEvidenceVersion: STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
          sourceUrls: [...sourceUrls],
          existingAwardStatus: existing ? (existing.active ? "active" : "voided") : "missing",
          idempotencyKey,
          approvalStatus,
        });
      }
    }
  }
  return candidates.sort((left, right) =>
    `${left.leagueId}:${left.teamId}:${left.ruleCode}`.localeCompare(`${right.leagueId}:${right.teamId}:${right.ruleCode}`),
  );
}

function validateCandidateKeys(
  rankings: NationalStatisticalRanking[],
  ownership: DraftedTeamOwnership[],
  existingAwards: ExistingSeasonAward[],
  blockers: StatisticalFinalityBlocker[],
) {
  const seenCandidateKeys = new Set<string>();
  for (const ranking of rankings) {
    const qualifyingTeamIds = new Set(ranking.qualifiers.map((qualifier) => qualifier.teamId));
    for (const owner of ownership) {
      if (!qualifyingTeamIds.has(owner.providerTeamId)) continue;
      const key = `season-award:2026:${owner.leagueId}:${owner.teamId}:${ranking.ruleCode}`;
      if (seenCandidateKeys.has(key)) {
        blockers.push({
          code: "duplicate_award_key",
          teamId: owner.providerTeamId,
          message: `Candidate ownership produces duplicate idempotency key ${key}.`,
        });
      }
      seenCandidateKeys.add(key);
    }
  }

  const seenExistingKeys = new Set<string>();
  for (const award of existingAwards) {
    if (seenExistingKeys.has(award.idempotencyKey)) {
      blockers.push({
        code: "duplicate_award_key",
        message: `Existing season-award evidence repeats idempotency key ${award.idempotencyKey}.`,
      });
    }
    seenExistingKeys.add(award.idempotencyKey);
  }
}

function deduplicateBlockers(blockers: StatisticalFinalityBlocker[]) {
  const byIdentity = new Map<string, StatisticalFinalityBlocker>();
  for (const blocker of blockers) {
    const key = `${blocker.code}:${blocker.providerGameId ?? ""}:${blocker.teamId ?? ""}:${blocker.message}`;
    byIdentity.set(key, blocker);
  }
  return [...byIdentity.values()];
}
