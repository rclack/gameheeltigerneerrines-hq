export const SETTLED_STATISTICAL_RULES = {
  TOP_3_RUSHING_TDS: { metric: "rushingTouchdowns", direction: "highest", points: 3 },
  TOP_3_RECEIVING_TDS: { metric: "passingTouchdowns", direction: "highest", points: 3 },
  TOP_3_DEFENSIVE_INTERCEPTIONS: { metric: "defensiveInterceptions", direction: "highest", points: 3 },
  TOP_3_DEFENSIVE_SACKS: { metric: "defensiveSacks", direction: "highest", points: 3 },
  BOTTOM_3_RUSHING_TDS: { metric: "rushingTouchdowns", direction: "lowest", points: -3 },
  BOTTOM_3_RECEIVING_TDS: { metric: "passingTouchdowns", direction: "lowest", points: -3 },
  TOP_3_INTERCEPTIONS_THROWN: { metric: "interceptionsThrown", direction: "highest", points: -3 },
  TOP_3_SACKS_ALLOWED: { metric: "sacksAllowed", direction: "highest", points: -3 },
} as const;

export type StatisticalRuleCode = keyof typeof SETTLED_STATISTICAL_RULES;
export type StatisticalMetric = (typeof SETTLED_STATISTICAL_RULES)[StatisticalRuleCode]["metric"];
export type RankingDirection = "highest" | "lowest";

export type SeasonGameClassification =
  | "regular_season"
  | "conference_championship"
  | "bowl"
  | "cfp"
  | "excluded"
  | "unresolved";

export type SeasonGameStatus = "scheduled" | "in_progress" | "final" | "postponed" | "canceled";

export interface SeasonGameIdentity {
  providerGameId: string;
  season: number;
  providerWeek: number;
  applicationWeek: number;
  seasonType: string | null;
  status: SeasonGameStatus;
  postseason: boolean | null;
  playoff: boolean | null;
  homeTeamId: number | null;
  awayTeamId: number | null;
}

export interface ExplicitGameClassification {
  providerGameId: string;
  classification: Exclude<SeasonGameClassification, "unresolved">;
  label: string;
  sourceUrl: string;
}

export interface GameClassificationDecision {
  providerGameId: string;
  classification: SeasonGameClassification;
  evidenceVersion: string;
  sourceUrl: string | null;
  reason: string;
}

export interface NcaaFbsTeam {
  teamId: number;
  teamName: string;
  transitional: boolean;
}

export interface NationalPopulationEvidence {
  sourceUrl: string;
  retrievedAt: string;
  rawPayload: string;
  sha256: string;
  normalizedSha256: string;
  expectedTeamCount: number;
}

export interface SeasonScheduleEvidence {
  sourceUrl: string;
  retrievedAt: string;
  rawPayload: string;
  sha256: string;
  normalizedSha256: string;
  expectedProviderGameIds: string[];
  expectedGameCount: number;
  providerVersion: string;
}

export interface GameTeamStatisticsEvidence {
  sourceUrl: string;
  retrievedAt: string;
  rawPayload: string;
  sha256: string;
  normalizedSha256: string;
  requestKeys: string[];
  providerVersion: string;
}

export interface IndependentStatisticalEvidence {
  sourceUrls: string[];
  retrievedAt: string;
  rawPayload: string;
  sha256: string;
  normalizedSha256: string;
  passingTouchdownDefinition: "team_offensive_passing_touchdowns";
}

export interface IndependentTeamSeasonTotal {
  teamId: number;
  rushingTouchdowns: number;
  passingTouchdowns: number;
  defensiveInterceptions: number;
  defensiveSacks: number;
  interceptionsThrown: number;
  sacksAllowed: number;
}

export interface NormalizedTeamGameStatistics {
  providerGameId: string;
  teamId: number;
  teamName: string;
  opponentTeamId: number;
  rushingTouchdowns: number | null;
  passingTouchdowns: number | null;
  defensiveInterceptions: number | null;
  defensiveSacks: number | null;
  interceptionsThrown: number | null;
  sacksAllowed: number | null;
}

export interface TeamSeasonStatTotal {
  teamId: number;
  teamName: string;
  transitional: boolean;
  eligibleGameCount: number;
  rushingTouchdowns: number;
  passingTouchdowns: number;
  defensiveInterceptions: number;
  defensiveSacks: number;
  interceptionsThrown: number;
  sacksAllowed: number;
}

export interface RankedTeamStatistic {
  teamId: number;
  teamName: string;
  value: number;
  rank: number;
}

export interface NationalStatisticalRanking {
  ruleCode: StatisticalRuleCode;
  metric: StatisticalMetric;
  direction: RankingDirection;
  qualifiers: RankedTeamStatistic[];
  allTeams: RankedTeamStatistic[];
}

export interface DraftedTeamOwnership {
  leagueId: string;
  leagueName: string;
  leagueMemberId: string;
  ownerName: string;
  teamId: string;
  providerTeamId: number;
  teamName: string;
}

export interface ExistingSeasonAward {
  idempotencyKey: string;
  active: boolean;
}

export interface StatisticalAwardCandidate {
  leagueId: string;
  leagueName: string;
  leagueMemberId: string;
  ownerName: string;
  teamId: string;
  providerTeamId: number;
  teamName: string;
  ruleCode: StatisticalRuleCode;
  points: number;
  nationalRank: number;
  statisticValue: number;
  finalSeasonCutoff: string;
  classificationEvidenceVersion: string;
  sourceUrls: string[];
  existingAwardStatus: "missing" | "active" | "voided";
  idempotencyKey: string;
  approvalStatus: "blocked_by_finality" | "pending_commissioner_approval";
}

export type StatisticalFinalityBlockerCode =
  | "season_mismatch"
  | "army_navy_not_final"
  | "eligible_game_not_final"
  | "unresolved_game_classification"
  | "classification_evidence_incomplete"
  | "schedule_evidence_invalid"
  | "schedule_coverage_mismatch"
  | "conflicting_duplicate_game_identity"
  | "national_population_evidence_invalid"
  | "game_statistics_evidence_invalid"
  | "independent_statistical_evidence_invalid"
  | "independent_statistical_reconciliation_failed"
  | "national_population_mismatch"
  | "duplicate_population_team"
  | "missing_team_game_statistics"
  | "duplicate_team_game_statistics"
  | "orphan_game_statistics"
  | "mismatched_team_game_statistics"
  | "missing_required_statistic"
  | "team_has_no_eligible_games"
  | "duplicate_award_key";

export interface StatisticalFinalityBlocker {
  code: StatisticalFinalityBlockerCode;
  message: string;
  providerGameId?: string;
  teamId?: number;
}

export interface StatisticalReconciliationResult {
  status: "ready" | "blocked";
  evidenceVersion: string;
  populationSize: number;
  eligibleGameCount: number;
  excludedGameCount: number;
  blockers: StatisticalFinalityBlocker[];
  totals: TeamSeasonStatTotal[];
  rankings: NationalStatisticalRanking[];
  candidates: StatisticalAwardCandidate[];
}
