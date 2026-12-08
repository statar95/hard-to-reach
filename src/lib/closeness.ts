// How close are you to a mutual? Read from your LinkedIn message history with them.
//
//   recency  up to 50 points, halving every 90 days since the last message
//   volume   up to 30 points, log-scaled: 1 message ~6, 8 messages ~19, 30+ ~30
//   replies  20 points if they have ever written back
//
// Never messaged = 0. The score orders the list; the reason is what you read.

import type { Closeness } from "./types";
import type { ChatMessage } from "./unipile";

const DAY = 86_400_000;

export function ago(iso: string, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  const y = Math.round(days / 365);
  return y === 1 ? "a year ago" : `${y} years ago`;
}

export function scoreHistory(messages: ChatMessage[], chatId: string | null, now = Date.now()): Closeness {
  if (!messages.length) {
    return {
      score: 0,
      reason: "connected, never messaged",
      message_count: 0,
      last_message_at: null,
      they_replied: false,
      chat_id: chatId,
    };
  }
  const last = messages.reduce((a, m) => (m.sent_at > a ? m.sent_at : a), messages[0].sent_at);
  const theyReplied = messages.some((m) => !m.is_me);
  const days = Math.max(0, (now - new Date(last).getTime()) / DAY);
  const recency = 50 * Math.pow(0.5, days / 90);
  const volume = Math.min(30, Math.log2(messages.length + 1) * 6);
  const score = Math.round(recency + volume + (theyReplied ? 20 : 0));
  const n = messages.length;
  const reason = [
    `messaged ${ago(last, now)}`,
    `${n} message${n === 1 ? "" : "s"}`,
    theyReplied ? "they reply" : "no reply yet",
  ].join(", ");
  return { score, reason, message_count: n, last_message_at: last, they_replied: theyReplied, chat_id: chatId };
}
