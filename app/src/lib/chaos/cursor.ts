export interface ChaosTransitionCursor {
  observedAt: string;
  id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function encodeChaosCursor(cursor: ChaosTransitionCursor) {
  return Buffer.from(JSON.stringify({ v: 1, t: cursor.observedAt, id: cursor.id }), "utf8").toString("base64url");
}

export function decodeChaosCursor(value: string): ChaosTransitionCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const candidate = parsed as { v?: unknown; t?: unknown; id?: unknown };
    if (candidate.v !== 1 || typeof candidate.t !== "string" || typeof candidate.id !== "string") return null;
    if (!Number.isFinite(Date.parse(candidate.t)) || !UUID.test(candidate.id)) return null;
    return { observedAt: candidate.t, id: candidate.id };
  } catch {
    return null;
  }
}

export function compareChaosCursor(a: ChaosTransitionCursor, b: ChaosTransitionCursor) {
  const timestamp = b.observedAt.localeCompare(a.observedAt);
  return timestamp || b.id.localeCompare(a.id);
}

export function isAfterChaosCursor(item: ChaosTransitionCursor, cursor: ChaosTransitionCursor) {
  return item.observedAt < cursor.observedAt || (item.observedAt === cursor.observedAt && item.id < cursor.id);
}
