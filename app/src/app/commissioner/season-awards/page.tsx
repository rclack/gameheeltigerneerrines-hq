import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const BATCH_KEY = "2026-batch-1-season-awards";
const MANIFEST_HASH = "6a2559a9358782312ce1e3d74a87da62b103c4546edb49ed2bc6ffc2dc2b4789";
const LEAGUE_IDS = [
  "f2fbb2e2-1d46-4ee5-a72d-36f6c7d6508b",
  "f4cefefc-dc19-4ca9-b7b6-74fe6357faeb",
] as const;

type BatchResult = {
  candidateCount: number;
  insertedCount: number;
  replay: boolean;
};

function parseBatchResult(value: Json): BatchResult | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  const candidateCount = value.candidate_count;
  const insertedCount = value.inserted_count;
  const replay = value.replay;
  if (typeof candidateCount !== "number" || typeof insertedCount !== "number" || typeof replay !== "boolean") return null;
  return { candidateCount, insertedCount, replay };
}

async function isAuthorizedCommissioner() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { authorized: false as const, signedIn: false as const, supabase };

  const { data: leagues, error } = await supabase
    .from("leagues")
    .select("id")
    .in("id", [...LEAGUE_IDS])
    .eq("commissioner_id", user.id);

  const authorized = !error
    && leagues?.length === LEAGUE_IDS.length
    && LEAGUE_IDS.every((id) => leagues.some((league) => league.id === id));
  return { authorized, signedIn: true as const, supabase };
}

async function postApprovedBatch() {
  "use server";

  const authorization = await isAuthorizedCommissioner();
  if (!authorization.signedIn) redirect("/login?next=/commissioner/season-awards");
  if (!authorization.authorized) redirect("/commissioner/season-awards?status=forbidden");

  const { data, error } = await authorization.supabase.rpc("post_approved_season_award_batch", {
    target_batch_key: BATCH_KEY,
    target_manifest_hash: MANIFEST_HASH,
  });
  if (error) redirect("/commissioner/season-awards?status=failed");

  const result = parseBatchResult(data);
  if (!result || result.candidateCount !== 105) redirect("/commissioner/season-awards?status=invalid");

  redirect(`/commissioner/season-awards?status=success&inserted=${result.insertedCount}&replay=${result.replay ? "1" : "0"}`);
}

export default async function SeasonAwardPostingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const authorization = await isAuthorizedCommissioner();
  if (!authorization.signedIn) redirect("/login?next=/commissioner/season-awards");
  if (!authorization.authorized) notFound();

  const params = await searchParams;
  const status = typeof params.status === "string" ? params.status : null;
  const inserted = typeof params.inserted === "string" ? params.inserted : null;
  const replay = params.replay === "1";

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-600">Commissioner operation</p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">2026 Batch 1 season awards</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          This authenticated action posts only the reviewed 105-award manifest. The database revalidates the exact hash,
          commissioner authority, rule values, and current draft ownership atomically.
        </p>
        <dl className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
          <div><dt className="font-bold text-slate-700">Batch</dt><dd className="break-all text-slate-600">{BATCH_KEY}</dd></div>
          <div><dt className="font-bold text-slate-700">SHA-256</dt><dd className="break-all font-mono text-xs text-slate-600">{MANIFEST_HASH}</dd></div>
        </dl>

        {status === "success" ? (
          <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-bold text-emerald-900" role="status">
            {replay ? "Idempotent replay completed" : "Approved batch posted"}: {inserted ?? "unknown"} new award rows.
          </p>
        ) : null}
        {status && status !== "success" ? (
          <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 font-bold text-red-900" role="alert">
            The approved batch was not posted. Stop and inspect the production guard failure.
          </p>
        ) : null}

        <form action={postApprovedBatch} className="mt-6">
          <button type="submit" className="min-h-11 rounded-xl bg-orange-600 px-5 py-3 font-black text-white hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2">
            {status === "success" && !replay ? "Run required idempotency replay" : "Post exact approved batch"}
          </button>
        </form>
      </section>
    </main>
  );
}
