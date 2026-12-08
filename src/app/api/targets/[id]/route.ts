import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import type { TargetStatus } from "@/lib/types";

const SETTABLE: TargetStatus[] = ["introduced", "declined", "has_mutuals"];

/** Update status (introduced / declined / back to has_mutuals) or the note. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { status?: TargetStatus; note?: string };
  const store = getStore();
  const t = await store.getTarget(id);
  if (!t) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (body.status) {
    if (!SETTABLE.includes(body.status)) return NextResponse.json({ error: "bad status" }, { status: 400 });
    t.status = body.status;
    if (body.status === "has_mutuals") Object.assign(t, { asked_mutual_id: null, asked_at: null });
  }
  if (typeof body.note === "string") t.note = body.note.slice(0, 1000);
  await store.putTarget(t);
  return NextResponse.json(t);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await getStore().deleteTarget(id);
  return NextResponse.json({ ok: true });
}
