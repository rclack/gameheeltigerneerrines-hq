import { mkdtemp, rm } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const postgresBin = process.env.POSTGRES_BIN ?? "/opt/homebrew/opt/postgresql@17/bin";
const root = resolve(import.meta.dirname, "..");
const setup = join(root, "tests/sql/season-award-concurrency-setup.sql");
const migration = join(root, "supabase/migrations/20261210171912_season_award_batch_posting_safety.sql");
const stage = join(root, "tests/sql/season-award-concurrency-stage.sql");
const cluster = await mkdtemp(join(tmpdir(), "season-award-postgres-"));
const socket = join(cluster, "socket");
const port = String(55439 + Math.floor(Math.random() * 500));
const env = { ...process.env, PGHOST: socket, PGPORT: port, PGDATABASE: "postgres", PGUSER: process.env.USER };

function run(binary, args, options = {}) {
  const result = spawnSync(join(postgresBin, binary), args, { env, encoding: "utf8", ...options });
  if (result.status !== 0) throw new Error(`${binary} failed: ${result.stderr || result.stdout}`);
  return result.stdout;
}

function psql(args) {
  return run("psql", ["-X", "-v", "ON_ERROR_STOP=1", ...args]);
}

function concurrent(sql) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(join(postgresBin, "psql"), ["-X", "-v", "ON_ERROR_STOP=1", "-At", "-c", sql], { env });
    let stdout = ""; let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => code === 0 ? resolvePromise(stdout) : reject(new Error(stderr || stdout)));
  });
}

try {
  run("initdb", ["-D", cluster, "-A", "trust", "--no-locale"]);
  await import("node:fs/promises").then(({ mkdir }) => mkdir(socket));
  run("pg_ctl", ["-D", cluster, "-l", join(cluster, "postgres.log"), "-o", `-p ${port} -k ${socket}`, "start"]);
  psql(["-f", setup]);
  psql(["-f", migration]);
  psql(["-f", stage]);
  const hash = psql(["-At", "-c", "select manifest_hash from private.season_award_batch_definitions where batch_key='2026-concurrency-proof'"]).trim();
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("fixture did not produce a stable manifest hash");

  const setUser = "select set_config('request.jwt.claim.sub','94b95da0-ea99-40c5-8b11-21b1c0e66d2d',false);";
  const call = `select public.post_approved_season_award_batch('2026-concurrency-proof','${hash}')::text;`;
  const first = concurrent(`begin; ${setUser} select pg_advisory_xact_lock(hashtextextended('2026-concurrency-proof',2026)); select pg_sleep(1.25); ${call} commit;`);
  await new Promise((resolvePromise) => setTimeout(resolvePromise, 150));
  const second = concurrent(`begin; ${setUser} ${call} commit;`);
  const [firstOutput, secondOutput] = await Promise.all([first, second]);
  if (!/"inserted_count": 1/.test(firstOutput) || !/"replay": false/.test(firstOutput)) throw new Error(`first transaction was not the sole writer: ${firstOutput}`);
  if (!/"inserted_count": 0/.test(secondOutput) || !/"replay": true/.test(secondOutput)) throw new Error(`blocked transaction was not an idempotent replay: ${secondOutput}`);

  const counts = psql(["-At", "-F", "|", "-c", "select (select count(*) from public.scoring_events),(select count(*) from private.season_award_batch_executions)"]).trim();
  if (counts !== "1|2") throw new Error(`unexpected concurrent result counts: ${counts}`);
  console.log("Season-award overlapping-session proof passed: one event, two audited executions, zero duplicates.");
} finally {
  try { run("pg_ctl", ["-D", cluster, "stop", "-m", "fast"]); } catch {}
  await rm(cluster, { recursive: true, force: true });
}
