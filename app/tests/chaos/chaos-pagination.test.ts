import assert from "node:assert/strict";
import test from "node:test";

import { compareChaosCursor, decodeChaosCursor, encodeChaosCursor, isAfterChaosCursor, type ChaosTransitionCursor } from "../../src/lib/chaos/cursor.ts";

const ids = Array.from({ length: 75 }, (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`);
const sameTime = "2026-10-24T20:00:00.000Z";
const rows: ChaosTransitionCursor[] = [
  ...ids.map((id) => ({ observedAt: sameTime, id })),
  { observedAt: "2026-10-24T19:59:00.000Z", id: "00000000-0000-4000-8000-000000000999" },
].sort(compareChaosCursor);

function page(source: ChaosTransitionCursor[], rawCursor: string | null, limit = 50) {
  const cursor = rawCursor ? decodeChaosCursor(rawCursor) : null;
  assert.ok(!rawCursor || cursor);
  const eligible = cursor ? source.filter((row) => isAfterChaosCursor(row, cursor)) : source;
  const items = eligible.slice(0, limit);
  return { items, nextCursor: eligible.length > limit && items.length ? encodeChaosCursor(items.at(-1)!) : null };
}

test("compound cursor crosses equal-timestamp boundaries without omissions or duplicates", () => {
  const first = page(rows, null);
  const second = page(rows, first.nextCursor);
  const combined = [...first.items, ...second.items];
  assert.equal(first.items.length, 50);
  assert.equal(second.items.length, 26);
  assert.equal(new Set(combined.map((row) => `${row.observedAt}:${row.id}`)).size, rows.length);
  assert.deepEqual(combined, rows);
  assert.equal(second.nextCursor, null);
});

test("newer concurrent inserts do not disturb continuation of the original descending walk", () => {
  const first = page(rows, null);
  const newer = { observedAt: "2026-10-24T20:01:00.000Z", id: "00000000-0000-4000-8000-000000001000" };
  const second = page([newer, ...rows].sort(compareChaosCursor), first.nextCursor);
  assert.equal(second.items.some((row) => row.id === newer.id), false);
  assert.deepEqual([...first.items, ...second.items], rows);
});

test("cursor handles empty, single, manipulated, and cross-league-independent histories", () => {
  assert.deepEqual(page([], null), { items: [], nextCursor: null });
  assert.deepEqual(page([rows[0]!], null), { items: [rows[0]!], nextCursor: null });
  assert.equal(decodeChaosCursor("not-a-cursor"), null);
  assert.equal(decodeChaosCursor(encodeChaosCursor(rows[0]!).slice(0, -2) + "xx"), null);
  const leagueA = page(rows.slice(0, 3), null, 2);
  const leagueB = page(rows.slice(3, 6), null, 2);
  assert.deepEqual(page(rows.slice(0, 3), leagueA.nextCursor, 2).items, [rows[2]!]);
  assert.deepEqual(page(rows.slice(3, 6), leagueB.nextCursor, 2).items, [rows[5]!]);
});
