import { NextResponse } from "next/server";
import { isMock } from "@/lib/config";
import { getStore } from "@/lib/store";
import { unipile } from "@/lib/unipile";

/**
 * The ONLY route that sends anything, and it only runs from the Send button.
 * via "linkedin": sends the DM through Unipile (simulated in mock mode).
 * via "copy": you sent it yourself; just records the ask.
 */
export async function POST(req: Request) {
  const { targetId, mutualId, text, via } = (await req.json().catch(() => ({}))) as {
    targetId?: string;
    mutualId?: string;
    text?: string;
    via?: "linkedin" | "copy";
  };
  const store = getStore();
  const target = targetId ? await store.getTarget(targetId) : null;
  const mutual = target?.mutuals.find((m) => m.provider_id === mutualId);
  if (!target || !mutual) return NextResponse.json({ error: "not found" }, { status: 404 });
  const body = (text ?? "").trim();
  if (!body) return NextResponse.json({ error: "message is empty" }, { status: 400 });
  if (body.length > 7000) return NextResponse.json({ error: "message is too long" }, { status: 400 });

  let how: "linkedin" | "copy" | "simulated" = "copy";
  if (via === "linkedin") {
    if (isMock()) how = "simulated";
    else {
      try {
        await unipile.sendDm(mutual.provider_id, mutual.closeness.chat_id, body);
        how = "linkedin";
      } catch (e) {
        return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
      }
    }
  }

  await store.logAsk({ target_id: target.id, mutual_id: mutual.provider_id, text: body, via: how });
  await store.putTarget({ ...target, status: "asked", asked_mutual_id: mutual.provider_id, asked_at: new Date().toISOString() });
  return NextResponse.json({ ok: true, via: how });
}
