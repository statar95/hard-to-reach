import { NextResponse } from "next/server";
import { draftAsk } from "@/lib/draft";
import { getStore } from "@/lib/store";

/** Drafts an intro ask. Never sends anything. */
export async function POST(req: Request) {
  const { targetId, mutualId } = (await req.json().catch(() => ({}))) as { targetId?: string; mutualId?: string };
  const store = getStore();
  const target = targetId ? await store.getTarget(targetId) : null;
  const mutual = target?.mutuals.find((m) => m.provider_id === mutualId);
  if (!target || !mutual) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(await draftAsk(target, mutual, await store.getSettings()));
}
