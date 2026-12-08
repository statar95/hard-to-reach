# hard-to-reach

Find who you know that knows them, and ask for the intro in one click.

A clean, standalone copy of tooling I built for my own work, broken out so anyone can use it.

![hard-to-reach in demo mode: targets, mutual connections ranked by closeness, and one-click intro asks](docs/screenshot.png)

Give it the people you can't reach directly: a buyer, a hiring manager, an investor, an expert. For each one it finds your mutual connections on LinkedIn, ranks them by how well you actually know them, and drafts a short intro ask you can edit and send. Nothing is sent until you click Send.

## How it works

```
 targets (URLs or CSV)
        │
        ▼
 GET  /users/{slug}            resolve profile, shared-connection count
        │  (none shared? stop: "no mutuals found")
        ▼
 POST /linkedin/search         connections_of: [target], network_distance: [1]
        │                      = your 1st-degree contacts who know them
        ▼
 GET  /chat_attendees/{id}/chats  +  GET /chats/{id}/messages
        │                      your DM history with each mutual → closeness score
        ▼
 ranked mutuals ──► "Ask for intro" ──► draft (Claude or template) ──► you edit
                                                                        │
                                                    Send (Unipile DM) or Copy
                                                                        │
                                       status: asked → introduced / declined
```

All Unipile calls live in [`src/lib/unipile.ts`](src/lib/unipile.ts). Lookups, closeness and asks are saved in the store (a JSON file under `.data/` by default).

## Quick start

### 1. Demo, no accounts (1 minute)

```bash
npm install
npm run demo
```

Open http://localhost:3000. You get four fictional targets with fictional mutuals and message histories: one ready to ask, one asked, one introduced, one with no mutuals. Click through everything; sends are simulated. Add any `https://example.com/in/<anything>` URL to see a mock lookup. `npm run demo` resets the data each time.

### 2. Your real network

1. Create a [Unipile](https://www.unipile.com) account and connect your LinkedIn.
2. Copy `.env.example` to `.env.local` and fill in:
   - `UNIPILE_DSN` (host:port, no `https://`), `UNIPILE_API_KEY`, `UNIPILE_ACCOUNT_ID`
   - `ANTHROPIC_API_KEY` for drafted asks (optional: without it, drafts use a template)
   - `APP_PASSWORD` if the app is reachable by anyone but you (required in production)
3. `rm -rf .data && npm run dev`, then open **How I write** and set your name, a one-line description of what you do, and your voice notes.
4. Paste profile URLs or upload a CSV:

```csv
name,linkedin_url,note
Robin Placeholder,https://www.linkedin.com/in/robin-placeholder,I'd like to show you our onboarding tool.
```

`note` is why you want to meet them. It goes into the forwardable blurb, so write it to them in the first person.

The model is `claude-sonnet-5-5` (`DEFAULT_MODEL` in `src/lib/config.ts`); override with `ANTHROPIC_MODEL`.

## How closeness ranking works

For each mutual, the app reads your 1:1 LinkedIn chat with them and scores 0 to 100:

| Signal | Points |
| --- | --- |
| Recency of the last message | up to 50, halving every 90 days |
| Number of messages | up to 30, log scale (1 ≈ 6, 8 ≈ 19, 30+ = 30) |
| They have replied at least once | 20 |

Never messaged scores 0 and sorts last. Every mutual shows the reason in words, for example `messaged 3 weeks ago, 14 messages, they reply`. The score orders the list; the reason is what you judge by. The logic is ~40 lines in [`src/lib/closeness.ts`](src/lib/closeness.ts) if you want to weigh things differently.

Closeness is cached per person for 14 days, so a mutual who appears for several targets costs one read.

## Safety

- **A human clicks every send.** Drafting never sends. The only code path that sends a message is `/api/send`, called by the Send button. Copy plus "I sent it myself" records the ask without sending anything.
- **Rate limited.** Every Unipile call waits at least `UNIPILE_MIN_DELAY_MS` (default 2.5 s) after the previous one. Targets are looked up one at a time, mutual search is capped at 4 pages, and history reads are capped at `MAX_MUTUALS_SCORED` (default 20) per target. LinkedIn notices bursts of automated activity; keep batches small and spread them out.
- **Use at your own risk.** Automating a LinkedIn account through a third-party API can breach LinkedIn's User Agreement and may get the account restricted. You are responsible for how you use this.

## Privacy

Everything stays in your store: by default `.data/store.json` on your machine, which is git-ignored. The app talks only to Unipile (your LinkedIn data) and, if configured, Anthropic (the target, the mutual's name and headline, the closeness reason and your voice notes, to draft the ask). No analytics, no telemetry. To use a database instead of the file, implement the `Store` interface in [`src/lib/store/types.ts`](src/lib/store/types.ts).

## Layout

```
src/lib/unipile.ts      every Unipile call, plus the rate limiter
src/lib/lookup.ts       target → mutuals → closeness → ranked list
src/lib/closeness.ts    the scoring
src/lib/draft.ts        Claude draft, template fallback
src/lib/demo.ts         the fictional network for mock mode
src/lib/store/          Store interface + JSON file default
src/components/App.tsx  the whole UI
```

## Limits

- One LinkedIn account, one user. The JSON store is not built for concurrent writers.
- Lookups run inside a request; very large mutual lists on a serverless host may hit the function timeout.
- Closeness only sees LinkedIn DMs. Someone you talk to every week by email or phone will look cold here.
- "Introduced" and "declined" are set by you; the app does not read replies.
