// Every environment variable the app reads, in one place.

/** The Claude model used to draft intro asks. Override with ANTHROPIC_MODEL. */
export const DEFAULT_MODEL = "claude-sonnet-5-5";

const int = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== undefined && v !== "" ? Math.max(0, Math.floor(n)) : fallback;
};

export const config = {
  model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
  anthropicKey: process.env.ANTHROPIC_API_KEY || "",

  unipileDsn: process.env.UNIPILE_DSN || "",
  unipileKey: process.env.UNIPILE_API_KEY || "",
  unipileAccountId: process.env.UNIPILE_ACCOUNT_ID || "",

  /** Minimum gap between any two Unipile calls. LinkedIn flags bursts of automation. */
  minDelayMs: int(process.env.UNIPILE_MIN_DELAY_MS, 2500),
  /** Upper bound on mutuals per target whose message history is read. */
  maxMutualsScored: int(process.env.MAX_MUTUALS_SCORED, 20),
  /** Closeness lookups are cached this long before being read again. */
  closenessTtlDays: 14,

  appPassword: process.env.APP_PASSWORD || "",
  isProd: process.env.NODE_ENV === "production",
};

export const hasClaude = () => Boolean(config.anthropicKey);
export const hasUnipile = () => Boolean(config.unipileDsn && config.unipileKey && config.unipileAccountId);
/** Mock mode: no Unipile account, so lookups and sends use the fictional demo network. */
export const isMock = () => !hasUnipile();
