import { getMigrations } from "better-auth/db/migration";
import { getAuth } from "../lib/auth.js";
const config = getAuth().options;
const { runMigrations, toBeCreated, toBeAdded } = await getMigrations(config);
console.log(
  "Better Auth schema:",
  toBeCreated.map((t) => t.table),
  toBeAdded.length,
  "updates",
);
await runMigrations();
