// The only file that talks to Unipile. Every call goes through api(), which enforces
// a minimum gap between requests (UNIPILE_MIN_DELAY_MS) so lookups never burst.
// Reference: https://developer.unipile.com

import { config, hasUnipile } from "./config";

type Json = Record<string, unknown>;

let nextSlot = 0;
/** Polite rate limit: reserve the next free slot, then wait for it. */
async function throttle() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + config.minDelayMs;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

async function api<T = Json>(path: string, init?: RequestInit): Promise<T> {
  if (!hasUnipile()) throw new Error("Unipile is not configured (UNIPILE_DSN / UNIPILE_API_KEY / UNIPILE_ACCOUNT_ID)");
  await throttle();
  const isForm = init?.body instanceof FormData;
  const res = await fetch(`https://${config.unipileDsn}/api/v1${path}`, {
    ...init,
    headers: {
      "X-API-KEY": config.unipileKey,
      Accept: "application/json",
      // POST /chats is multipart: let fetch set the boundary.
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Unipile ${init?.method ?? "GET"} ${path.split("?")[0]} -> ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

const acc = () => encodeURIComponent(config.unipileAccountId);
const items = (r: Json): Json[] => (Array.isArray(r.items) ? (r.items as Json[]) : []);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** "https://www.linkedin.com/in/some-one/?x" -> "some-one" */
export function linkedinSlug(url: string): string | null {
  const m = String(url).match(/\/in\/([^/?#]+)/i);
  return m ? decodeURIComponent(m[1]).toLowerCase() : null;
}

export interface Profile {
  provider_id: string | null;
  name: string;
  headline: string | null;
  avatar_url: string | null;
  shared_connections_count: number;
}

export interface SearchPerson {
  provider_id: string;
  name: string;
  headline: string | null;
  avatar_url: string | null;
  profile_url: string | null;
}

export interface ChatMessage {
  is_me: boolean;
  sent_at: string;
}

export const unipile = {
  /** GET /users/{slug}: resolves a public slug to a provider_id, plus the shared-connection count. */
  async getProfile(slug: string): Promise<Profile> {
    const p = await api(`/users/${encodeURIComponent(slug)}?account_id=${acc()}&linkedin_sections=*`);
    return {
      provider_id: str(p.provider_id),
      name: `${str(p.first_name) ?? ""} ${str(p.last_name) ?? ""}`.trim() || slug,
      headline: str(p.headline),
      avatar_url: str(p.profile_picture_url),
      shared_connections_count: Number(p.shared_connections_count ?? 0) || 0,
    };
  },

  /**
   * Mutual connections: a classic people search filtered to the target's connections
   * (connections_of) AND your own 1st degree (network_distance 1). Paginated by cursor,
   * capped at maxPages so one target can't spin.
   */
  async mutualConnections(targetProviderId: string, maxPages = 4): Promise<SearchPerson[]> {
    const out: SearchPerson[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < maxPages; page++) {
      const qs: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const r: Json = await api(`/linkedin/search?account_id=${acc()}${qs}`, {
        method: "POST",
        body: JSON.stringify({
          api: "classic",
          category: "people",
          connections_of: [targetProviderId],
          network_distance: [1],
        }),
      });
      for (const it of items(r)) {
        const id = str(it.id) ?? str(it.provider_id);
        if (!id) continue;
        const slug = str(it.public_identifier);
        out.push({
          provider_id: id,
          name: str(it.name) ?? `${str(it.first_name) ?? ""} ${str(it.last_name) ?? ""}`.trim(),
          headline: str(it.headline),
          avatar_url: str(it.profile_picture_url),
          profile_url: str(it.public_profile_url) ?? (slug ? `https://www.linkedin.com/in/${slug}` : null),
        });
      }
      cursor = str(r.cursor);
      if (!cursor || !items(r).length) break;
    }
    return out;
  },

  /**
   * Your 1:1 LinkedIn history with one person: GET /chat_attendees/{provider_id}/chats
   * (accepts a provider_id), then the most recent messages of the first chat.
   */
  async historyWith(providerId: string, limit = 100): Promise<{ chat_id: string | null; messages: ChatMessage[] }> {
    const chats = items(await api(`/chat_attendees/${encodeURIComponent(providerId)}/chats?account_id=${acc()}&limit=5`));
    const chat = chats[0];
    const chatId = chat ? str(chat.id) : null;
    if (!chatId) return { chat_id: null, messages: [] };
    const msgs = items(await api(`/chats/${encodeURIComponent(chatId)}/messages?limit=${limit}`));
    return {
      chat_id: chatId,
      messages: msgs.map((m) => ({
        is_me: Number(m.is_sender ?? 0) === 1 || m.is_sender === true,
        sent_at: str(m.timestamp) ?? new Date(0).toISOString(),
      })),
    };
  },

  /** Sends a LinkedIn DM: into the existing chat if there is one, otherwise starts a new chat. */
  async sendDm(providerId: string, chatId: string | null, text: string): Promise<void> {
    if (chatId) {
      await api(`/chats/${encodeURIComponent(chatId)}/messages`, { method: "POST", body: JSON.stringify({ text }) });
      return;
    }
    const form = new FormData();
    form.append("account_id", config.unipileAccountId);
    form.append("attendees_ids", providerId);
    form.append("text", text);
    await api("/chats", { method: "POST", body: form });
  },
};
