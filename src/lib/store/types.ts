import type { AskLog, Closeness, Settings, Target } from "../types";

/**
 * Everything the app persists. The default is a JSON file (src/lib/store/file.ts).
 * To use a database, implement this interface and return it from getStore().
 */
export interface Store {
  kind: string;
  listTargets(): Promise<Target[]>;
  getTarget(id: string): Promise<Target | null>;
  putTarget(t: Target): Promise<void>;
  deleteTarget(id: string): Promise<void>;

  getSettings(): Promise<Settings>;
  putSettings(s: Settings): Promise<void>;

  /** Cached closeness per mutual provider_id, so repeat lookups don't re-hit LinkedIn. */
  getCloseness(providerId: string): Promise<(Closeness & { fetched_at: string }) | null>;
  putCloseness(providerId: string, c: Closeness): Promise<void>;

  logAsk(a: Omit<AskLog, "id" | "at">): Promise<void>;
}
