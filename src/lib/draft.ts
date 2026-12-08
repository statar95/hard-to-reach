// Drafts the message to a mutual asking for the intro. Short, includes a forwardable
// blurb, and makes "no" easy. Claude when ANTHROPIC_API_KEY is set, a template otherwise.
// Drafts are never sent from here: the user edits, then clicks Send or Copy.

import Anthropic from "@anthropic-ai/sdk";
import { config, hasClaude } from "./config";
import type { Mutual, Settings, Target } from "./types";

const first = (name: string) => name.trim().split(/\s+/)[0] || name;

export function templateDraft(target: Target, mutual: Mutual, s: Settings): string {
  const me = s.your_name.trim() || "[your name]";
  const about = s.about_you.trim() || "[one line on what you do]";
  const why = target.note.trim() || "[why you want to meet them]";
  const last = mutual.closeness.last_message_at;
  const stale = last ? Date.now() - new Date(last).getTime() > 180 * 86_400_000 : false;
  const warm = !last ? "" : stale ? "It's been a while, I hope you're well. " : "Hope all's well. ";
  return [
    `Hi ${first(mutual.name)},`,
    "",
    `${warm}I'm trying to reach ${target.name} and saw you're connected. Would you be up for introducing us?`,
    "",
    "Here's a blurb you can forward as is:",
    "",
    `"Hi ${first(target.name)}, I'm ${me}. ${about.replace(/\.$/, "")}. ${why} Would you be open to a 20-minute call?"`,
    "",
    "If you don't know them well enough, or it's not a good moment, just say so. No problem at all.",
    "",
    "Thanks,",
    first(me),
  ].join("\n");
}

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic({ apiKey: config.anthropicKey }));

export async function draftAsk(target: Target, mutual: Mutual, s: Settings): Promise<{ text: string; source: string }> {
  const fallback = templateDraft(target, mutual, s);
  if (!hasClaude()) return { text: fallback, source: "template" };

  const prompt = `Write a LinkedIn DM from ${s.your_name || "me"} to ${mutual.name} asking them to introduce me to ${target.name}.

About me: ${s.about_you || "(not given)"}
Who ${target.name} is: ${target.headline ?? "(unknown)"}
Why I want to meet them: ${target.note || "(not given)"}
How well I know ${mutual.name}: ${mutual.closeness.reason}. ${mutual.headline ? `They are: ${mutual.headline}.` : ""}

How I write: ${s.voice || "plain, short, friendly"}

Rules:
- Under 120 words in total. Plain text, no subject line, no markdown.
- Open with their first name. Match warmth to how well I know them; never pretend to be closer than the history shows.
- Include a short forwardable blurb in quotes, written in my first person and addressed to ${target.name}, that ${mutual.name} can paste to ${target.name} unchanged.
- Make it explicitly easy to say no.
- Do not invent facts about anyone. If a detail is missing, leave it out.
- Sign off with my first name only.
Return only the message.`;

  try {
    const res = await anthropic().messages.create({
      model: config.model,
      max_tokens: 600,
      messages: [{ role: "user", content: prompt }],
    });
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    return text ? { text, source: config.model } : { text: fallback, source: "template" };
  } catch (e) {
    console.error("draft failed, using template:", e);
    return { text: fallback, source: "template (Claude error)" };
  }
}
