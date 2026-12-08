import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { targetsFromCsv, targetsFromUrls, type TargetInput } from "@/lib/parse";
import { linkedinSlug } from "@/lib/unipile";
import type { Target } from "@/lib/types";

/** Adds targets from pasted URLs and/or CSV text. Returns the ids to look up. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { urls?: string; csv?: string };
  let rows: TargetInput[] = [];
  try {
    if (body.urls) rows.push(...targetsFromUrls(body.urls));
    if (body.csv) rows.push(...targetsFromCsv(body.csv));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "could not parse input" }, { status: 400 });
  }

  const store = getStore();
  const existing = new Set((await store.listTargets()).map((t) => linkedinSlug(t.linkedin_url)));
  rows = rows.filter((r) => {
    const slug = linkedinSlug(r.linkedin_url);
    if (!slug || existing.has(slug)) return false;
    existing.add(slug);
    return true;
  });

  const ids: string[] = [];
  for (const r of rows) {
    const t: Target = {
      id: crypto.randomUUID(),
      name: r.name,
      linkedin_url: r.linkedin_url,
      note: r.note,
      headline: null,
      avatar_url: null,
      provider_id: null,
      status: "new",
      mutuals: [],
      asked_mutual_id: null,
      asked_at: null,
      error: null,
      looked_up_at: null,
      created_at: new Date().toISOString(),
    };
    await store.putTarget(t);
    ids.push(t.id);
  }
  return NextResponse.json({ added: ids.length, ids });
}
