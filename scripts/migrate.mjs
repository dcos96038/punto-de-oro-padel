import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { connection, saveChanges, readState } from "../app/postgres.js";
import { readClub } from "../app/storage.js";

export async function initialize(source) {
  const schema = process.env.PADEL_TEST_SCHEMA || "padel";
  const client = await connection().connect();
  try {
    await client.query("BEGIN");
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET LOCAL search_path TO ${schema}, pg_catalog`);
    await client.query(
      readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"),
    );
    await saveChanges(
      client,
      { players: [], events: [], sessions: {} },
      source,
    );
    const saved = await readState(client);
    const sorted = (state) => ({
      ...state,
      events: [...state.events].sort((a, b) => a.id.localeCompare(b.id)),
    });
    if (!isDeepStrictEqual(sorted(source), sorted(saved)))
      throw Error("Imported records differ from source");
    await client.query("COMMIT");
    console.log(
      "Verified imported records",
      source.players.length,
      "players",
      source.events.length,
      "events",
      Object.keys(source.sessions).length,
      "sessions",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
if (process.argv.includes("--from-blob")) {
  try {
    const source = await readClub("club.json");
    if (!source) throw Error("Missing source");
    await initialize(source.state);
  } finally {
    await connection().end();
  }
}
