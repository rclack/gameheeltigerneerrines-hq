import type { NormalizedTeamGameStatistics } from "./types.ts";

export const CFBD_GAME_TEAM_STATS_ENDPOINT = "/games/teams";

export interface CfbdGameTeamStatsRequest {
  evidenceKey: string;
  endpoint: typeof CFBD_GAME_TEAM_STATS_ENDPOINT;
  params: {
    year: string;
    week: string;
    seasonType: "regular";
    classification: "fbs";
  };
}

export function build2026CfbdGameTeamStatsRequestPlan(): CfbdGameTeamStatsRequest[] {
  return Array.from({ length: 15 }, (_, index) => {
    const week = index + 1;
    return {
      evidenceKey: `cfbd:games-teams:2026:regular:fbs:week-${week}`,
      endpoint: CFBD_GAME_TEAM_STATS_ENDPOINT,
      params: { year: "2026", week: String(week), seasonType: "regular", classification: "fbs" },
    };
  });
}

type RawStat = { category: string; stat: string };
type RawTeam = {
  teamId: number;
  team: string;
  homeAway: "home" | "away";
  stats: RawStat[];
};

const categoryAliases = {
  rushingTouchdowns: ["rushingtds", "rushingtouchdowns"],
  passingTouchdowns: ["passingtds", "passingtouchdowns"],
  defensiveInterceptions: ["passesintercepted", "defensiveinterceptions"],
  defensiveSacks: ["sacks", "defensivesacks"],
  interceptionsThrown: ["interceptions", "interceptionsthrown"],
} as const;

export function parseCfbdGameTeamStatistics(payload: unknown): NormalizedTeamGameStatistics[] {
  if (!Array.isArray(payload)) throw new Error("CFBD game-team statistics response is not an array.");

  const normalized: NormalizedTeamGameStatistics[] = [];
  for (const value of payload) {
    if (!isRecord(value) || !Number.isInteger(value.id) || !Array.isArray(value.teams)) {
      throw new Error("CFBD game-team statistics contains a malformed game.");
    }
    if (value.teams.length !== 2) {
      throw new Error(`CFBD game ${String(value.id)} must contain exactly two team-stat records.`);
    }

    const teams = value.teams.map((team) => parseRawTeam(value.id as number, team));
    if (teams[0].teamId === teams[1].teamId) {
      throw new Error(`CFBD game ${String(value.id)} contains duplicate team identities.`);
    }
    if (new Set(teams.map((team) => team.homeAway)).size !== 2) {
      throw new Error(`CFBD game ${String(value.id)} must contain one home and one away team-stat record.`);
    }

    for (let index = 0; index < teams.length; index += 1) {
      const team = teams[index];
      const opponent = teams[index === 0 ? 1 : 0];
      normalized.push({
        providerGameId: String(value.id),
        teamId: team.teamId,
        teamName: team.team,
        opponentTeamId: opponent.teamId,
        rushingTouchdowns: readCategory(team.stats, categoryAliases.rushingTouchdowns),
        passingTouchdowns: readCategory(team.stats, categoryAliases.passingTouchdowns),
        defensiveInterceptions: readCategory(team.stats, categoryAliases.defensiveInterceptions),
        defensiveSacks: readCategory(team.stats, categoryAliases.defensiveSacks),
        interceptionsThrown: readCategory(team.stats, categoryAliases.interceptionsThrown),
        sacksAllowed: readCategory(opponent.stats, categoryAliases.defensiveSacks),
      });
    }

    const firstThrown = readCategory(teams[0].stats, categoryAliases.interceptionsThrown);
    const secondDefensive = readCategory(teams[1].stats, categoryAliases.defensiveInterceptions);
    const secondThrown = readCategory(teams[1].stats, categoryAliases.interceptionsThrown);
    const firstDefensive = readCategory(teams[0].stats, categoryAliases.defensiveInterceptions);
    if (firstThrown !== null && secondDefensive !== null && firstThrown !== secondDefensive) {
      throw new Error(`CFBD game ${String(value.id)} has conflicting interception totals between opponents.`);
    }
    if (secondThrown !== null && firstDefensive !== null && secondThrown !== firstDefensive) {
      throw new Error(`CFBD game ${String(value.id)} has conflicting interception totals between opponents.`);
    }
  }

  return normalized.sort((left, right) =>
    left.providerGameId.localeCompare(right.providerGameId) || left.teamId - right.teamId,
  );
}

function parseRawTeam(gameId: number, value: unknown): RawTeam {
  if (!isRecord(value) || !Number.isInteger(value.teamId) || typeof value.team !== "string" || !value.team.trim() || !["home", "away"].includes(String(value.homeAway)) || !Array.isArray(value.stats)) {
    throw new Error(`CFBD game ${String(gameId)} contains a malformed team-stat record.`);
  }
  const stats = value.stats.map((stat) => {
    if (!isRecord(stat) || typeof stat.category !== "string" || typeof stat.stat !== "string") {
      throw new Error(`CFBD game ${String(gameId)} contains a malformed statistic.`);
    }
    return { category: stat.category, stat: stat.stat };
  });
  return { teamId: value.teamId as number, team: value.team.trim(), homeAway: value.homeAway as "home" | "away", stats };
}

function readCategory(stats: RawStat[], aliases: readonly string[]): number | null {
  const matches = stats.filter((stat) => aliases.includes(normalizeCategory(stat.category) as never));
  if (matches.length === 0) return null;
  if (matches.length > 1) {
    throw new Error(`CFBD returned duplicate values for statistical category ${matches[0].category}.`);
  }
  return parseNonNegativeInteger(matches[0].stat);
}

function parseNonNegativeInteger(value: string): number {
  const normalized = value.trim();
  if (!/^(?:0|[1-9]\d*)(?:\.0+)?$/.test(normalized)) {
    throw new Error(`CFBD returned invalid numeric statistic ${String(value)}.`);
  }
  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed)) throw new Error(`CFBD returned invalid numeric statistic ${String(value)}.`);
  return parsed;
}

function normalizeCategory(value: string) {
  return value.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
