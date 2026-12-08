// MOCK MODE. A small fictional network so the whole app can be clicked through
// without a LinkedIn account. Every name is made up; every URL is on example.com.
// Used by the file store on first run (no Unipile configured) and by lookup.ts.

import { scoreHistory } from "./closeness";
import type { Mutual, Settings, Target } from "./types";
import type { ChatMessage, Profile, SearchPerson } from "./unipile";

const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

/** A history of n messages, the newest `lastDaysAgo` days ago; `replies` controls whether they ever wrote back. */
function history(n: number, lastDaysAgo: number, replies = true): ChatMessage[] {
  return Array.from({ length: n }, (_, i) => ({
    is_me: replies ? i % 2 === 0 : true,
    sent_at: daysAgo(lastDaysAgo + i * 9),
  }));
}

interface FakePerson extends SearchPerson {
  history: ChatMessage[];
}

const person = (slug: string, name: string, headline: string, h: ChatMessage[]): FakePerson => ({
  provider_id: `demo-${slug}`,
  name,
  headline,
  avatar_url: null,
  profile_url: `https://example.com/in/${slug}`,
  history: h,
});

/** Your fictional 1st-degree network, with fictional message histories. */
const NETWORK: FakePerson[] = [
  person("ada-example", "Ada Example", "Product lead at Example Labs", history(14, 21)),
  person("brook-sample", "Brook Sample", "Founder, Sample & Co", history(6, 70)),
  person("casey-placeholder", "Casey Placeholder", "Engineering manager at Placeholder Inc", history(2, 400)),
  person("devon-testwell", "Devon Testwell", "Recruiter at Testwell Talent", history(3, 12, false)),
  person("emery-fictional", "Emery Fictional", "Partner at Fictional Advisors", history(28, 5)),
  person("finley-mockridge", "Finley Mockridge", "Head of Sales at Mockridge", []),
  person("gray-demo", "Gray Demo", "Operator, ex-Demo Systems", history(1, 200, false)),
  person("harper-standin", "Harper Stand-in", "Angel investor and advisor", history(9, 45)),
];

interface FakeTarget {
  slug: string;
  name: string;
  headline: string;
  note: string;
  mutuals: string[];
}

const TARGETS: FakeTarget[] = [
  {
    slug: "quinn-unreachable",
    name: "Quinn Unreachable",
    headline: "VP Partnerships at Example Corp",
    note: "I'd love to pilot it with your field teams.",
    mutuals: ["ada-example", "casey-placeholder", "finley-mockridge", "harper-standin", "devon-testwell"],
  },
  {
    slug: "rowan-busy",
    name: "Rowan Busy",
    headline: "Head of Data at Sample Health",
    note: "I'm hiring a senior data engineer and hear you know everyone good in the space.",
    mutuals: ["brook-sample", "gray-demo", "emery-fictional"],
  },
  {
    slug: "sage-gatekeeper",
    name: "Sage Gatekeeper",
    headline: "Investor at Placeholder Ventures",
    note: "We're raising a seed round and you back developer tools.",
    mutuals: ["ada-example", "emery-fictional"],
  },
  { slug: "tatum-faraway", name: "Tatum Faraway", headline: "CTO at Faraway Robotics", note: "I'd value your view on our robotics SDK.", mutuals: [] },
];

const bySlug = (slug: string) => NETWORK.find((p) => p.provider_id === `demo-${slug}`);

/** Deterministic pick of 0-4 mutuals for any slug a user adds in mock mode. */
function pickFor(slug: string): FakePerson[] {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const n = h % 5;
  return Array.from({ length: n }, (_, i) => NETWORK[(h + i * 3) % NETWORK.length]).filter(
    (p, i, a) => a.indexOf(p) === i,
  );
}

const titleCase = (slug: string) =>
  slug
    .split(/[-_]+/)
    .filter((w) => w && !/^\d+$/.test(w))
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

/** Same surface as the parts of `unipile` that lookup.ts uses, backed by the fake network. */
export const mockUnipile = {
  async getProfile(slug: string): Promise<Profile> {
    const t = TARGETS.find((x) => x.slug === slug);
    const mutuals = t ? t.mutuals.length : pickFor(slug).length;
    return {
      provider_id: `demo-target-${slug}`,
      name: t?.name ?? (titleCase(slug) || slug),
      headline: t?.headline ?? "Somebody worth meeting",
      avatar_url: null,
      shared_connections_count: mutuals,
    };
  },
  async mutualConnections(targetProviderId: string): Promise<SearchPerson[]> {
    const slug = targetProviderId.replace(/^demo-target-/, "");
    const t = TARGETS.find((x) => x.slug === slug);
    const people = t ? t.mutuals.map(bySlug).filter((p): p is FakePerson => !!p) : pickFor(slug);
    return people.map(({ history: _h, ...p }) => p);
  },
  async historyWith(providerId: string) {
    const p = NETWORK.find((x) => x.provider_id === providerId);
    return { chat_id: p?.history.length ? `demo-chat-${providerId}` : null, messages: p?.history ?? [] };
  },
};

function mutualsFor(t: FakeTarget): Mutual[] {
  return t.mutuals
    .map(bySlug)
    .filter((p): p is FakePerson => !!p)
    .map(({ history: h, ...p }) => ({ ...p, closeness: scoreHistory(h, h.length ? `demo-chat-${p.provider_id}` : null) }))
    .sort((a, b) => b.closeness.score - a.closeness.score);
}

const DEMO_SETTINGS: Settings = {
  your_name: "Alex Demo",
  about_you: "I run Demo Scheduling, a tool that plans shifts for field teams",
  voice: "Short and warm. First names. No exclamation marks. Plain words, no buzzwords.",
};

/** The seeded demo: one target ready to ask, one asked, one introduced, one with no mutuals. */
export function demoDb(): { targets: Target[]; settings: Settings } {
  const targets = TARGETS.map((t, i): Target => {
    const mutuals = mutualsFor(t);
    return {
      id: `demo-${t.slug}`,
      name: t.name,
      linkedin_url: `https://example.com/in/${t.slug}`,
      note: t.note,
      headline: t.headline,
      avatar_url: null,
      provider_id: `demo-target-${t.slug}`,
      status: mutuals.length ? "has_mutuals" : "no_mutuals",
      mutuals,
      asked_mutual_id: null,
      asked_at: null,
      error: null,
      looked_up_at: daysAgo(1),
      created_at: daysAgo(10 - i),
    };
  });
  const [, rowan, sage] = targets;
  Object.assign(rowan, { status: "asked", asked_mutual_id: "demo-brook-sample", asked_at: daysAgo(3) });
  Object.assign(sage, { status: "introduced", asked_mutual_id: "demo-emery-fictional", asked_at: daysAgo(8) });
  return { targets, settings: DEMO_SETTINGS };
}
