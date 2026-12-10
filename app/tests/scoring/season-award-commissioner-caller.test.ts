import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sourceUrl = new URL("../../src/app/commissioner/season-awards/page.tsx", import.meta.url);

test("the temporary commissioner caller is session-authenticated and exact", async () => {
  const source = await readFile(sourceUrl, "utf8");

  assert.match(source, /createClient\(\)/);
  assert.match(source, /auth\.getUser\(\)/);
  assert.match(source, /\.eq\("commissioner_id", user\.id\)/);
  assert.match(source, /f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b/);
  assert.match(source, /f4cefefc-dc19-4ca9-b7b6-74fe6357faeb/);
  assert.match(source, /2026-batch-1-season-awards/);
  assert.match(source, /6a2559a9358782312ce1e3d74a87da62b103c4546edb49ed2bc6ffc2dc2b4789/);
  assert.match(source, /\.rpc\("post_approved_season_award_batch"/);
  assert.doesNotMatch(source, /createCronClient|service_role|FormData/);
});
