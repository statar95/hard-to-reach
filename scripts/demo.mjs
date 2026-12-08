#!/usr/bin/env node
// `npm run demo`: wipe the local store and start the app in mock mode.
// With no Unipile env set, the first request seeds 4 fictional targets, their fictional
// mutuals and fictional message histories (src/lib/demo.ts). Nothing touches LinkedIn.

import { rmSync } from "node:fs";
import { spawn } from "node:child_process";

const env = { ...process.env };
// Force mock mode even if your shell happens to have Unipile credentials exported.
for (const k of ["UNIPILE_DSN", "UNIPILE_API_KEY", "UNIPILE_ACCOUNT_ID"]) env[k] = "";

rmSync(".data/store.json", { force: true });
console.log("Demo: fresh fictional data. Open http://localhost:3000\n");

const child = spawn("npx", ["next", "dev", ...process.argv.slice(2)], { stdio: "inherit", env });
child.on("exit", (code) => process.exit(code ?? 0));
