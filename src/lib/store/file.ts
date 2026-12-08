import { promises as fs } from "node:fs";
import path from "node:path";
import type { AskLog, Closeness, Settings, Target } from "../types";
import type { Store } from "./types";
import { isMock } from "../config";

// Default store: one JSON file under .data/. Fine for one person; not for a team.

interface Db {
  targets: Target[];
  settings: Settings;
  closeness: Record<string, Closeness & { fetched_at: string }>;
  asks: AskLog[];
}

export const DATA_FILE = path.join(process.cwd(), ".data", "store.json");

export const DEFAULT_SETTINGS: Settings = {
  your_name: "",
  about_you: "",
  voice: "Short and warm. First names. No exclamation marks. Plain words, no buzzwords.",
};

const empty = (): Db => ({ targets: [], settings: { ...DEFAULT_SETTINGS }, closeness: {}, asks: [] });

let chain: Promise<unknown> = Promise.resolve();

async function load(): Promise<Db> {
  try {
    return { ...empty(), ...JSON.parse(await fs.readFile(DATA_FILE, "utf8")) };
  } catch {
    // First run with no Unipile account: start with the fictional demo so there is something to click.
    if (isMock()) {
      const { demoDb } = await import("../demo");
      return { ...empty(), ...demoDb() };
    }
    return empty();
  }
}

async function save(db: Db) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, DATA_FILE);
}

/** Serialises read-modify-write cycles within this process. */
function tx<T>(fn: (db: Db) => T | Promise<T>, write = true): Promise<T> {
  const run = chain.then(async () => {
    const db = await load();
    const out = await fn(db);
    if (write) await save(db);
    return out;
  });
  chain = run.catch(() => undefined);
  return run;
}
const read = <T>(fn: (db: Db) => T) => tx(fn, false);

export const fileStore: Store = {
  kind: "file",

  listTargets: () => read((db) => [...db.targets].sort((a, b) => b.created_at.localeCompare(a.created_at))),
  getTarget: (id) => read((db) => db.targets.find((t) => t.id === id) ?? null),
  putTarget: (t) =>
    tx((db) => {
      const i = db.targets.findIndex((x) => x.id === t.id);
      if (i >= 0) db.targets[i] = t;
      else db.targets.push(t);
    }),
  deleteTarget: (id) =>
    tx((db) => {
      db.targets = db.targets.filter((t) => t.id !== id);
    }),

  getSettings: () => read((db) => ({ ...DEFAULT_SETTINGS, ...db.settings })),
  putSettings: (s) =>
    tx((db) => {
      db.settings = s;
    }),

  getCloseness: (id) => read((db) => db.closeness[id] ?? null),
  putCloseness: (id, c) =>
    tx((db) => {
      db.closeness[id] = { ...c, fetched_at: new Date().toISOString() };
    }),

  logAsk: (a) =>
    tx((db) => {
      db.asks.push({ ...a, id: crypto.randomUUID(), at: new Date().toISOString() });
    }),
};
