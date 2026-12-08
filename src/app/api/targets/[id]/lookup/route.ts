import { NextResponse } from "next/server";
import { lookupTarget } from "@/lib/lookup";

// Live lookups wait between Unipile calls on purpose, so allow time.
export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return NextResponse.json(await lookupTarget(id));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 404 });
  }
}
