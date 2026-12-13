import type {
  ExplicitGameClassification,
  GameClassificationDecision,
  SeasonGameIdentity,
} from "./types.ts";

export const STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION = "2026-regular-season-v1";

export const ARMY_NAVY_2026_PROVIDER_GAME_ID = "401862844";

export const CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS = [
  "401869535", // Jacksonville State vs Liberty
  "401869546", // Louisiana Tech vs Georgia Southern
  "401869533", // Texas Tech vs Utah
  "401869542", // San Diego State vs Boise State
  "401874049", // North Dakota State vs New Mexico
  "401858318", // Wake Forest vs Miami (FL)
  "401869536", // Toledo vs Buffalo
  "401869545", // Texas vs Georgia
  "401869532", // North Texas vs UTSA
  "401869534", // UCLA vs Indiana
] as const;

const CFBD_GAME_SOURCE = (providerGameId: string) =>
  `https://api.collegefootballdata.com/games?id=${providerGameId}`;

const explicit2026Classifications: ExplicitGameClassification[] = [
  {
    providerGameId: ARMY_NAVY_2026_PROVIDER_GAME_ID,
    classification: "regular_season",
    label: "Army vs Navy",
    sourceUrl: CFBD_GAME_SOURCE(ARMY_NAVY_2026_PROVIDER_GAME_ID),
  },
  ...CONFERENCE_CHAMPIONSHIP_2026_PROVIDER_GAME_IDS.map((providerGameId) => ({
    providerGameId,
    classification: "conference_championship" as const,
    label: "2026 conference championship",
    sourceUrl: CFBD_GAME_SOURCE(providerGameId),
  })),
];

export const STATISTICAL_CLASSIFICATION_2026_EVIDENCE = Object.freeze(
  Object.fromEntries(explicit2026Classifications.map((entry) => [entry.providerGameId, Object.freeze(entry)])),
) as Readonly<Record<string, ExplicitGameClassification>>;

export function classify2026SeasonGame(game: SeasonGameIdentity): GameClassificationDecision {
  if (game.season !== 2026) {
    return unresolved(game, `Expected season 2026 but received ${game.season}.`);
  }

  const explicit = STATISTICAL_CLASSIFICATION_2026_EVIDENCE[game.providerGameId];
  const seasonType = game.seasonType?.trim().toLowerCase() ?? null;

  if (explicit) {
    if (explicit.classification === "regular_season") {
      if (seasonType !== "regular") {
        return unresolved(game, `Explicit regular-season evidence conflicts with provider season type ${String(game.seasonType)}.`);
      }
      if (game.postseason === true || game.playoff === true) {
        return unresolved(game, "Explicit regular-season evidence conflicts with a postseason or playoff marker.");
      }
    }
    if (
      explicit.classification === "conference_championship"
      && (seasonType === "postseason" || game.postseason === true || game.playoff === true)
    ) {
      return unresolved(game, "Exact-ID conference-championship evidence conflicts with a postseason or playoff marker.");
    }
    return {
      providerGameId: game.providerGameId,
      classification: explicit.classification,
      evidenceVersion: STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
      sourceUrl: explicit.sourceUrl,
      reason: `Exact provider game identity: ${explicit.label}.`,
    };
  }

  if (seasonType === "postseason") {
    if (game.postseason === false) {
      return unresolved(game, "Provider season type postseason conflicts with the non-postseason marker.");
    }
    return {
      providerGameId: game.providerGameId,
      classification: game.playoff === true ? "cfp" : "bowl",
      evidenceVersion: STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
      sourceUrl: CFBD_GAME_SOURCE(game.providerGameId),
      reason: game.playoff === true
        ? "Provider classifies the game as postseason and CFP."
        : "Provider classifies the game as postseason and not CFP.",
    };
  }

  if (seasonType === "regular") {
    if (game.postseason === true || game.playoff === true) {
      return unresolved(game, "Provider season type regular conflicts with a postseason or playoff marker.");
    }
    return {
      providerGameId: game.providerGameId,
      classification: "regular_season",
      evidenceVersion: STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
      sourceUrl: CFBD_GAME_SOURCE(game.providerGameId),
      reason: "Provider season type is regular and the game is not an exact-ID conference championship exclusion.",
    };
  }

  return unresolved(game, `Unsupported or absent provider season type ${String(game.seasonType)}.`);
}

function unresolved(game: SeasonGameIdentity, reason: string): GameClassificationDecision {
  return {
    providerGameId: game.providerGameId,
    classification: "unresolved",
    evidenceVersion: STATISTICAL_CLASSIFICATION_EVIDENCE_VERSION,
    sourceUrl: CFBD_GAME_SOURCE(game.providerGameId),
    reason,
  };
}
