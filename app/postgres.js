import pg from "pg";
import { isDeepStrictEqual } from "node:util";

let pool;
export function connection() {
  if (!process.env.DATABASE_URL) throw Error("Missing DATABASE_URL");
  if (!pool) {
    const url = new URL(process.env.DATABASE_URL);
    if (url.searchParams.get("sslmode") === "require")
      url.searchParams.set("sslmode", "verify-full");
    pool = new pg.Pool({
      connectionString: url.toString(),
      max: 4,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    pool.on("error", (error) =>
      console.error("PostgreSQL connection", error.code),
    );
  }
  return pool;
}

const schema = process.env.PADEL_TEST_SCHEMA || "padel";
if (!/^(padel|padel_test_[a-f0-9]{32})$/.test(schema))
  throw Error("Invalid schema");

// One statement gives readers a consistent snapshot without taking the writer lock.
export async function readState(client) {
  const result = await client.query(`
 SELECT
 coalesce((SELECT jsonb_agg(details||jsonb_build_object('id',id,'name',name,'side',side) ORDER BY position) FROM ${schema}.players),'[]') AS players,
 coalesce((SELECT jsonb_agg(details||jsonb_build_object('id',id,'club',club,'date',to_char(day,'YYYY-MM-DD'),'time',to_char(start_time,'HH24:MI'),'courts',courts,
 'ids',coalesce((SELECT jsonb_agg(player_id ORDER BY position) FROM ${schema}.registrations WHERE event_id=e.id),'[]')) ORDER BY day,start_time,id) FROM ${schema}.events e),'[]') AS events,
 coalesce((SELECT jsonb_object_agg(token,jsonb_build_object('user',CASE WHEN is_admin THEN 'admin' ELSE player_id::text END,'expires',expires)) FROM ${schema}.sessions),'{}') AS sessions`);
  return result.rows[0];
}

export async function saveChanges(client, before, state) {
  const query = (sql, values) => client.query(sql, values);
  const players = new Map(before.players.map((p) => [p.id, p]));
  const events = new Map(before.events.map((e) => [e.id, e]));
  for (const player of state.players) {
    const { id, name, side, ...details } = player;
    const old = players.get(id);
    players.delete(id);
    if (isDeepStrictEqual(old, player)) continue;
    await query(
      `INSERT INTO ${schema}.players(id,name,side,details) VALUES ($1,$2,$3,$4)
 ON CONFLICT(id) DO UPDATE SET name=excluded.name,side=excluded.side,details=excluded.details`,
      [id, name, side, details],
    );
  }
  for (const event of state.events) {
    const { id, club, date, time, courts, ids, ...details } = event;
    const old = events.get(id);
    events.delete(id);
    if (isDeepStrictEqual(old, event)) continue;
    await query(
      `INSERT INTO ${schema}.events(id,club,day,start_time,courts,details) VALUES($1,$2,$3,$4,$5,$6)
 ON CONFLICT(id) DO UPDATE SET club=excluded.club,day=excluded.day,start_time=excluded.start_time,courts=excluded.courts,details=excluded.details`,
      [id, club, date, time, courts, details],
    );
    if (!isDeepStrictEqual(old?.ids, ids)) {
      await query(`DELETE FROM ${schema}.registrations WHERE event_id=$1`, [
        id,
      ]);
      if (ids.length)
        await query(
          `INSERT INTO ${schema}.registrations(event_id,player_id,position) SELECT $1,player_id,ordinality FROM unnest($2::uuid[]) WITH ORDINALITY AS t(player_id,ordinality)`,
          [id, ids],
        );
    }
  }
  if (events.size)
    await query(`DELETE FROM ${schema}.events WHERE id=ANY($1::uuid[])`, [
      [...events.keys()],
    ]);
  if (players.size)
    await query(`DELETE FROM ${schema}.players WHERE id=ANY($1::uuid[])`, [
      [...players.keys()],
    ]);
  const removed = Object.keys(before.sessions).filter(
    (k) => !Object.hasOwn(state.sessions, k),
  );
  if (removed.length)
    await query(`DELETE FROM ${schema}.sessions WHERE token=ANY($1::text[])`, [
      removed,
    ]);
  for (const [key, session] of Object.entries(state.sessions)) {
    if (isDeepStrictEqual(before.sessions[key], session)) continue;
    const admin = session.user === "admin";
    await query(
      `INSERT INTO ${schema}.sessions(token,player_id,is_admin,expires) VALUES($1,$2,$3,$4)`,
      [key, admin ? null : session.user, admin, session.expires],
    );
  }
}

export async function transact(write, run) {
  if (!write) return run(await readState(connection()));
  const client = await connection().connect();
  try {
    await client.query("BEGIN");
    // The domain mutates one group. Serialize changes before checking seats or invitations.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [schema]);
    const state = await readState(client);
    const before = structuredClone(state);
    const response = await run(state);
    await saveChanges(client, before, state);
    await client.query("COMMIT");
    return response;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function readPublicEvent(id) {
  const { rows } = await connection().query(
    `SELECT club, to_char(day,'YYYY-MM-DD') AS date, to_char(start_time,'HH24:MI') AS time, courts,
       details->'duration' AS duration, details->'extraPair' AS "extraPair",
       details->'cancelled' AS cancelled, (details ? 'winners' OR details ? 'wins') AS winners
     FROM ${schema}.events WHERE id=$1`,
    [id],
  );
  return rows[0];
}

export async function readPublicPlayer(id) {
  const { rows } = await connection().query(
    `SELECT name, side FROM ${schema}.players WHERE id=$1`,
    [id],
  );
  return rows[0];
}
