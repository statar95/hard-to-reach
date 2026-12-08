export type TargetStatus =
  | "new" // added, not looked up yet
  | "no_mutuals" // looked up, nobody in common
  | "has_mutuals" // looked up, at least one mutual, nobody asked yet
  | "asked" // an intro ask went to one mutual
  | "introduced"
  | "declined"
  | "error";

export interface Closeness {
  /** 0..100. 0 means you have never messaged them. */
  score: number;
  /** Human-readable, e.g. "messaged 3 weeks ago, 14 messages, they reply". */
  reason: string;
  message_count: number;
  last_message_at: string | null;
  they_replied: boolean;
  chat_id: string | null;
}

export interface Mutual {
  provider_id: string;
  name: string;
  headline: string | null;
  avatar_url: string | null;
  profile_url: string | null;
  closeness: Closeness;
}

export interface Target {
  id: string;
  name: string;
  linkedin_url: string;
  /** Why you want to reach them. Feeds the draft. */
  note: string;
  headline: string | null;
  avatar_url: string | null;
  provider_id: string | null;
  status: TargetStatus;
  mutuals: Mutual[];
  /** provider_id of the mutual you asked, when status is asked/introduced/declined. */
  asked_mutual_id: string | null;
  asked_at: string | null;
  error: string | null;
  looked_up_at: string | null;
  created_at: string;
}

export interface Settings {
  /** Your name, used to sign drafts and in the forwardable blurb. */
  your_name: string;
  /** One line on who you are, written in the third person for the blurb. */
  about_you: string;
  /** "How I write": free-text voice notes the drafter follows. */
  voice: string;
}

export interface AskLog {
  id: string;
  target_id: string;
  mutual_id: string;
  text: string;
  via: "linkedin" | "copy" | "simulated";
  at: string;
}
