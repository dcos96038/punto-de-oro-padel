import { getAuth, adminEmail, googleEnabled } from "../../lib/auth";
import {
  capacity,
  schedule,
  formats,
  formatOf,
  closed,
  defaultDuration,
  drawHistory,
} from "../turns";
import { transact } from "../postgres";
import { NextResponse } from "next/server";
import { DatabaseSync } from "node:sqlite";
import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { league } from "../league";
import { draw } from "../game";
const id = randomUUID;
const token = () => randomBytes(24).toString("hex");
function initial() {
  const players = [],
    events = [];
  if (process.env.DEMO === "true") {
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    for (const [i, name] of [
      "Martín López",
      "Santiago Ruiz",
      "Lucas Pérez",
      "Nicolás Díaz",
      "Federico Gómez",
      "Tomás Silva",
    ].entries())
      players.push({
        id: id(),
        name,
        side: ["Drive", "Revés", "Ambos", "Revés", "Drive", "Ambos"][i],
        demo: true,
      });
    events.push({
      id: id(),
      date,
      time: "20:00",
      club: "Club Central Pádel",
      courts: 2,
      ids: players.map((p) => p.id),
      demo: true,
    });
  }
  return { players, events, sessions: {} };
}
let database;
function db() {
  if (!database) {
    mkdirSync("data", { recursive: true });
    database = new DatabaseSync(process.env.PADEL_DB || "data/padel.sqlite");
    database.exec(
      "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS club (id INTEGER PRIMARY KEY, state TEXT NOT NULL)",
    );
    database
      .prepare("INSERT OR IGNORE INTO club VALUES (1,?)")
      .run(JSON.stringify(initial()));
  }
  return database;
}
class InputError extends Error {}
function check(condition, msg = "Acción no permitida.") {
  if (!condition) throw new InputError(msg);
}
function field(value, max = 50) {
  check(
    typeof value === "string" && value.trim() && value.trim().length <= max,
    "Revisa los datos ingresados.",
  );
  return value.trim();
}
function profile(s, b, p = {}) {
  const name = field(b.name, 32);
  check(["Drive", "Revés", "Ambos"].includes(b.side), "Selecciona un lado.");
  check(
    !s.players.some(
      (x) => x !== p && x.name.toLowerCase() === name.toLowerCase(),
    ),
    "Ese nombre ya existe. Usa tu perfil o elige un nombre distinto.",
  );
  return Object.assign(p, { name, side: b.side });
}
function password(p, key) {
  check(
    typeof key === "string" && key.length >= 8 && key.length <= 128,
    "La contraseña debe tener entre 8 y 128 caracteres.",
  );
  return scryptSync(key, p.salt, 64);
}
function hasAccount(p) {
  return !!(p.username || p.authId);
}
function invitedPlayer(s, code) {
  if (typeof code !== "string" || !code.trim()) return;
  return s.players.find(
    (p) => !hasAccount(p) && p.code === code.trim() && p.until > Date.now(),
  );
}
function duration(value) {
  const minutes = Number(value ?? defaultDuration);
  check(
    Number.isInteger(minutes) && minutes >= 15 && minutes <= 720,
    "La duración debe ser de 15 a 720 minutos.",
  );
  return minutes;
}
async function credentials(ctx, p, secret, create) {
  check(
    typeof secret === "string" && secret.length >= 8 && secret.length <= 128,
    "La contraseña debe tener entre 8 y 128 caracteres.",
  );
  // Existing players sign in with a username. Never treat their internal alias as a deliverable address.
  const email = p
    ? create
      ? id() + "@accounts.padel.invalid"
      : p.authEmail
    : adminEmail;
  const api = getAuth().api;
  const options = { body: { email, password: secret }, returnHeaders: true };
  let result;
  try {
    if (create)
      result = await api.signUpEmail({
        ...options,
        body: { ...options.body, name: p.name },
      });
    else result = await api.signInEmail(options);
  } catch (error) {
    if (
      !p &&
      error.status === "UNAUTHORIZED" &&
      secret === process.env.ADMIN_PASSWORD
    ) {
      result = await api.signUpEmail({
        ...options,
        body: { ...options.body, name: "Administrador" },
      });
    } else if (
      error.status === "UNAUTHORIZED" ||
      error.status === "BAD_REQUEST"
    )
      throw new InputError("Usuario o contraseña incorrectos.");
    else throw error;
  }
  check(result.response.token, "No se pudo iniciar sesión.");
  if (p) {
    check(create || result.response.user.id === p.authId);
    p.authId = result.response.user.id;
    p.authEmail = email;
    delete p.hash;
    delete p.salt;
  }
  ctx.authCookies = result.headers.getSetCookie();
  ctx.user = p?.id ?? "admin";
  ctx.identity = result.response.user;
}
function paired(event, playerId) {
  return (
    event.fixedPairs?.some((pair) => pair.includes(playerId)) ||
    event.requests?.some((r) => r.pair.includes(playerId))
  );
}
function removeRequest(event, request, approved = false) {
  event.requests = event.requests.filter((r) => r !== request);
  if (!approved && request.reserved)
    event.ids = event.ids.filter((x) => x !== request.pair[1]);
}
async function apply(s, b, ctx) {
  const { action } = b;
  const player = s.players.find((p) => p.id === b.player);
  const me = s.players.find((p) => p.id === ctx.user);
  const event = s.events.find((e) => e.id === b.event);
  const admin = ctx.user === "admin";
  function login(user) {
    delete s.sessions[ctx.sid];
    ctx.sid = token();
    ctx.user = user;
    s.sessions[ctx.sid] = { user, expires: Date.now() + 30 * 86400000 };
  }
  function forgetGuest() {
    delete s.sessions[ctx.sid];
    if (ctx.sid) ctx.sid = "";
  }
  if (action === "logout") {
    forgetGuest();
    const result = await getAuth().api.signOut({
      headers: ctx.headers,
      returnHeaders: true,
    });
    ctx.authCookies = result.headers.getSetCookie();
    ctx.user = null;
    ctx.identity = null;
    ctx.pendingGoogle = false;
    return;
  }
  if (action === "login") {
    const username = field(b.username, 32).toLowerCase();
    const error = "Usuario o contraseña incorrectos.";
    const p = s.players.find((x) => x.username === username);
    if (username === "admin") {
      check(
        process.env.ADMIN_PASSWORD && b.password === process.env.ADMIN_PASSWORD,
        error,
      );
      await credentials(ctx, null, b.password, false);
    } else {
      check(p, error);
      if (!p.authId) {
        check(
          p.hash &&
            p.salt &&
            timingSafeEqual(
              password(p, b.password),
              Buffer.from(p.hash, "hex"),
            ),
          error,
        );
      }
      await credentials(ctx, p, b.password, !p.authId);
    }
    forgetGuest();
    return;
  }
  if (action === "register" || action === "connectGoogle") {
    const google = action === "connectGoogle";
    if (google)
      check(
        ctx.pendingGoogle,
        "La cuenta ya está vinculada o no tiene una sesión de Google.",
      );
    const username = google ? null : field(b.username, 32).toLowerCase();
    if (!google)
      check(
        /^[a-z0-9_.-]{3,32}$/.test(username) &&
          username !== "admin" &&
          !s.players.some((x) => x.username === username),
        "Usuario ocupado o inválido. Usa al menos 3 letras o números sin espacios.",
      );
    let p = me;
    if (b.code) {
      p = invitedPlayer(s, b.code);
      check(
        p && (!b.claimId || b.claimId === p.id),
        "La invitación no corresponde a este perfil, venció o ya fue utilizada.",
      );
    } else if (!p) {
      p = profile(s, b, { id: id() });
      s.players.push(p);
    }
    check(!hasAccount(p));
    if (google) {
      p.authId = ctx.identity.id;
      ctx.user = p.id;
      ctx.pendingGoogle = false;
    } else {
      await credentials(ctx, p, b.password, true);
      p.username = username;
      ctx.pendingGoogle = false;
    }
    delete p.code;
    delete p.until;
    for (const [key, session] of Object.entries(s.sessions))
      if (session.user === p.id) delete s.sessions[key];
    forgetGuest();
    return;
  }
  check(!ctx.pendingGoogle, "Completa tu perfil primero.");
  if (action === "featureBadges") {
    check(
      me &&
        Array.isArray(b.keys) &&
        b.keys.length <= 3 &&
        new Set(b.keys).size === b.keys.length,
    );
    const profile = league(s.players, s.events).players.find(
      (p) => p.id === me.id,
    );
    check(
      b.keys.every(
        (k) => typeof k === "string" && Object.hasOwn(profile.badges, k),
      ),
    );
    me.featured = b.keys;
    return;
  }
  if (action === "edit") {
    check(player && (admin || player === me));
    profile(s, b, player);
    return;
  }
  if (action === "join" || action === "leave") {
    check(event && !closed(event) && !event.pairs, "Inscripción cerrada.");
    let p = admin ? player : me;
    if (action === "join") {
      check(event.ids.length < capacity(event), "El turno está completo.");
      if (!p) {
        p = profile(s, b, { id: id() });
        s.players.push(p);
        if (!admin) login(p.id);
      }
      check(!event.ids.includes(p.id), "Ya está en la lista.");
      if (b.partner) {
        const partner = s.players.find((x) => x.id === b.partner);
        check(
          !admin &&
            me &&
            hasAccount(me) &&
            partner &&
            hasAccount(partner) &&
            partner !== me,
          "Selecciona otro jugador registrado.",
        );
        check(
          !paired(event, partner.id),
          "Ese jugador ya tiene pareja o solicitud.",
        );
        const reserved = !event.ids.includes(partner.id);
        check(
          !reserved || event.ids.length + 2 <= capacity(event),
          "Se necesitan dos lugares libres.",
        );
        (event.requests ??= []).push({
          id: id(),
          pair: [p.id, partner.id],
          reserved,
        });
        if (reserved) event.ids.push(p.id, partner.id);
        else event.ids.push(p.id);
      } else event.ids.push(p.id);
    } else {
      check(p && event.ids.includes(p.id));
      const request = event.requests?.find((r) => r.pair.includes(p.id));
      if (request) removeRequest(event, request);
      if (event.fixedPairs)
        event.fixedPairs = event.fixedPairs.filter(
          (pair) => !pair.includes(p.id),
        );
      event.ids = event.ids.filter((x) => x !== p.id);
    }
    return;
  }
  check(admin);
  switch (action) {
    case "approve":
    case "reject":
    case "pair":
    case "unpair": {
      check(event && !closed(event) && !event.pairs, "Inscripción cerrada.");
      const fixed = (event.fixedPairs ??= []);
      if (action === "pair") {
        const pair = [b.player, b.partner];
        check(
          b.player !== b.partner &&
            pair.every((x) => event.ids.includes(x) && !paired(event, x)),
          "Selecciona dos jugadores disponibles.",
        );
        fixed.push(pair);
      } else if (action === "unpair") {
        const index = fixed.findIndex(
          ([a, c]) => a === b.player && c === b.partner,
        );
        check(index >= 0, "La pareja cambió.");
        fixed.splice(index, 1);
      } else {
        const request = event.requests?.find((r) => r.id === b.request);
        check(request, "La solicitud ya no está disponible.");
        removeRequest(event, request, action === "approve");
        if (action === "approve") fixed.push(request.pair);
      }
      return;
    }
    case "invite":
      check(player && !hasAccount(player));
      player.code = token();
      player.until = Date.now() + 86400000;
      return { code: player.code };
    case "clear":
      s.events = s.events.filter((e) => !e.demo);
      s.players = s.players.filter(
        (p) =>
          !p.demo ||
          hasAccount(p) ||
          s.events.some((e) => e.ids.includes(p.id)),
      );
      return;
    case "create": {
      const { date, time } = b,
        courts = Number(b.courts);
      check(
        /^\d{4}-\d\d-\d\d$/.test(date) &&
          /^\d\d:\d\d$/.test(time) &&
          Date.parse(date + "T" + time + ":00-03:00") > Date.now() &&
          [1, 2, 3].includes(courts),
        "Selecciona una fecha y hora futuras y entre 1 y 3 canchas.",
      );
      const format = b.format ?? "rounds";
      check(Object.hasOwn(formats, format), "Formato no válido.");
      const entry = {
        format,
        id: id(),
        club: field(b.club, 64),
        date,
        time,
        courts,
        duration: duration(b.duration),
        extraPair: b.extraPair === true,
        ids: [],
      };
      s.events.push(entry);
      return { created: entry.id };
    }
    case "format":
      check(
        event &&
          !closed(event) &&
          !event.games?.length &&
          Object.hasOwn(formats, b.format),
        "No se puede cambiar la dinámica.",
      );
      event.format = b.format;
      return;
    case "totals":
      check(
        event?.pairs &&
          !event.cancelled &&
          formatOf(event) === "stay" &&
          b.revision === (event.revision ?? 0) &&
          JSON.stringify(event.pairs) === JSON.stringify(b.pairs),
        "El turno cambió. Actualiza la página.",
      );
      check(
        Array.isArray(b.wins) &&
          b.wins.length === event.pairs.length &&
          b.wins.every((n) => Number.isInteger(n) && n >= 0 && n <= 999) &&
          b.wins.some(Boolean),
        "Indica las victorias de cada pareja y al menos una victoria en total.",
      );
      event.wins = b.wins;
      delete event.winners;
      event.revision = (event.revision ?? 0) + 1;
      return;
    case "duration":
      check(event && !closed(event), "El turno ya está cerrado.");
      event.duration = duration(b.duration);
      check(!closed(event), "Elige una duración que termine en el futuro.");
      return;
    case "cancel":
      check(event && !closed(event) && !event.games?.length);
      event.cancelled = true;
      return;
    case "unlock":
      check(
        event && !closed(event) && !event.games?.length && event.pairs,
        "El sorteo ya no está disponible.",
      );
      event.draws = drawHistory(event);
      event.draws.at(-1).undoneAt = Date.now();
      delete event.pairs;
      return;
    case "draw":
      check(
        event && !closed(event) && !event.games?.length,
        "El turno ya está cerrado.",
      );
      event.draws = drawHistory(event);
      check(
        event.ids.length === capacity(event),
        "Faltan jugadores para completar el turno.",
      );
      check(!event.requests?.length, "Revisa las solicitudes pendientes.");
      const fixed = event.fixedPairs ?? [];
      event.pairs = draw(
        s.players.filter((p) => event.ids.includes(p.id)),
        event.courts,
        event.extraPair,
        fixed,
      );
      event.draws.push({
        at: Date.now(),
        fixedCount: fixed.length,
        pairs: event.pairs,
        names: event.pairs.map((pair) =>
          pair.map((id) => s.players.find((p) => p.id === id).name),
        ),
      });
      return;
    case "finish":
      check(
        event?.pairs &&
          formatOf(event) !== "stay" &&
          (b.revision ?? 0) === (event.revision ?? 0) &&
          formatOf(event) === (b.format ?? "rounds") &&
          !event.cancelled &&
          JSON.stringify(event.pairs) === JSON.stringify(b.pairs),
        "El sorteo cambió. Actualiza la página.",
      );
      check(
        Array.isArray(b.winners) &&
          b.winners.length === event.courts * schedule(event).length &&
          b.winners.some((x) => x != null) &&
          b.winners.every((x) => x === 0 || x === 1 || x === null),
        "Selecciona el resultado de al menos un partido.",
      );
      event.winners = b.winners;
      event.revision = (event.revision ?? 0) + 1;
      return;
    default:
      throw new InputError("Acción desconocida.");
  }
}
const attempts = new Map();
async function respond(req, b, s, identity) {
  const sid = req.cookies.get("session")?.value;
  const session = s.sessions[sid];
  const guest =
    session?.expires > Date.now()
      ? s.players.find((x) => x.id === session.user && !hasAccount(x))
      : null;
  const owner = identity
    ? s.players.find((p) => p.authId === identity.id)
    : null;
  const admin = identity?.email === adminEmail && !identity.emailVerified;
  const pendingGoogle =
    !!identity &&
    !owner &&
    !admin &&
    identity.emailVerified &&
    !identity.email.endsWith(".invalid");
  const ctx = {
    sid,
    identity,
    pendingGoogle,
    headers: req.headers,
    user: admin ? "admin" : (owner?.id ?? guest?.id ?? null),
  };
  let extra;
  if (b?.action === "inspectInvite") {
    extra = { claimId: invitedPlayer(s, b.code)?.id ?? null };
  } else if (b) {
    if (["login", "register"].includes(b.action)) {
      const key = Math.floor(Date.now() / 60000);
      if (!attempts.has(key)) {
        attempts.clear();
        attempts.set(key, 0);
      }
      check(attempts.get(key) < 30, "Demasiados intentos. Espera un minuto.");
      attempts.set(key, attempts.get(key) + 1);
    }
    for (const [key, v] of Object.entries(s.sessions))
      if (v.expires < Date.now()) delete s.sessions[key];
    extra = await apply(s, b, ctx);
  }
  const { players, summaries } = league(
    s.players.map(({ id, name, side, username, authId, featured }) => ({
      id,
      name,
      side,
      account: !!(username || authId),
      featured,
    })),
    s.events,
  );
  const response = NextResponse.json(
    {
      players,
      summaries,
      serverNow: Date.now(),
      events: s.events
        .map(({ requests, ...event }) => ({
          ...event,
          ...(requests && {
            requests:
              ctx.user === "admin"
                ? requests
                : requests.filter((r) => r.pair.includes(ctx.user)),
            pendingIds: requests.flatMap((r) => r.pair).sort(),
          }),
        }))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
      user: ctx.user,
      googleEnabled,
      googleProfile: ctx.pendingGoogle ? ctx.identity.name || "Jugador" : null,
      authenticated: !!ctx.identity && !ctx.pendingGoogle,
      ...extra,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (ctx.sid !== sid)
    response.cookies.set("session", ctx.sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.headers.get("x-forwarded-proto") === "https",
      path: "/",
      maxAge: ctx.sid ? 2592000 : 0,
    });
  for (const cookie of ctx.authCookies ?? [])
    response.headers.append("set-cookie", cookie);
  return response;
}
let queue = Promise.resolve();
async function localRequest(run) {
  const task = queue.then(run);
  queue = task.catch(() => {});
  return task;
}
async function handle(req, b) {
  const write = !!b && b.action !== "inspectInvite";
  try {
    const session = await getAuth().api.getSession({ headers: req.headers });
    const run = (state) => respond(req, b, state, session?.user);
    if (process.env.DATABASE_URL || process.env.VERCEL)
      return await transact(write, run);
    return await localRequest(async () => {
      const conn = db();
      conn.exec("BEGIN IMMEDIATE");
      try {
        const state = JSON.parse(
          conn.prepare("SELECT state FROM club").get().state,
        );
        const result = await run(state);
        if (write)
          conn.prepare("UPDATE club SET state=?").run(JSON.stringify(state));
        conn.exec("COMMIT");
        return result;
      } catch (error) {
        conn.exec("ROLLBACK");
        throw error;
      }
    });
  } catch (error) {
    if (!(error instanceof InputError)) {
      console.error("Club storage", error.name, error.code);
      return NextResponse.json(
        { error: "No se pudo acceder a los datos. Intenta nuevamente." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: error.code ? "Error de almacenamiento." : error.message },
      { status: 400 },
    );
  }
}
export function GET(req) {
  return handle(req);
}
export async function POST(req) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (req.headers.has("origin") &&
      req.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL).origin)
  )
    return new Response(null, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body?.action) return new Response(null, { status: 400 });
  return handle(req, body);
}
