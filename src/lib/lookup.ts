// For one target: resolve the profile, find mutual connections, score how close you are
// to each one from your message history, and save the ranked list.
//
// Closeness is cached per mutual (config.closenessTtlDays), so the same introducer showing
// up for several targets costs one history read. Live calls are throttled in unipile.ts.

import { config, isMock } from "./config";
import { scoreHistory } from "./closeness";
import { mockUnipile } from "./demo";
import { getStore } from "./store";
import type { Mutual, Target } from "./types";
import { linkedinSlug, unipile } from "./unipile";

const source = () => (isMock() ? mockUnipile : unipile);
const fresh = (fetchedAt: string) => Date.now() - new Date(fetchedAt).getTime() < config.closenessTtlDays * 86_400_000;

export async function lookupTarget(id: string): Promise<Target> {
  const store = getStore();
  const target = await store.getTarget(id);
  if (!target) throw new Error("target not found");
  const api = source();

  const slug = linkedinSlug(target.linkedin_url);
  if (!slug) return save({ ...target, status: "error", error: "Not a LinkedIn profile URL (expected …/in/<name>)" });

  try {
    const profile = await api.getProfile(slug);
    const base: Target = {
      ...target,
      name: target.name || profile.name,
      headline: profile.headline,
      avatar_url: profile.avatar_url,
      provider_id: profile.provider_id,
      error: null,
      looked_up_at: new Date().toISOString(),
    };
    // Skip the search entirely when LinkedIn says there is nobody in common.
    if (!profile.provider_id || !profile.shared_connections_count) {
      return save({ ...base, mutuals: [], status: keepAsked(target) ?? "no_mutuals" });
    }

    const people = await api.mutualConnections(profile.provider_id);
    const seen = new Set<string>();
    const mutuals: Mutual[] = [];
    for (const p of people) {
      if (seen.has(p.provider_id)) continue;
      seen.add(p.provider_id);
      let closeness = await store.getCloseness(p.provider_id);
      if (!closeness || !fresh(closeness.fetched_at)) {
        if (mutuals.length < config.maxMutualsScored) {
          const h = await api.historyWith(p.provider_id);
          const c = scoreHistory(h.messages, h.chat_id);
          await store.putCloseness(p.provider_id, c);
          closeness = { ...c, fetched_at: new Date().toISOString() };
        }
      }
      mutuals.push({
        ...p,
        closeness: closeness ?? {
          score: -1,
          reason: "history not read (over MAX_MUTUALS_SCORED)",
          message_count: 0,
          last_message_at: null,
          they_replied: false,
          chat_id: null,
        },
      });
    }
    mutuals.sort((a, b) => b.closeness.score - a.closeness.score);
    return save({ ...base, mutuals, status: keepAsked(target) ?? (mutuals.length ? "has_mutuals" : "no_mutuals") });
  } catch (e) {
    return save({ ...target, status: "error", error: e instanceof Error ? e.message : String(e) });
  }

  async function save(t: Target) {
    await store.putTarget(t);
    return t;
  }
}

/** A re-lookup must not erase the fact that you already asked someone. */
function keepAsked(t: Target): Target["status"] | null {
  return t.status === "asked" || t.status === "introduced" || t.status === "declined" ? t.status : null;
}
