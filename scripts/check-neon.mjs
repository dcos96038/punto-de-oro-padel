import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID, scryptSync } from "node:crypto";
import assert from "node:assert/strict";
const schema = "padel_test_" + randomUUID().replaceAll("-", "");
process.env.PADEL_TEST_SCHEMA = schema;
process.env.BETTER_AUTH_URL = "http://127.0.0.1:3137";
process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID();
const { prefix } = await import("../lib/auth.js");
await import("./auth-migrate.mjs");
const { initialize } = await import("./migrate.mjs");
const { connection, readState } = await import("../app/postgres.js");
const password = randomUUID();
const players = [1, 2, 3].map((n) => ({
  id: randomUUID(),
  name: "Test " + n,
  side: "Ambos",
}));
const salt = randomUUID();
Object.assign(players[1], {
  username: "legacy",
  salt,
  hash: scryptSync(password, salt, 64).toString("hex"),
});
const event = {
  id: randomUUID(),
  date: "2039-10-12",
  time: "20:00",
  club: "Test",
  courts: 1,
  ids: players.map((p) => p.id),
  format: "stay",
};
const session = randomUUID();
await initialize({
  players,
  events: [event],
  sessions: {
    [session]: { user: players[0].id, expires: Date.now() + 3600000 },
  },
});
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3137", "-H", "127.0.0.1"],
  {
    env: { ...process.env, ADMIN_PASSWORD: password },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
try {
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (chunk) => {
      if (/ready/i.test(chunk.toString())) resolve();
    });
    server.once("exit", () => reject(Error("Test server exited")));
  });
  async function api(body, cookie = "") {
    const response = await fetch("http://127.0.0.1:3137/api", {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", cookie },
      body: body ? JSON.stringify({ event: event.id, ...body }) : undefined,
    });
    const data = await response.json();
    return {
      status: response.status,
      data,
      cookie: response.headers.get("set-cookie")?.split(";")[0],
    };
  }
  const original = await api(null, "session=" + session);
  assert.equal(original.data.user, players[0].id);
  const joins = await Promise.all(
    ["Test A", "Test B"].map((name) =>
      api({ action: "join", side: "Ambos", name }),
    ),
  );
  assert.deepEqual(joins.map((j) => j.status).sort(), [200, 400]);
  const snapshot = await readState(connection());
  assert.equal(snapshot.players.length, 4);
  assert.equal(snapshot.events[0].ids.length, 4);
  assert.equal(snapshot.sessions[session].user, players[0].id);
  const legacy = await api({ action: "login", username: "legacy", password });
  assert.equal(legacy.data.user, players[1].id);
  assert.equal((await api(null, legacy.cookie)).data.user, players[1].id);
  const migrated = (await readState(connection())).players.find(
    (p) => p.id === players[1].id,
  );
  assert.ok(migrated.authId && !migrated.hash && !migrated.salt);
  assert.equal(
    (await api({ action: "login", username: "legacy", password })).data.user,
    players[1].id,
  );
  console.log("Existing player successfully migrated to Better Auth");
  const login = await api({ action: "login", username: "admin", password });
  assert.equal(login.data.user, "admin");
  const admin = (body) => api(body, login.cookie);
  const draw = await admin({ action: "draw" });
  const pairs = draw.data.events[0].pairs;
  const game = await admin({
    action: "totals",
    pairs,
    revision: 0,
    wins: [0, 1],
  });
  assert.equal(game.status, 200);
  const persisted = await api();
  assert.equal(persisted.data.players.filter((p) => p.won === 1).length, 2);
  assert.equal(persisted.data.players.filter((p) => p.lost === 1).length, 2);
  assert.equal(persisted.data.events[0].draws.length, 1);
  for (const p of persisted.data.players) {
    assert.equal(p.elo, p.won ? 816 : 784);
    assert.equal(p.badges.king, p.won ? 1 : undefined);
  }
  const corrected = await admin({
    action: "totals",
    pairs,
    revision: 1,
    wins: [5, 0],
  });
  assert.equal(corrected.status, 200);
  const replay = await api();
  assert.deepEqual(replay.data.events[0].wins, [5, 0]);
  for (const p of replay.data.players) {
    const won = pairs[0].includes(p.id);
    assert.equal(p.elo, won ? 840 : 760);
    assert.equal(p.badges.king, won ? 1 : undefined);
    assert.equal(p.badges.fire, won ? 1 : undefined);
  }
  console.log("Neon verified Elo, corrections and badges after reload");
  const invite = await admin({ action: "invite", player: players[0].id });
  const account = await api({
    action: "register",
    username: "test_account",
    password,
    code: invite.data.code,
  });
  assert.equal(account.data.user, players[0].id);
  assert.equal((await api(null, "session=" + session)).data.user, null);
  assert.equal(
    (await api({ action: "login", username: "test_account", password })).data
      .user,
    players[0].id,
  );
  console.log(
    "Neon passed: import, simultaneous last seat, rollback, session, draw, results, profile and login",
  );
} finally {
  if (server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
  await connection().query(`DROP SCHEMA ${schema} CASCADE`);
  for (const table of [
    "passkey",
    "session",
    "account",
    "verification",
    "rate",
    "user",
  ])
    await connection().query(`DROP TABLE IF EXISTS "${prefix}${table}"`);
  await connection().end();
}
