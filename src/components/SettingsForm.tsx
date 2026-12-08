"use client";

import { useState } from "react";
import type { Settings } from "@/lib/types";

const field =
  "w-full rounded-md border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600";

export function SettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(false);
  const set = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setSaved(false);
    setS({ ...s, [k]: e.target.value });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    setSaved(true);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <h1 className="text-lg font-semibold text-neutral-100">How I write</h1>
      <label className="block space-y-1.5">
        <span className="text-sm text-neutral-400">Your name</span>
        <input value={s.your_name} onChange={set("your_name")} className={field} placeholder="Alex Demo" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm text-neutral-400">What you do, in one line (goes in the forwardable blurb)</span>
        <input
          value={s.about_you}
          onChange={set("about_you")}
          className={field}
          placeholder="I run Demo Scheduling, a tool that plans shifts for field teams"
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm text-neutral-400">Voice: how you write, what to avoid, a phrase or two you use</span>
        <textarea value={s.voice} onChange={set("voice")} rows={6} className={field} />
      </label>
      <p className="text-xs text-neutral-500">
        Claude follows these notes when ANTHROPIC_API_KEY is set. Without a key, drafts use a fixed template filled with your name and
        blurb.
      </p>
      <button className="rounded-md bg-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-900 hover:bg-white">
        {saved ? "Saved" : "Save"}
      </button>
    </form>
  );
}
