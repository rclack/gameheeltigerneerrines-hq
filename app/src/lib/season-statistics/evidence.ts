import { createHash } from "node:crypto";

import type {
  IndependentTeamSeasonTotal,
  NcaaFbsTeam,
  NormalizedTeamGameStatistics,
  SeasonGameIdentity,
} from "./types.ts";

export function hashNationalPopulation(population: NcaaFbsTeam[]) {
  return sha256CanonicalJson([...population].sort((left, right) => left.teamId - right.teamId));
}

export function hashNormalizedGameTeamStatistics(statistics: NormalizedTeamGameStatistics[]) {
  return sha256CanonicalJson([...statistics].sort((left, right) =>
    left.providerGameId.localeCompare(right.providerGameId) || left.teamId - right.teamId));
}

export function hashIndependentTeamSeasonTotals(totals: IndependentTeamSeasonTotal[]) {
  return sha256CanonicalJson([...totals].sort((left, right) => left.teamId - right.teamId));
}

export function hashSeasonSchedule(games: SeasonGameIdentity[]) {
  return sha256CanonicalJson([...games].sort((left, right) =>
    left.providerGameId.localeCompare(right.providerGameId)));
}

export function sha256Utf8(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function sha256CanonicalJson(value: unknown) {
  return createHash("sha256").update(JSON.stringify(canonicalize(value))).digest("hex");
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => [key, canonicalize(child)]));
  }
  return value;
}
