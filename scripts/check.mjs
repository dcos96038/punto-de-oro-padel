import { DatabaseSync } from "node:sqlite";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rmSync } from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const file = join(tmpdir(), randomUUID() + ".sqlite");
const password = randomUUID();
const authEnv = {
  BETTER_AUTH_SECRET: randomUUID() + randomUUID(),
  BETTER_AUTH_URL: "http://localhost:3134",
  GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: randomUUID(),
  PADEL_DB: file,
  DATABASE_URL: "",
  VERCEL: "",
};
execFileSync(process.execPath, ["scripts/auth-migrate.mjs"], {
  env: { ...process.env, ...authEnv },
});
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3134", "-H", "127.0.0.1"],
  {
    env: {
      ...process.env,
      ...authEnv,
      VERCEL: "",
      ADMIN_PASSWORD: password,
      DEMO: "true",
      PADEL_DB: file,
    },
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
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1350, height: 960 },
    });
    page.setDefaultTimeout(7000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const navigate = (name) =>
      page.getByRole("link", { name, exact: true }).click();
    const fill = (name, value) =>
      page.locator('dialog [name="' + name + '"]').fill(value);
    const visible = (text) =>
      page.getByText(text, { exact: true }).first().waitFor();
    page.on("pageerror", (e) => console.error(e));
    await page.goto("http://localhost:3134");
    await visible("Me anoto");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { promise: blockedRequest, resolve: holdRequest } =
      Promise.withResolvers();
    await page.route("**/api", (route) => holdRequest(route), { times: 1 });
    await page.reload();
    const request = await blockedRequest;
    await page.getByRole("status").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const court = page.locator(".hero");
    const loadingBox = await court.boundingBox();
    assert.ok(loadingBox);
    assert.equal(
      await court.evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
    );
    await request.abort();
    await page.locator("main").getByRole("alert").waitFor();
    await click("Reintentar");
    await visible("Me anoto");
    const loadedBox = await court.boundingBox();
    assert.ok(Math.abs(loadingBox.y - loadedBox.y) < 2);
    assert.ok(Math.abs(loadingBox.height - loadedBox.height) < 2);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const origin = "http://localhost:3134";
    const loadingPage = await browser.newPage({ reducedMotion: "reduce" });
    loadingPage.setDefaultTimeout(7000);
    const {
      players,
      events: [demo],
    } = await (await page.request.get(origin + "/api")).json();
    for (const width of [375, 1350]) {
      await loadingPage.setViewportSize({ width, height: 812 });
      for (const [path, view, selector] of [
        ["/", "turnos", ".hero"],
        ["/turno/" + demo.id, "turnos", ".hero"],
        ["/jugadores", "jugadores", ".grid .row"],
        ["/historial", "historial", ".eventRow"],
        ["/ranking", "ranking", ".ranking table"],
        ["/jugador/" + players[0].id, "perfil", ".playerPanel"],
      ]) {
        const blocked = Promise.withResolvers();
        await loadingPage.route("**/api", (route) => blocked.resolve(route), {
          times: 1,
        });
        await loadingPage.goto(origin + path);
        const route = await blocked.promise;
        assert.equal(
          await loadingPage.getByRole("status").textContent(),
          "Cargando " + view + "…",
        );
        await loadingPage
          .locator(".loadingView " + selector)
          .first()
          .waitFor();
        const active = await loadingPage
          .locator("nav [aria-current]")
          .allTextContents();
        assert.deepEqual(
          active.map((label) => label.toLowerCase()),
          view === "perfil" ? [] : [view],
        );
        assert.ok(
          await loadingPage.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await route.continue();
        await loadingPage
          .locator(".loadingView")
          .waitFor({ state: "detached" });
      }
    }
    await loadingPage.goto(origin + "/?vista=jugadores");
    await loadingPage
      .getByRole("heading", { name: "Jugadores", exact: true })
      .waitFor();
    assert.equal(loadingPage.url(), origin + "/jugadores");
    const reads = [];
    loadingPage.on("request", (req) => {
      if (req.url() === origin + "/api") reads.push(req.url());
    });
    for (const tab of ["Historial", "Ranking"]) {
      await loadingPage.getByRole("link", { name: tab, exact: true }).click();
      await loadingPage
        .getByRole("heading", { name: tab, exact: true })
        .waitFor();
      assert.equal(loadingPage.url(), origin + "/" + tab.toLowerCase());
    }
    await loadingPage.goBack();
    await loadingPage
      .getByRole("heading", { name: "Historial", exact: true })
      .waitFor();
    await loadingPage.goForward();
    await loadingPage
      .getByRole("heading", { name: "Ranking", exact: true })
      .waitFor();
    assert.equal(reads.length, 0);
    await loadingPage.reload();
    await loadingPage
      .getByRole("heading", { name: "Ranking", exact: true })
      .waitFor();
    await loadingPage.close();
    for (const id of [demo.id, "invalid"]) {
      const response = await page.request.get(origin + "/?turno=" + id, {
        headers: { "User-Agent": "WhatsApp/2.24.1" },
      });
      assert.equal(response.url(), origin + "/turno/" + id);
      const head = (await response.text()).split("</head>")[0];
      if (id === demo.id)
        assert.ok(
          head.includes(
            'property="og:url" content="' + origin + "/turno/" + id + '"',
          ),
        );
      const imageUrl = head.match(/property="og:image" content="([^"]+)"/)?.[1];
      assert.equal(
        imageUrl,
        origin + "/og" + (id === demo.id ? "?turno=" + id : ""),
      );
      assert.equal(head.includes(demo.club), id === demo.id);
      assert.ok(!head.includes("Martín López"));
      const png = await page.request.get(imageUrl);
      assert.equal(png.headers()["content-type"], "image/png");
      const bytes = await png.body();
      assert.equal(bytes.readUInt32BE(16), 1200);
      assert.equal(bytes.readUInt32BE(20), 630);
      console.log("Preview verified", bytes.length);
    }
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await click("Me anoto");
    await fill("name", "Jugador Prueba");
    await click("Confirmar inscripción");
    await visible("Ya estoy anotado");
    await click("Jugador");
    await click("Mi cuenta");
    await click("Crear cuenta");
    await fill("username", "jugador1");
    await fill("password", "test-demo-123");
    await click("Crear cuenta");
    await page.locator("dialog").waitFor({ state: "detached" });
    await click("Jugador");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    await click("Agregar llave de acceso");
    await visible("Llave de acceso activada.");
    await click("Cerrar sesión");
    await click("Iniciar sesión");
    await click("Usar llave de acceso");
    await visible("Ya estoy anotado");
    await click("Jugador");
    await click("Mi cuenta");
    await click("Cerrar sesión");
    const testUrl = "http://localhost:3134/api/auth/";
    assert.equal(
      (
        await page.request.post(testUrl + "sign-up/email", { data: {} })
      ).status(),
      404,
    );
    const oauth = await page.request.post(testUrl + "sign-in/social", {
      headers: { Origin: "http://localhost:3134" },
      data: { provider: "google", callbackURL: "/", disableRedirect: true },
    });
    const google = new URL((await oauth.json()).url);
    assert.equal(google.hostname, "accounts.google.com");
    assert.equal(
      google.searchParams.get("redirect_uri"),
      testUrl + "callback/google",
    );
    console.log(
      "Virtual passkey login and Google authorization redirect verified",
    );

    await click("Iniciar sesión");
    await fill("username", "admin");
    await fill("password", password);
    await click("Ingresar");
    await click("Anotar jugador");
    await fill("name", "Otro Jugador");
    await click("Confirmar inscripción");
    await click("Sortear parejas");
    await click("Volver a sortear");
    await click("Confirmar nuevo sorteo");
    await visible("Nuevo sorteo · Sorteo n.º 2");
    await click("Deshacer sorteo");
    await click("Confirmar anulación");
    await visible("Sorteo anulado");
    await click("Sortear parejas");
    await visible("Nuevo sorteo · Sorteo n.º 3");
    const spectator = await browser.newPage();
    await spectator.goto("http://localhost:3134");
    await spectator.getByText("Historial de sorteos (3)").click();
    await spectator.getByText("Sorteo n.º 2 · Anulado").waitFor();
    assert.equal(await spectator.locator(".record").count(), 3);
    assert.equal(await spectator.getByText("Volver a sortear").count(), 0);
    await spectator.close();
    await click("Cargar resultados");
    for (const i of [0, 1])
      await page.locator('select[name="' + i + '"]').selectOption("1");
    await click("Guardar resultados");
    await visible("Turno finalizado");
    const read = async () =>
      await (await page.request.get("http://localhost:3134/api")).json();
    const before = await read();
    assert.equal(before.players.filter((p) => p.won === 1).length, 4);
    await click("Corregir resultados");
    for (const i of [0, 1])
      await page.locator('select[name="' + i + '"]').selectOption("0");
    await click("Guardar resultados");
    await page.locator("dialog").waitFor({ state: "detached" });
    const after = await read();
    assert.ok(
      after.players.every(
        (p, i) =>
          p.lost === before.players[i].won && p.won === before.players[i].lost,
      ),
    );
    await navigate("Ranking");
    await visible("100%").catch(() =>
      page.getByText("100%", { exact: true }).first().waitFor(),
    );
    assert.equal(await page.locator("tbody tr").count(), 8);
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await navigate("Turnos");
    await click("Nuevo turno");
    await click("Hoy");
    const date = page.locator("[name=date]");
    const today = await date.inputValue();
    await click("Mañana");
    assert.equal(
      Date.parse(await date.inputValue()) - Date.parse(today),
      86400000,
    );
    for (const n of [3, 2, 1]) {
      await page.locator("[name=courts]").selectOption(String(n));
      await click(n * 2 + 1 + " parejas " + (n * 4 + 2) + " jugadores");
      await click(n * 2 + " parejas " + n * 4 + " jugadores");
    }
    await fill("club", "Test Club");
    await fill("date", "2039-02-12");
    await fill("time", "20:00");
    await click("60 min");
    await click("Publicar turno");
    await visible("4 lugares libres");
    await visible("20:00–21:00 h");
    await click("Editar duración · 60 min");
    await click("120 min");
    await click("Guardar duración");
    await visible("20:00–22:00 h");
    const url = page.url();
    const guest = await browser.newPage();
    await guest.goto(url);
    await guest.getByText("Test Club").waitFor();
    const event = (await read()).events.find((e) => e.club === "Test Club").id;
    const post = async (data) =>
      guest.request.post("http://localhost:3134/api", {
        data: { event, ...data },
      });
    assert.equal((await post({ action: "cancel" })).status(), 400);
    await post({
      action: "login",
      username: "jugador1",
      password: "test-demo-123",
    });
    assert.ok((await post({ action: "join" })).ok());
    assert.equal((await post({ action: "join" })).status(), 400);
    assert.ok((await post({ action: "leave" })).ok());
    const player = after.players.find((p) => p.name === "Otro Jugador").id;
    const { code } = await (
      await page.request.post("http://localhost:3134/api", {
        data: { action: "invite", player },
      })
    ).json();
    await navigate("Jugadores");
    await page.getByRole("link", { name: /Otro Jugador/ }).click();
    await click("Administrar perfil");
    await click("Generar enlace de invitación");
    const wa = new URL(
      await page
        .getByRole("link", { name: "Compartir por WhatsApp" })
        .getAttribute("href"),
    );
    assert.equal(wa.hostname, "wa.me");
    const invite = wa.searchParams.get("text").split("\n").at(-1);
    assert.equal(invite, await page.getByLabel("Enlace privado").inputValue());
    assert.equal((await post({ action: "inspectInvite", code })).ok(), true);
    assert.equal(
      (await (await post({ action: "inspectInvite", code })).json()).claimId,
      null,
    );
    const recipient = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    await recipient.goto(invite);
    await recipient
      .getByRole("heading", { name: "Reclamar este perfil" })
      .waitFor({ timeout: 5000 });
    assert.equal(
      await recipient.locator("dialog strong").innerText(),
      "Otro Jugador",
    );
    assert.equal(new URL(recipient.url()).hash, "");
    const inviteCode = new URL(invite).hash.split("=")[1];
    assert.equal(
      (
        await post({
          action: "register",
          username: "otro",
          password: "another-demo",
          code: inviteCode,
          claimId: "wrong",
        })
      ).status(),
      400,
    );
    await recipient.fill("[name=username]", "otro");
    await recipient.fill("[name=password]", "another-demo");
    await recipient.getByRole("button", { name: "Activar mi perfil" }).click();
    await recipient.getByText("Perfil activado").waitFor({ timeout: 5000 });
    const claimed = await (
      await recipient.request.get("http://localhost:3134/api")
    ).json();
    assert.equal(claimed.user, player);
    assert.deepEqual(
      claimed.players.find((x) => x.id === player),
      { ...after.players.find((x) => x.id === player), account: true },
    );
    await recipient.goto(invite);
    await recipient
      .getByText("Invitación no disponible")
      .waitFor({ timeout: 5000 });
    assert.equal(
      (
        await post({
          action: "register",
          username: "otro2",
          password: "another-demo",
          code: inviteCode,
        })
      ).status(),
      400,
    );
    await click("Cerrar");
    await navigate("Turnos");
    console.log(
      "WhatsApp invitation, replacement, profile identity, stats and single use verified",
    );
    await click("Nuevo turno");
    await click("Mañana");
    await fill("club", "Rotation Club");
    await fill("time", "21:00");
    await click("3 parejas 6 jugadores");
    await click("Publicar turno");
    await visible("6 lugares libres");
    const rotation = (await read()).events.find(
      (e) => e.club === "Rotation Club",
    ).id;
    const adminPost = (data) =>
      page.request.post("http://localhost:3134/api", {
        data: { event: rotation, ...data },
      });
    for (const p of [
      ...after.players.slice(0, 5),
      after.players.find((p) => p.id === player),
    ])
      assert.ok((await adminPost({ action: "join", player: p.id })).ok());
    assert.equal(
      (
        await adminPost({ action: "join", player: after.players[6].id })
      ).status(),
      400,
    );
    await page.reload();
    await click("Sortear parejas");
    await visible("En espera");
    const drawn = (await read()).events.find((e) => e.id === rotation);
    const totals = (wins) =>
      adminPost({ action: "totals", wins, revision: 0, pairs: drawn.pairs });
    for (const invalid of [
      [0, 0, 0],
      [1, 0],
      [1, -1, 2],
      [1, 0.5, 3],
    ])
      assert.equal((await totals(invalid)).status(), 400);
    await click("Cambiar dinámica");
    await page.selectOption('select[name="format"]', "mix");
    await click("Guardar dinámica");
    await visible("Ronda 9");
    await click("Cambiar dinámica");
    await page.selectOption('select[name="format"]', "rounds");
    await click("Guardar dinámica");
    await visible("Rondas fijas");
    await visible("Ronda 3");
    assert.equal(await page.locator(".round").count(), 3);
    await click("Cambiar dinámica");
    await page.selectOption('select[name="format"]', "stay");
    await click("Guardar dinámica");
    await visible("En espera");
    // Advance the isolated test fixtures past their end without waiting in real time.
    const db = new DatabaseSync(file);
    const state = JSON.parse(db.prepare("SELECT state FROM club").get().state);
    for (const e of state.events) e.date = "2020-01-01";
    db.prepare("UPDATE club SET state=?").run(JSON.stringify(state));
    db.close();
    await page.reload();
    await visible("Turno finalizado");
    assert.equal(await page.getByText("Volver a sortear").count(), 0);
    assert.equal((await adminPost({ action: "draw" })).status(), 400);
    assert.equal((await adminPost({ action: "unlock" })).status(), 400);
    assert.equal(
      (await adminPost({ action: "join", event, player })).status(),
      400,
    );
    await guest.goto("http://localhost:3134");
    await guest.getByText("No hay turnos programados").waitFor();
    await guest.goto(url);
    await guest.getByText("Turno finalizado").waitFor();
    assert.equal(await guest.getByText("Me anoto").count(), 0);
    console.log(
      "Public redraw log, duration editing, expired signups and history verified",
    );
    await click("Cargar resultados");
    const winnerIndex = drawn.pairs.findIndex((pair) => pair.includes(player));
    await page.locator("#wins" + winnerIndex).fill("5");
    await page.locator("#wins" + ((winnerIndex + 1) % 3)).fill("2");
    await visible("Vista previa del cierre");
    assert.equal((await read()).summaries[rotation], undefined);
    await click("Guardar resultados");
    await visible("Resumen del turno");
    await page.locator("#reportTitle:focus").waitFor();
    assert.deepEqual(await page.locator(".winCount strong").allTextContents(), [
      "5",
      "2",
      "0",
    ]);
    assert.deepEqual(await page.locator(".reportCounts b").allTextContents(), [
      "7",
      "4",
    ]);
    assert.equal(page.url(), origin + "/turno/" + rotation);
    assert.equal(await page.locator(".prizeGroup").count(), 2);
    assert.ok(
      await page
        .locator(".turnSummary")
        .evaluate(
          (el) =>
            el.getBoundingClientRect().top >= 0 &&
            el.getBoundingClientRect().top < innerHeight,
        ),
    );
    const sharedReport = new URL(
      await page
        .getByRole("link", { name: "Compartir resumen por WhatsApp" })
        .getAttribute("href"),
    ).searchParams.get("text");
    assert.ok(
      sharedReport.includes("Imparable · Bronce") &&
        sharedReport.includes("5 victorias") &&
        sharedReport.endsWith(page.url()),
    );
    await navigate("Historial");
    await page
      .locator(".eventRow")
      .filter({ hasText: "Rotation Club" })
      .click();
    await page.locator("#reportTitle:focus").waitFor();
    assert.equal(await page.locator(".prizeGroup").count(), 2);
    if (process.env.REPORT_CAPTURE) {
      await page.setViewportSize({ width: 390, height: 1550 });
      await page
        .locator(".turnSummary")
        .screenshot({ path: process.env.REPORT_CAPTURE });
      await page.setViewportSize({ width: 390, height: 844 });
    }
    assert.equal((await totals([1, 2, 3])).status(), 400);
    const first = (await read()).players.find((p) => p.id === player);
    assert.equal(first.badges.fire, 1);
    assert.equal(first.badges.king, 1);
    await recipient.setViewportSize({ width: 375, height: 800 });
    await recipient.goto("http://localhost:3134/?turno=" + rotation);
    await recipient.getByText("Resumen del turno").waitFor({ timeout: 5000 });
    assert.ok(
      await recipient.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await recipient.locator("button.account").click();
    await recipient
      .locator("button.medal")
      .filter({ hasText: "Imparable" })
      .click({ timeout: 5000 });
    await recipient.getByRole("button", { name: "Guardar insignias" }).click();
    await recipient
      .locator(".featureBar button:disabled")
      .waitFor({ timeout: 5000 });
    const publicUrl = "http://localhost:3134/jugador/" + player;
    assert.equal(recipient.url(), publicUrl);
    const observer = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    observer.setDefaultTimeout(7000);
    await observer.goto(publicUrl);
    await observer.getByText("Vitrina de insignias").waitFor();
    assert.equal(await observer.locator(".tierGuide > div").count(), 5);
    assert.equal(
      await observer.locator("button.medal,.profileActions button").count(),
      0,
    );
    assert.ok(
      await observer.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    assert.equal(
      new URL(
        await observer
          .getByRole("link", { name: "WhatsApp" })
          .getAttribute("href"),
      ).searchParams
        .get("text")
        .split("\n")
        .at(-1),
      publicUrl,
    );
    assert.ok((await observer.title()).includes(first.name));
    assert.ok(
      (
        await observer.request.get("http://localhost:3134/og?jugador=" + player)
      ).ok(),
    );
    if (process.env.PROFILE_CAPTURE) {
      await observer.setViewportSize({ width: 1280, height: 1100 });
      await observer.evaluate(() => document.fonts.ready);
      await observer
        .locator(".playerView")
        .screenshot({ path: process.env.PROFILE_CAPTURE });
    }
    await observer.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copiedProfile = text;
          },
        },
      });
    });
    await observer.getByRole("button", { name: "Copiar enlace" }).click();
    assert.equal(
      await observer.evaluate(() => window.copiedProfile),
      publicUrl,
    );
    await observer.goto("http://localhost:3134/jugador/unknown");
    await observer.getByText("Perfil no disponible").waitFor();
    await observer.close();
    assert.deepEqual(
      (await read()).players.find((p) => p.id === player).featured,
      first.featured.filter((k) => k !== "fire"),
    );
    assert.equal(
      (
        await recipient.request.post("http://localhost:3134/api", {
          data: { action: "featureBadges", keys: ["legend"] },
        })
      ).status(),
      400,
    );
    console.log(
      "Mobile recap, featured badges and locked award validation verified",
    );
    await click("Corregir resultados");
    await page.locator("#wins" + winnerIndex).fill("1");
    await click("Guardar resultados");
    await page.locator("dialog").waitFor({ state: "detached" });
    await page.locator("#reportTitle:focus").waitFor();
    assert.deepEqual(await page.locator(".reportCounts b").allTextContents(), [
      "3",
      "2",
    ]);
    assert.equal(
      await page
        .locator(".prizeGroup")
        .filter({ hasText: "Imparable" })
        .count(),
      0,
    );
    const final = await read();
    assert.equal(
      final.players.find((p) => p.id === first.id).badges.fire,
      undefined,
    );
    assert.equal(
      final.players.reduce((sum, p) => sum + p.won, 0),
      10,
    );
    assert.equal(
      final.players.reduce((sum, p) => sum + p.lost, 0),
      4,
    );
    await navigate("Ranking");
    await page
      .locator(".ranking a")
      .filter({ hasText: first.name })
      .first()
      .click();
    await visible("Vitrina de insignias");
    assert.equal(page.url(), publicUrl);
    console.log(
      "Guest signup, account, admin signup, draw and corrected results verified",
    );
    const teamEvent = (
      await (
        await adminPost({
          action: "create",
          date: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
          time: "19:00",
          club: "Pair Club",
          courts: 1,
        })
      ).json()
    ).created;
    assert.ok(teamEvent);
    const teamState = async () =>
      (await read()).events.find((e) => e.id === teamEvent);
    const teamPost = (client, action, fields = {}) =>
      client.request.post(origin + "/api", {
        data: { event: teamEvent, action, ...fields },
      });
    const members = [];
    for (const username of ["teamone", "teamtwo", "teamthree", "teamfour"]) {
      const client = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      client.setDefaultTimeout(7000);
      const response = await teamPost(client, "register", {
        username,
        name: username,
        side: "Ambos",
        password: "test-team-123",
      });
      assert.ok(response.ok(), await response.text());
      members.push({ client, id: (await response.json()).user });
    }
    const [a, b, c, d] = members;
    const teamUrl = origin + "/?turno=" + teamEvent;
    await a.client.goto(teamUrl);
    await a.client
      .getByRole("button", { name: "Me anoto", exact: true })
      .click();
    await a.client.locator('select[name="partner"]').selectOption(b.id);
    await a.client.getByText("Confirmar inscripción").click();
    await a.client.getByText("En revisión por el administrador").waitFor();
    const pendingTeam = await teamState();
    assert.deepEqual(pendingTeam.ids, [a.id, b.id]);
    const requestId = pendingTeam.requests[0].id;
    assert.equal(
      (await teamPost(a.client, "approve", { request: requestId })).status(),
      400,
    );
    assert.equal(
      (await teamPost(c.client, "join", { partner: b.id })).status(),
      400,
    );
    await page.goto(teamUrl);
    await click("Rechazar");
    await visible("3 lugares libres");
    assert.deepEqual((await teamState()).ids, [a.id]);
    assert.ok((await teamPost(a.client, "leave")).ok());
    for (const member of [c, d])
      assert.ok((await teamPost(member.client, "join")).ok());
    const race = await Promise.all([
      teamPost(a.client, "join", { partner: b.id }),
      teamPost(b.client, "join", { partner: a.id }),
    ]);
    assert.deepEqual(race.map((r) => r.status()).sort(), [200, 400]);
    assert.equal((await teamState()).ids.length, 4);
    assert.equal((await teamPost(page, "draw")).status(), 400);
    await page.reload();
    await click("Aprobar");
    await visible("Parejas confirmadas");
    await click("Sortear restantes");
    await visible("Sorteo parcial n.º 1");
    assert.ok(
      (await teamState()).pairs.some(
        (pair) => pair.includes(a.id) && pair.includes(b.id),
      ),
    );
    await click("Deshacer sorteo");
    await page.locator("dialog .primary").click();
    await click("Armar pareja");
    await page.locator('dialog select[name="player"]').selectOption(c.id);
    await page.locator('dialog select[name="partner"]').selectOption(d.id);
    await click("Guardar pareja");
    await click("Confirmar parejas");
    await page
      .getByText(/Armado manual n.º 2/)
      .first()
      .waitFor();
    assert.deepEqual((await teamState()).pairs, [
      (await teamState()).fixedPairs[0],
      [c.id, d.id],
    ]);
    console.log(
      "Partner reservation race, admin review, partial draw and manual teams verified",
    );
  } finally {
    await browser.close();
  }
} finally {
  if (server.exitCode === null) {
    const ended = once(server, "exit");
    server.kill();
    await ended;
  }
  rmSync(file, { force: true });
  rmSync(file + ".auth", { force: true });
}
