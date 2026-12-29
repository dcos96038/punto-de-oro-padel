"use client";
import { useEffect, useState, useRef } from "react";
import {
  CalendarDays,
  Users,
  History,
  UserRound,
  Share2,
  MapPin,
  Shuffle,
  Plus,
  Check,
  X,
  ChevronRight,
  CalendarPlus,
  Copy,
  Trophy,
  LogOut,
  LockKeyhole,
  ArrowRight,
  LayoutGrid,
} from "lucide-react";
import {
  courtState,
  capacity,
  localDay,
  dateLabel,
  schedule,
  formats,
  formatOf,
  ranking,
  closed,
  timeRange,
  drawHistory,
  defaultDuration,
  endTime,
} from "./turns";
import {
  awards,
  division,
  usesRecordedGames,
  awardLevel,
  playerPath,
  signed,
} from "./league";
import { PlayerView } from "./PlayerView";
import { AwardCup } from "./AwardCup";
import { Results, TurnSummary, reportFor } from "./LeagueView";
import { FormatPicker, StartingCourts } from "./Formats";
import { Access } from "./Access";
import Court from "./Court";
function Ranking({ players }) {
  const rows = ranking(players);
  if (!rows.length)
    return (
      <section className="empty">
        <Trophy />
        <h2>Todavía no hay resultados</h2>
        <p>El ranking aparecerá al guardar el primer turno.</p>
      </section>
    );
  return (
    <section className="ranking">
      <p>
        Cada jugador empieza con 800 Elo. El ranking suma 2 puntos por semana
        jugada en las últimas cinco semanas. La categoría depende solo del Elo.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Jugador</th>
            <th scope="col">Puntos</th>
            <th scope="col">PG</th>
            <th scope="col">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ player, place, percent }) => (
            <tr key={player.id}>
              <td>
                <span className={"place pos" + place}>{place}</span>
              </td>
              <th scope="row">
                <a href={playerPath(player.id)}>
                  <Avatar p={player} i={players.indexOf(player)} />
                  <span>
                    {player.name}{" "}
                    {player.featured.map((k) => (
                      <span key={k} title={awards[k][1]}>
                        <AwardCup
                          level={awardLevel(k, player.badges[k])}
                          award={k}
                        />
                      </span>
                    ))}
                    <small>{division(player.elo).label}</small>
                  </span>
                </a>
              </th>
              <td>
                <b>{player.points}</b>
                <small>{signed(player.delta)} Elo</small>
              </td>
              <td>{player.won}</td>
              <td>{percent === null ? "—" : percent + "%"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        PG · Partidos ganados. El cambio de Elo corresponde al último turno. El
        porcentaje se omite si faltan datos de derrotas.
      </small>
    </section>
  );
}
function Duration({ value = defaultDuration }) {
  const [minutes, setMinutes] = useState(value);
  return (
    <div>
      <label>
        Duración en minutos
        <input
          name="duration"
          required
          type="number"
          min="15"
          max="720"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
      </label>
      <div className="choices durations">
        {[60, 90, 120].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={Number(minutes) === n}
            onClick={() => setMinutes(n)}
          >
            {n} min
          </button>
        ))}
      </div>
    </div>
  );
}
function stamp(at) {
  return at
    ? new Date(at).toLocaleString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      })
    : "Hora no registrada";
}
function drawTitle(entry) {
  return entry.fixedCount === entry.pairs.length
    ? "Armado manual"
    : entry.fixedCount
      ? "Sorteo parcial"
      : "Sorteo";
}
function DrawLog({ event, names }) {
  const records = drawHistory(event);
  if (!records.length) return null;
  return (
    <div className="drawLog">
      <strong>
        {event.pairs
          ? (records.length > 1 && !records.at(-1).fixedCount
              ? "Nuevo sorteo · "
              : "") +
            drawTitle(records.at(-1)) +
            " n.º " +
            records.length
          : drawTitle(records.at(-1)) + " anulado"}
      </strong>
      <small>{stamp(records.at(-1).at)}</small>
      <details>
        <summary>Historial de sorteos ({records.length})</summary>
        {records
          .map((entry, i) => (
            <div className="record" key={i}>
              <b>
                {drawTitle(entry)} n.º {i + 1} ·{" "}
                {entry.undoneAt
                  ? "Anulado"
                  : i === records.length - 1
                    ? "Último"
                    : "Reemplazado"}
              </b>
              <small>{stamp(entry.at)}</small>
              {entry.pairs.map((pair, j) => (
                <div key={j}>
                  {j + 1}. {entry.names?.[j]?.join(" + ") ?? names(pair)}
                </div>
              ))}
              {entry.undoneAt && (
                <small>Anulado el {stamp(entry.undoneAt)}</small>
              )}
            </div>
          ))
          .reverse()}
      </details>
    </div>
  );
}
function TurnOptions() {
  const [date, setDate] = useState("");
  const [courts, setCourts] = useState(1);
  const [extraPair, setExtra] = useState(false);
  return (
    <>
      <div className="choices">
        {["Hoy", "Mañana"].map((text, i) => (
          <button
            key={text}
            type="button"
            aria-pressed={date === localDay(i)}
            onClick={() => setDate(localDay(i))}
          >
            {text}
          </button>
        ))}
      </div>
      <label>
        Fecha
        <input
          required
          type="date"
          name="date"
          min={localDay()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <label>
        Hora de Argentina
        <input required type="time" name="time" />
      </label>
      <Duration />
      <label>
        Canchas
        <select
          name="courts"
          value={courts}
          onChange={(e) => setCourts(Number(e.target.value))}
        >
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "cancha" : "canchas"} · {2 * n} o {2 * n + 1}{" "}
              parejas
            </option>
          ))}
        </select>
      </label>
      <div>
        <div className="choices">
          {[false, true].map((extra) => {
            const size = capacity({ courts, extraPair: extra });
            return (
              <button
                key={String(extra)}
                type="button"
                aria-pressed={extraPair === extra}
                onClick={() => setExtra(extra)}
              >
                {size / 2} parejas<small>{size} jugadores</small>
              </button>
            );
          })}
        </div>
        <input type="hidden" name="extraPair" value={String(extraPair)} />
      </div>
      <FormatPicker extraPair={extraPair} />
    </>
  );
}
function Avatar({ p, i }) {
  return (
    <span className={"avatar c" + (i % 6)}>
      {p.name
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Fields({ p }) {
  return (
    <>
      <label>
        Nombre y apellido
        <input
          name="name"
          placeholder="Ej. Juan Pérez"
          required
          maxLength={32}
          defaultValue={p?.name}
        />
      </label>
      <label>
        Lado preferido
        <select name="side" defaultValue={p?.side || "Ambos"}>
          {["Ambos", "Drive", "Revés"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </>
  );
}
function Modal({ close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <button className="close" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function Header({ tab = 0, navigate, children, loading = false }) {
  return (
    <header inert={loading}>
      <div className="wrap nav">
        <button className="brand" onClick={() => navigate(0)}>
          <svg width="37" height="37" viewBox="0 0 40 40">
            <rect width="40" height="40" rx="12" fill="#131d37" />
            <g transform="rotate(41 20 20)" fill="#e5f740">
              <circle cx="20" cy="20" r="13" />
              <path
                d="M10 10Q23 20 10 30M30 10Q17 20 30 30"
                fill="none"
                stroke="#131d37"
                strokeWidth="2.5"
              />
            </g>
          </svg>
          Punto de Oro
        </button>
        <nav>
          {[CalendarDays, Users, History, Trophy].map((Icon, i) => (
            <button
              key={i}
              aria-current={tab === i ? "page" : undefined}
              onClick={() => navigate(i)}
            >
              <Icon />
              {["Turnos", "Jugadores", "Historial", "Ranking"][i]}
            </button>
          ))}
        </nav>
        {children ?? <span className="placeholder accountPlaceholder" />}
      </div>
    </header>
  );
}

function InitialScreen({ error, profileId }) {
  return (
    <>
      <Header loading />
      <main className="wrap">
        {error ? (
          <section className="empty">
            <h2 role="alert">{error}</h2>
            <button className="primary" onClick={() => location.reload()}>
              Reintentar
            </button>
          </section>
        ) : (
          <>
            <div className="heading">
              <h1 role="status">
                {profileId ? "Cargando perfil…" : "Cargando turnos…"}
              </h1>
            </div>
            <div aria-hidden="true" className="loadingTurn">
              <article className="hero">
                <Court />
                <div className="details">
                  <span className="placeholder" />
                  <span className="placeholder timePlaceholder" />
                  <span className="placeholder" />
                  <span className="placeholder" />
                  <span className="placeholder actionPlaceholder" />
                </div>
              </article>
              <div className="columns">
                {[0, 1].map((i) => (
                  <section key={i}>
                    <span className="placeholder" />
                    <span className="placeholder" />
                    <span className="placeholder" />
                  </section>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}

export default function Home({ profileId }) {
  const [data, set] = useState(null),
    [tab, T] = useState(profileId ? -1 : 0),
    [selected, S] = useState(""),
    [modal, M] = useState(""),
    [target, P] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [code, C] = useState(""),
    [copied, K] = useState(false),
    [mode, F] = useState("");
  const [now, setNow] = useState(Date.now);
  const revealReport = useRef(false);
  useEffect(() => {
    if (!revealReport.current || modal) return;
    revealReport.current = false;
    document.getElementById("reportTitle")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [modal, data, selected, tab]);
  function updateData(next) {
    setNow(next.serverNow ?? Date.now());
    set(next);
  }
  useEffect(() => {
    if (!data) return;
    const nextEnd = Math.min(
      ...data.events.filter((e) => !closed(e, now)).map(endTime),
    );
    if (!Number.isFinite(nextEnd)) return;
    const delay = Math.min(nextEnd - now, 2147483647);
    const timer = setTimeout(() => setNow(now + delay), delay);
    return () => clearTimeout(timer);
  }, [data, now]);
  const pending = useRef(0),
    saving = useRef(false);
  function open(value = "", p) {
    pending.current++;
    if (
      [
        "finish",
        "format",
        "duration",
        "join",
        "pair",
        "share",
        "cancel",
        "unlock",
        "redraw",
        "leave",
      ].includes(value) &&
      event
    )
      S(event.id);
    if (!["claim", "code", "google"].includes(value)) C("");
    M(value);
    P(p?.id);
    E("");
    F("");
    K(false);
  }
  useEffect(() => {
    const read = async (invite) => {
      const version = ++pending.current;
      try {
        const r = await fetch(
          "/api",
          invite
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "inspectInvite", code: invite }),
              }
            : undefined,
        );
        const d = await r.json();
        if (!r.ok) throw Error();
        if (version !== pending.current) return;
        updateData(d);
        if (new URLSearchParams(location.search).get("acceso") === "error") {
          history.replaceState(history.state, "", location.pathname);
          sessionStorage.removeItem("padelInvite");
          open("login");
          E("No se pudo iniciar sesión con Google. Intenta nuevamente.");
        } else if (d.googleProfile) {
          const stored = sessionStorage.getItem("padelInvite");
          C(invite || stored || "");
          open("google");
          history.replaceState(
            history.state,
            "",
            location.pathname + location.search,
          );
        } else if (d.authenticated && sessionStorage.getItem("padelInvite")) {
          sessionStorage.removeItem("padelInvite");
          E(
            "Esta cuenta ya tiene un perfil. La invitación sigue disponible para otra cuenta.",
          );
        } else if (invite) {
          history.replaceState(
            history.state,
            "",
            location.pathname + location.search,
          );
          const player = d.players.find((x) => x.id === d.claimId);
          C(invite);
          open(player ? "claim" : "invalid", player);
        }
      } catch {
        E("No se pudo conectar. Intenta actualizar la página.");
      }
    };
    const query = new URLSearchParams(location.search);
    S(query.get("turno") || "");
    const view = ["turnos", "jugadores", "historial", "ranking"].indexOf(
      query.get("vista"),
    );
    if (!profileId && view > 0) T(view);
    const checkLink = () =>
      read(new URLSearchParams(location.hash.slice(1)).get("reclamar"));
    checkLink();
    window.addEventListener("hashchange", checkLink);
    const timer = setInterval(() => {
      if (
        !document.hidden &&
        !document.querySelector("dialog") &&
        !saving.current
      )
        checkLink();
    }, 15000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", checkLink);
    };
  }, []);
  if (!data) return <InitialScreen error={error} profileId={profileId} />;
  const { events, players, user } = data,
    admin = user === "admin",
    find = (id) => players.find((p) => p.id === id),
    me = find(user),
    p = find(target);
  const viewed = find(profileId);
  const active = events.filter((e) => !closed(e, now)),
    past = events.filter((e) => closed(e, now)).reverse();
  const event = selected ? events.find((e) => e.id === selected) : active[0];
  const ended = event && closed(event, now);
  const stay = event && formatOf(event) === "stay";
  const mix = event && formatOf(event) === "mix";
  const canChange = admin && !ended && !event?.games?.length;
  function record(action, fields = {}) {
    return send(action, {
      ...fields,
      pairs: event.pairs,
      revision: event.revision ?? 0,
    });
  }
  const count = event?.ids.length,
    total = event ? capacity(event) : 0,
    joined = event?.ids.includes(user),
    full = count === total;
  const fixed = event?.fixedPairs ?? [];
  const requests = event?.requests ?? [];
  const assigned = new Set([...fixed.flat(), ...(event?.pendingIds ?? [])]);
  const available =
    event?.ids.filter((id) => !assigned.has(id)).map(find) ?? [];
  const partners =
    me?.account && event
      ? players.filter(
          (x) =>
            x.account &&
            x !== me &&
            !assigned.has(x.id) &&
            (event.ids.includes(x.id) || total - count >= 2),
        )
      : [];
  const manual = total > 0 && fixed.length * 2 === total;
  const joinTurn = () => (me && !partners.length ? send("join") : open("join"));
  function select(id = "", source = data) {
    revealReport.current = Boolean(id && source.summaries[id]);
    S(id);
    history.replaceState(null, "", id ? "/?turno=" + id : "/");
    T(0);
  }
  async function send(action, fields = {}) {
    if (busy) return;
    saving.current = true;
    B(true);
    E("");
    pending.current++;
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, event: event?.id, ...fields }),
      });
      const next = await res.json();
      if (!res.ok) {
        E(next.error);
        return;
      }
      pending.current++;
      updateData(next);
      open();
      if (profileId && action === "logout") location.assign("/");
      if (action === "connectGoogle" || action === "logout")
        sessionStorage.removeItem("padelInvite");
      if ((action === "register" && fields.code) || action === "connectGoogle")
        open(
          "claimed",
          next.players.find((x) => x.id === next.user),
        );
      if (next.created) select(next.created);
      if (["finish", "totals"].includes(action)) {
        select(event.id, next);
      }
      if (next.code) {
        C(next.code);
        open("code", find(fields.player));
      }
      if (["cancel", "clear"].includes(action)) select();
    } catch {
      E("No se pudo guardar. Revisa tu conexión.");
    } finally {
      saving.current = false;
      B(false);
    }
  }
  const form = (action) => (e) => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (modal === "claim") {
      fields.claimId = target;
      if (code) fields.code = code;
    }
    if (action === "connectGoogle" && code) fields.code = code;
    if (action === "create") fields.extraPair = fields.extraPair === "true";
    if (action === "edit") fields.player = target;
    send(action, fields);
  };
  const names = (pair) => pair.map((id) => find(id).name).join(" + ");
  const inviteUrl = location.origin + "/#reclamar=" + code;
  const link = event ? location.origin + "/?turno=" + event.id : "";
  const report =
    event && data.summaries[event.id]
      ? reportFor(event, data.summaries[event.id], find, link)
      : null;
  const message = report
    ? report.message
    : event
      ? "🎾 " +
        dateLabel(event.date) +
        " · " +
        timeRange(event) +
        " · " +
        event.club +
        " · " +
        event.courts +
        (event.courts === 1 ? " cancha" : " canchas") +
        " · " +
        total / 2 +
        " parejas · " +
        total +
        " jugadores · " +
        formats[formatOf(event)] +
        (ended
          ? event.cancelled
            ? " · Cancelado"
            : " · Finalizado"
          : event.pairs
            ? " · " +
              drawTitle(drawHistory(event).at(-1)) +
              " n.º " +
              drawHistory(event).length
            : "") +
        "\n" +
        link
      : "";
  const submit = (label) => (
    <button className="primary" disabled={busy}>
      {label}
    </button>
  );
  const list = (items) =>
    items.map((e) => (
      <button className="eventRow" key={e.id} onClick={() => select(e.id)}>
        <CalendarDays />
        <span>
          {dateLabel(e.date)} · {timeRange(e)}
          <small>
            {e.club} · {formats[formatOf(e)]} · {e.ids.length}/{capacity(e)}{" "}
            jugadores{" "}
            {e.cancelled
              ? "· Cancelado"
              : e.winners || e.wins
                ? "· Con resultados"
                : closed(e, now)
                  ? e.pairs
                    ? "· Resultados pendientes"
                    : "· Sin sorteo"
                  : ""}
          </small>
        </span>
        <ChevronRight />
      </button>
    ));
  return (
    <>
      <Header
        tab={profileId ? -1 : tab}
        navigate={(i) => {
          if (profileId) {
            location.assign(
              i
                ? "/?vista=" +
                    ["turnos", "jugadores", "historial", "ranking"][i]
                : "/",
            );
            return;
          }
          if (location.search.includes("vista="))
            history.replaceState(history.state, "", "/");
          if (i) T(i);
          else select();
          window.scrollTo(0, 0);
        }}
      >
        <button
          className="outline account"
          onClick={() =>
            me && !data.googleProfile && !admin && me !== viewed
              ? location.assign(playerPath(me.id))
              : open(
                  data.googleProfile
                    ? "google"
                    : admin
                      ? "admin"
                      : me
                        ? "profile"
                        : "login",
                  me,
                )
          }
        >
          <UserRound />
          {admin
            ? "Administrador"
            : me
              ? me.name.split(" ")[0]
              : "Iniciar sesión"}
        </button>
      </Header>
      <main className="wrap">
        {profileId &&
          (viewed ? (
            <PlayerView
              key={viewed.id}
              p={viewed}
              find={find}
              place={ranking(players).find((x) => x.player === viewed)?.place}
              save={
                me === viewed ? (keys) => send("featureBadges", { keys }) : null
              }
              busy={busy}
            >
              {!modal && error && <p role="alert">{error}</p>}
              {(admin || me === viewed || !viewed.account) && (
                <div className="profileActions">
                  {(admin || me === viewed) && (
                    <button
                      className="outline"
                      onClick={() => open("profile", viewed)}
                    >
                      {admin ? "Administrar perfil" : "Mi cuenta"}
                    </button>
                  )}
                  {!admin && me !== viewed && !viewed.account && (
                    <button
                      className="outline"
                      onClick={() => open("claim", viewed)}
                    >
                      Reclamar este perfil
                    </button>
                  )}
                </div>
              )}
            </PlayerView>
          ) : (
            <section className="empty">
              <h1>Perfil no disponible</h1>
              <a className="outline" href="/?vista=jugadores">
                Ver jugadores
              </a>
            </section>
          ))}
        {!profileId && (
          <div className="heading">
            <h1>
              {tab === 3
                ? "Ranking"
                : tab === 1
                  ? "Jugadores"
                  : tab === 2
                    ? "Historial"
                    : event?.cancelled
                      ? "Turno cancelado"
                      : ended
                        ? "Turno finalizado"
                        : event && event !== active[0]
                          ? "Detalle del turno"
                          : "Próximo turno"}
            </h1>
            {tab === 0 && (
              <div className="actions">
                {admin && (
                  <button className="primary" onClick={() => open("create")}>
                    <CalendarPlus />
                    Nuevo turno
                  </button>
                )}
                {event && (
                  <button className="outline" onClick={() => open("share")}>
                    <Share2 />
                    Compartir
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {!profileId && !modal && error && <p role="alert">{error}</p>}
        {tab === 3 && <Ranking players={players} />}
        {tab === 2 && (
          <section>
            {past.length ? list(past) : "Todavía no hay partidos finalizados."}
          </section>
        )}
        {tab === 1 && (
          <section>
            {players.length ? (
              <div className="grid">
                {players.map((x, i) => (
                  <a key={x.id} className="row" href={playerPath(x.id)}>
                    <Avatar p={x} i={i} />
                    <span>
                      {x.name}
                      <small>
                        {x.side} · {x.won} ganados
                        {!x.unknown && " · " + x.lost + " perdidos"}
                      </small>
                    </span>
                    <ChevronRight />
                  </a>
                ))}
              </div>
            ) : (
              "Todavía no hay jugadores."
            )}
          </section>
        )}
        {tab === 0 &&
          (!event ? (
            <section className="empty">
              <CalendarDays />
              <h2>
                {selected
                  ? "Este turno ya no está disponible"
                  : "No hay turnos programados"}
              </h2>
              {selected && (
                <button className="primary" onClick={() => select()}>
                  Ver turnos
                </button>
              )}
              {!admin && (
                <button className="outline" onClick={() => open("login")}>
                  Acceso administrador
                </button>
              )}
            </section>
          ) : (
            <>
              {report ? (
                <TurnSummary report={report} event={event} find={find} />
              ) : (
                <article className="hero">
                  <Court />
                  <div className="details">
                    <span className="badge">
                      <i />
                      {event.cancelled
                        ? "Cancelado"
                        : ended
                          ? "Finalizado"
                          : event.pairs
                            ? "Parejas sorteadas"
                            : full
                              ? "Cupo completo"
                              : "Inscripción abierta"}
                    </span>
                    <h2>
                      <span>{dateLabel(event.date)}</span>
                      <span className="timeRange">{timeRange(event)}</span>
                    </h2>
                    <div className="info">
                      <span>
                        <MapPin />
                        {event.club}
                      </span>
                    </div>
                    <div className="capacity">
                      <LayoutGrid />
                      {event.courts} cancha{event.courts > 1 ? "s" : ""}
                      <b>·</b>
                      {total / 2} parejas<b>·</b>
                      {total} jugadores
                    </div>
                    <div className="capacity">
                      <Shuffle />
                      {formats[formatOf(event)]}
                    </div>
                    {canChange && (
                      <button
                        className="durationEdit changeMode"
                        onClick={() => open("format")}
                      >
                        Cambiar dinámica
                      </button>
                    )}
                    {admin && !ended && (
                      <button
                        className="durationEdit"
                        onClick={() => open("duration")}
                      >
                        Editar duración · {event.duration ?? defaultDuration}{" "}
                        min
                      </button>
                    )}
                    {!ended && !event.pairs && (
                      <div className="cta">
                        <button
                          className="lime"
                          disabled={full && !joined}
                          onClick={() => (joined ? open("leave") : joinTurn())}
                        >
                          {joined ? <Check /> : <Plus />}
                          {joined
                            ? "Ya estoy anotado"
                            : full
                              ? "Turno completo"
                              : admin
                                ? "Anotar jugador"
                                : "Me anoto"}
                        </button>
                        {!full && (
                          <strong>
                            {total - count}{" "}
                            {total - count === 1
                              ? "lugar libre"
                              : "lugares libres"}
                          </strong>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              )}
              <div className="columns">
                <section>
                  <div className="sectionTitle">
                    <Users />
                    <h2>Jugadores anotados</h2>
                    <span className="pill">
                      {count} / {total}
                    </span>
                  </div>
                  {ended && !count && <p>No se anotaron jugadores.</p>}
                  <div className="grid">
                    {Array.from({ length: ended ? count : total }, (_, i) => {
                      const x = find(event.ids[i]);
                      return x ? (
                        <div key={i} className="row">
                          <a href={playerPath(x.id)}>
                            <Avatar p={x} i={players.indexOf(x)} />
                            <span>
                              {x.name}
                              {x === me ? " (yo)" : ""}
                              <small>
                                {x.side}
                                {!event.pairs &&
                                  event.pendingIds?.includes(x.id) &&
                                  " · En revisión"}
                              </small>
                            </span>
                          </a>
                          {admin && !ended && !event.pairs && (
                            <button
                              aria-label={"Quitar a " + x.name}
                              onClick={() => send("leave", { player: x.id })}
                            >
                              <X />
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          key={i}
                          className="vacant"
                          disabled={joined}
                          onClick={joinTurn}
                        >
                          <Plus />
                          Lugar disponible
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className="draw">
                  <div className="sectionTitle">
                    <Shuffle />
                    <h2>Armado de parejas</h2>
                  </div>
                  {ended &&
                    !event.cancelled &&
                    event.pairs &&
                    !event.winners &&
                    !event.wins && <p>Resultados pendientes</p>}
                  <DrawLog event={event} names={names} />
                  {stay && usesRecordedGames(event) && (
                    <details className="round">
                      <summary>Partidos registrados</summary>
                      {courtState(event).games.map(
                        ({ teams, winner, court }, i) => (
                          <div className="record" key={i}>
                            <small>
                              Partido {i + 1} · Cancha {court + 1}
                            </small>
                            <b>
                              <Trophy />
                              {names(teams[winner])}
                            </b>
                            <div>{names(teams[1 - winner])}</div>
                          </div>
                        ),
                      )}
                    </details>
                  )}
                  {event.pairs && stay ? (
                    !data.summaries[event.id] && (
                      <StartingCourts event={event} names={names} />
                    )
                  ) : event.pairs ? (
                    schedule(event).map(({ playing, rest }, r) => (
                      <details
                        key={r}
                        open={r === 0}
                        className={rest || mix ? "round" : "single"}
                      >
                        <summary>Ronda {r + 1}</summary>
                        {playing.map((pair, i) => (
                          <div key={i} className="pair">
                            {i % 2 === 0 && <h3>Cancha {i / 2 + 1}</h3>}
                            {names(pair)}
                            {event.winners?.[
                              r * event.courts + Math.floor(i / 2)
                            ] ===
                              i % 2 && <Trophy />}
                          </div>
                        ))}
                        {rest && <small>Descansa: {names(rest)}</small>}
                      </details>
                    ))
                  ) : ended ? (
                    <p>Este turno se cerró sin sorteo.</p>
                  ) : (
                    <>
                      {requests.map((r) => (
                        <div className="teamBox" key={r.id}>
                          <small>
                            {admin
                              ? "Solicitud pendiente"
                              : "En revisión por el administrador"}
                          </small>
                          <strong>{names(r.pair)}</strong>
                          {admin && (
                            <>
                              <small>
                                {r.reserved
                                  ? "Al rechazar se libera el lugar de " +
                                    find(r.pair[1]).name +
                                    "."
                                  : "Ambos conservan su lugar si se rechaza."}
                              </small>
                              <div>
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    send("approve", { request: r.id })
                                  }
                                >
                                  Aprobar
                                </button>
                                <button
                                  className="danger"
                                  disabled={busy}
                                  onClick={() =>
                                    send("reject", { request: r.id })
                                  }
                                >
                                  Rechazar
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                      {fixed.length > 0 && <h3>Parejas confirmadas</h3>}
                      {fixed.map(([player, partner]) => (
                        <div key={player} className="teamBox">
                          <strong>{names([player, partner])}</strong>
                          {admin && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                send("unpair", { player, partner })
                              }
                            >
                              Separar pareja
                            </button>
                          )}
                        </div>
                      ))}
                      {admin && available.length >= 2 && (
                        <button className="text" onClick={() => open("pair")}>
                          <Plus />
                          Armar pareja
                        </button>
                      )}
                      {mix && (
                        <p>
                          En parejas cambiantes, estas parejas solo se mantienen
                          en el armado inicial.
                        </p>
                      )}
                      {!manual && (
                        <p>
                          El sorteo respeta las parejas confirmadas y prioriza
                          combinar drive y revés entre los demás jugadores.
                        </p>
                      )}
                      <div className="progressText">
                        Cupos ocupados{" "}
                        <b>
                          {count} de {total}
                        </b>
                      </div>
                      <div className="progress">
                        {Array.from({ length: total }, (_, i) => (
                          <i className={i < count ? "filled" : ""} key={i} />
                        ))}
                      </div>
                      {!full && (
                        <small>
                          Falta{total - count === 1 ? "" : "n"} {total - count}{" "}
                          jugador
                          {total - count === 1 ? "" : "es"} para sortear.
                        </small>
                      )}
                    </>
                  )}
                  {!ended && !event.pairs && (
                    <button
                      className="primary"
                      disabled={!full || busy || !!event.pendingIds?.length}
                      onClick={() => (admin ? send("draw") : open("login"))}
                    >
                      {manual ? <Check /> : <Shuffle />}
                      {manual
                        ? "Confirmar parejas"
                        : fixed.length
                          ? "Sortear restantes"
                          : "Sortear parejas"}
                    </button>
                  )}
                  {!admin && !ended && !event.pairs && (
                    <small className="hint">
                      <LockKeyhole />
                      Solo el administrador puede confirmar las parejas
                    </small>
                  )}
                  {admin && !event.cancelled && event.pairs && (
                    <>
                      <button
                        className="primary"
                        onClick={() => open("finish")}
                      >
                        <Trophy />
                        {event.winners || event.wins
                          ? "Corregir resultados"
                          : "Cargar resultados"}
                      </button>
                      {canChange && (
                        <>
                          {!manual && (
                            <button
                              className="text"
                              onClick={() => open("redraw")}
                            >
                              Volver a sortear
                            </button>
                          )}
                          <button
                            className="text"
                            onClick={() => open("unlock")}
                          >
                            {manual ? "Editar parejas" : "Deshacer sorteo"}
                          </button>
                        </>
                      )}
                    </>
                  )}
                  {canChange && (
                    <button
                      className="text danger"
                      onClick={() => open("cancel")}
                    >
                      Cancelar turno
                    </button>
                  )}
                </section>
              </div>
              {active.some((x) => x !== event) && (
                <section>
                  <h2>Otros turnos</h2>
                  {list(active.filter((x) => x !== event))}
                </section>
              )}
            </>
          ))}
      </main>
      {modal && (
        <Modal close={() => (data.googleProfile ? send("logout") : open())}>
          {modal === "share" && (
            <>
              <h2>Compartir turno</h2>
              <p>{message.split("\n")[0]}</p>
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    K(true);
                  } catch {
                    E("Selecciona y copia el enlace de arriba.");
                  }
                }}
              >
                <Copy />
                {copied ? "Enlace copiado" : "Copiar enlace"}
              </button>
              <a
                className="outline"
                href={"https://wa.me/?text=" + encodeURIComponent(message)}
                target="_blank"
                rel="noreferrer"
              >
                Compartir por WhatsApp
                <ArrowRight />
              </a>
            </>
          )}
          {modal === "pair" && (
            <form onSubmit={form("pair")}>
              <h2>Armar pareja</h2>
              <label>
                Primer jugador
                <select
                  required
                  name="player"
                  value={mode}
                  onChange={(e) => F(e.target.value)}
                >
                  <option value="">Seleccionar jugador</option>
                  {available.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {x.side}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Segundo jugador
                <select required key={mode} name="partner" disabled={!mode}>
                  <option value="">Seleccionar jugador</option>
                  {available
                    .filter((x) => x.id !== mode)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · {x.side}
                      </option>
                    ))}
                </select>
              </label>
              {submit("Guardar pareja")}
            </form>
          )}
          {modal === "join" && (
            <form onSubmit={form("join")}>
              <h2>{admin ? "Anotar jugador" : "Anotarme al turno"}</h2>
              {admin && (
                <label>
                  Jugador
                  <select name="player" onChange={(e) => F(e.target.value)}>
                    <option value="">Nuevo jugador</option>
                    {players
                      .filter((x) => !event.ids.includes(x.id))
                      .map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {!me && !mode && <Fields />}
              {me && partners.length > 0 && (
                <>
                  <label>
                    Compañero
                    <select name="partner" onChange={(e) => F(e.target.value)}>
                      <option value="">Inscripción individual</option>
                      {partners.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name} · {x.side}
                          {event.ids.includes(x.id) ? " (ya anotado)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {mode && (
                    <p>
                      {event.ids.includes(mode)
                        ? "Tu compañero ya tiene lugar."
                        : "Se reservarán los dos lugares."}{" "}
                      El administrador revisará la pareja. Si la rechaza,
                      conservas tu lugar.
                    </p>
                  )}
                </>
              )}
              {ended ? (
                <p>La inscripción ya se cerró.</p>
              ) : (
                submit("Confirmar inscripción")
              )}
              {!admin && !me && (
                <button
                  type="button"
                  className="text"
                  onClick={() => open("login")}
                >
                  Ya tengo cuenta
                </button>
              )}
            </form>
          )}
          {modal === "format" && (
            <form onSubmit={form("format")}>
              <h2>Cambiar dinámica</h2>
              <FormatPicker
                initial={formatOf(event)}
                extraPair={event.extraPair}
              />
              <small>Se conservan los jugadores y el sorteo inicial.</small>
              {submit("Guardar dinámica")}
            </form>
          )}
          {modal === "duration" && (
            <form onSubmit={form("duration")}>
              <h2>Editar duración</h2>
              <Duration value={event.duration} />
              {submit("Guardar duración")}
            </form>
          )}
          {["redraw", "unlock"].includes(modal) && (
            <>
              <h2>
                {modal === "redraw"
                  ? "¿Volver a sortear?"
                  : manual
                    ? "¿Editar las parejas?"
                    : "¿Deshacer el sorteo?"}
              </h2>
              <p>
                {fixed.length > 0 &&
                  (modal === "redraw"
                    ? "Se mantendrán las parejas confirmadas. "
                    : "Las parejas confirmadas se podrán separar o modificar. ")}
                El grupo podrá consultar las parejas anteriores y la hora de
                cada cambio en el historial de sorteos.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => send(modal === "redraw" ? "draw" : "unlock")}
              >
                {modal === "redraw"
                  ? "Confirmar nuevo sorteo"
                  : "Confirmar anulación"}
              </button>
            </>
          )}
          {["cancel", "leave", "clear"].includes(modal) && (
            <>
              <h2>
                {
                  {
                    cancel: "¿Cancelar el turno?",
                    leave: "¿Liberar tu lugar?",
                    clear: "¿Eliminar el turno y los jugadores de ejemplo?",
                  }[modal]
                }
              </h2>
              {modal === "leave" &&
                requests.some((r) => r.reserved && r.pair[0] === user) && (
                  <p>
                    También se liberará el lugar reservado para tu compañero.
                  </p>
                )}
              <button className="primary" onClick={() => send(modal)}>
                Confirmar
              </button>
            </>
          )}
          {modal === "create" && (
            <form onSubmit={form("create")}>
              <h2>Nuevo turno</h2>
              <label>
                Club
                <input required name="club" maxLength={64} />
              </label>
              <TurnOptions />
              {submit("Publicar turno")}
            </form>
          )}
          {modal === "finish" && (
            <Results
              event={event}
              events={events}
              players={players}
              find={find}
              names={names}
              busy={busy}
              save={record}
            />
          )}
          {modal === "google" && data.googleProfile && (
            <form onSubmit={form("connectGoogle")}>
              <h2>Completar perfil</h2>
              {code ? (
                <>
                  <p>
                    Usa tu cuenta de Google para reclamar el perfil de la
                    invitación.
                  </p>
                  <button
                    type="button"
                    className="text"
                    onClick={() => {
                      sessionStorage.removeItem("padelInvite");
                      C("");
                    }}
                  >
                    Continuar sin invitación
                  </button>
                </>
              ) : me ? (
                <p>Vincular Google a {me.name} y conservar tus partidos.</p>
              ) : (
                <>
                  <label>
                    Código de invitación (opcional)
                    <input
                      name="code"
                      onChange={(e) => F(e.target.value.trim())}
                    />
                  </label>
                  {!mode && (
                    <Fields p={{ name: data.googleProfile, side: "Ambos" }} />
                  )}
                </>
              )}
              {submit("Confirmar perfil")}
              <small>
                Si ya tienes cuenta, ingresa con tu contraseña y vincula Google
                desde tu perfil.
              </small>
              <button
                type="button"
                className="text"
                onClick={() => send("logout")}
              >
                Cerrar sesión
              </button>
            </form>
          )}
          {modal === "admin" && (
            <>
              <h2>Administración</h2>
              <button className="primary" onClick={() => open("create")}>
                Nuevo turno
              </button>
              {events.some((e) => e.demo) && (
                <button className="outline" onClick={() => open("clear")}>
                  Eliminar datos de ejemplo
                </button>
              )}
            </>
          )}
          {modal === "profile" && p && (
            <>
              <h2>{p.name}</h2>
              <p>
                {p.side} · {p.won} ganados
                {!p.unknown && " · " + p.lost + " perdidos"}
              </p>
              {(me === p || admin) && (
                <form onSubmit={form("edit")}>
                  <Fields p={p} />
                  {submit("Guardar perfil")}
                </form>
              )}
              {admin && !p.account && (
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => send("invite", { player: p.id })}
                >
                  Generar enlace de invitación
                </button>
              )}
              {me === p && !p.account && (
                <>
                  <p>
                    Tu perfil de invitado queda en este navegador por 30 días.
                    Crea una cuenta para conservar el acceso.
                  </p>
                  <button className="outline" onClick={() => open("register")}>
                    Crear cuenta
                  </button>
                </>
              )}
            </>
          )}
          {data.authenticated &&
            (modal === "admin" || (modal === "profile" && me === p)) && (
              <Access settings google={data.googleEnabled && !admin} fail={E} />
            )}
          {(modal === "admin" || (modal === "profile" && me === p)) && (
            <button className="text" onClick={() => send("logout")}>
              <LogOut />
              Cerrar sesión
            </button>
          )}
          {modal === "code" && p && (
            <>
              <h2>Invitar a {p.name}</h2>
              <p>
                Envía este enlace solo a {p.name}. Permite reclamar el perfil
                una vez, vence en 24 horas y reemplaza la invitación anterior.
              </p>
              <a
                className="primary"
                target="_blank"
                rel="noreferrer"
                href={
                  "https://wa.me/?text=" +
                  encodeURIComponent(
                    "🎾 " +
                      p.name +
                      ", usa este enlace privado para activar tu perfil en Punto de Oro. Conservas tus partidos y tu lugar en el ranking. Vence en 24 horas.\n" +
                      inviteUrl,
                  )
                }
              >
                Compartir por WhatsApp
                <ArrowRight />
              </a>
              <input
                aria-label="Enlace privado"
                value={inviteUrl}
                readOnly
                onFocus={(e) => e.target.select()}
              />
              <button
                className="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteUrl);
                    K(true);
                  } catch {
                    E("Selecciona y copia el enlace de arriba.");
                  }
                }}
              >
                <Copy />
                {copied ? "Enlace copiado" : "Copiar enlace"}
              </button>
              <details>
                <summary>Ver código de registro</summary>
                <input
                  aria-label="Código de registro"
                  value={code}
                  readOnly
                  onFocus={(e) => e.target.select()}
                />
              </details>
            </>
          )}
          {modal === "invalid" && (
            <>
              <h2>Invitación no disponible</h2>
              <p>
                El enlace venció, ya se usó o fue reemplazado. Solicita uno
                nuevo al administrador si aún no tienes cuenta.
              </p>
              <button className="primary" onClick={() => open("login")}>
                Iniciar sesión
              </button>
            </>
          )}
          {modal === "claimed" && p && (
            <>
              <h2>Perfil activado</h2>
              <p>
                {p.name} · {p.won} ganados
                {!p.unknown && " · " + p.lost + " perdidos"}
              </p>
              <a className="primary" href={playerPath(p.id)}>
                Ver mi perfil
              </a>
            </>
          )}
          {["register", "login", "claim"].includes(modal) && (
            <form onSubmit={form(modal === "claim" ? "register" : modal)}>
              <h2>
                {modal === "claim"
                  ? "Reclamar este perfil"
                  : modal === "login"
                    ? "Iniciar sesión"
                    : "Crear cuenta"}
              </h2>
              {modal === "login" && (
                <>
                  <Access google={data.googleEnabled} fail={E} />
                  {data.googleEnabled && (
                    <small>
                      ¿Ya tienes usuario? Ingresa con contraseña para vincular
                      Google desde tu perfil.
                    </small>
                  )}
                </>
              )}
              {modal === "register" && data.googleEnabled && (
                <Access google invite={mode || undefined} fail={E} />
              )}
              {modal === "claim" && code && data.googleEnabled && (
                <Access google invite={code} fail={E} />
              )}
              {modal === "claim" && p && (
                <>
                  <div>
                    <strong>{p.name}</strong>
                    <small>
                      {p.side} · {p.won} ganados
                      {!p.unknown && " · " + p.lost + " perdidos"}
                    </small>
                  </div>
                  {code ? (
                    <p>
                      Elige un usuario y una contraseña para conservar tu
                      historial y posición en el ranking.
                    </p>
                  ) : (
                    <>
                      <p>
                        Solicita al administrador tu enlace privado de WhatsApp
                        o ingresa el código de invitación.
                      </p>
                      <label>
                        Código de invitación
                        <input required name="code" pattern="[a-f0-9]{16,48}" />
                      </label>
                    </>
                  )}
                  {user && me !== p && (
                    <small>
                      Al activar este perfil se cerrará la sesión actual de{" "}
                      {admin ? "administrador" : me?.name} en este dispositivo.
                    </small>
                  )}
                </>
              )}
              {modal === "register" && !me && (
                <>
                  <label>
                    Código del administrador (opcional)
                    <input
                      name="code"
                      onChange={(e) => F(e.target.value.trim())}
                    />
                  </label>
                  {!mode && <Fields />}
                </>
              )}
              <label>
                Usuario
                <input required name="username" autoComplete="username" />
              </label>
              <label>
                Contraseña
                <input
                  required
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete={
                    modal === "login" ? "current-password" : "new-password"
                  }
                />
              </label>
              {submit(
                modal === "claim"
                  ? "Activar mi perfil"
                  : modal === "login"
                    ? "Ingresar"
                    : "Crear cuenta",
              )}
              {modal !== "claim" && (
                <button
                  className="text"
                  type="button"
                  onClick={() => open(modal === "login" ? "register" : "login")}
                >
                  {modal === "login" ? "Crear cuenta" : "Iniciar sesión"}
                </button>
              )}
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  );
}
