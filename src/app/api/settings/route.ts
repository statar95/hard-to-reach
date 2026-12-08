import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function PUT(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (k: string) => (typeof b[k] === "string" ? (b[k] as string).slice(0, 2000) : "");
  await getStore().putSettings({ your_name: s("your_name"), about_you: s("about_you"), voice: s("voice") });
  return NextResponse.json({ ok: true });
}
