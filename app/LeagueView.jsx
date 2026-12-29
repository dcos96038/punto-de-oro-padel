import Link from "next/link";
import { useState } from "react";
import { Trophy, Share2, TrendingUp } from "lucide-react";
import { AwardCup } from "./AwardCup";
import {
  awards,
  league,
  totals,
  signed,
  playerPath,
  tiers,
  turnReport,
} from "./league";
import { dateLabel, formatOf, formats, schedule, timeRange } from "./turns";

const wins = (n) => n + (n === 1 ? " victoria" : " victorias");
const prizeName = (prize) =>
  awards[prize.key][1] + " · " + tiers[prize.level].name;

export function reportFor(event, rows, find, link) {
  const report = turnReport(event, rows);
  const names = (ids) => ids.map((id) => find(id).name).join(", ");
  const highlights = [
    ...(report.best
      ? [names(report.top.map((r) => r.id)) + " (+" + report.best + " Elo)"]
      : []),
    ...report.promotions.map(
      (r) => find(r.id).name + " ascendió a " + r.promotion,
    ),
  ];
  const message = [
    "🎾 Punto de Oro · " + dateLabel(event.date) + " · " + event.club,
    formats[formatOf(event)] +
      " · " +
      report.matches +
      (report.matches === 1 ? " partido" : " partidos"),
    "",
    ...report.teams.map(
      (team) =>
        team
          .map((r) => find(r.id).name + " (" + signed(r.delta) + " Elo)")
          .join(" + ") +
        " · " +
        wins(team[0].won),
    ),
    "",
    ...highlights.map(
      (text, i) =>
        (i === 0 && report.best ? "📈 Mayor subida · " : "↑ ") + text,
    ),
    ...report.prizes.map(
      (prize) => "🏆 " + prizeName(prize) + " · " + names(prize.players),
    ),
    link,
  ].join("\n");
  return { ...report, highlights, message };
}

export function TurnSummary({ report, event, find }) {
  const { teams, matches, prizes, awarded, highlights, best, mixed, message } =
    report;
  return (
    <section className="turnSummary" aria-labelledby="reportTitle">
      <div className="reportBanner">
        <div>
          <h2 id="reportTitle" tabIndex={-1}>
            Resumen del turno
          </h2>
          <small>
            {event.club} · {dateLabel(event.date)} · {timeRange(event)}
          </small>
          <small>
            {formats[formatOf(event)]} · {event.courts}{" "}
            {event.courts === 1 ? "cancha" : "canchas"}
          </small>
        </div>
        <div className="reportCounts">
          <span>
            <b>{matches}</b>
            {matches === 1 ? "Partido" : "Partidos"}
          </span>
          <span>
            <b>{awarded}</b>
            {awarded === 1 ? "Insignia" : "Insignias"}
          </span>
        </div>
      </div>
      <div className="reportGrid">
        <div>
          <h3>
            <Trophy />
            {mixed ? "Victorias por jugador" : "Victorias por pareja"}
          </h3>
          {teams.map((team) => (
            <div
              className={
                "teamResult" +
                (team[0].won === teams[0][0].won ? " leading" : "")
              }
              key={team[0].id}
            >
              <div className="winCount">
                <strong>{team[0].won}</strong>
                <small>{team[0].won === 1 ? "victoria" : "victorias"}</small>
              </div>
              <div>
                {team.map((r) => (
                  <div className="memberResult" key={r.id}>
                    <Link href={playerPath(r.id)}>{find(r.id).name}</Link>
                    <small>
                      {r.elo} Elo{" "}
                      <b className={r.delta < 0 ? "danger" : ""}>
                        {signed(r.delta)}
                      </b>
                    </small>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div>
          <h3>Insignias entregadas</h3>
          {prizes.length === 0 && (
            <p>En este turno no se entregaron insignias.</p>
          )}
          {prizes.map((prize) => (
            <div className="prizeGroup" key={prize.id}>
              <AwardCup award={prize.key} level={prize.level} />
              <div>
                <strong>{prizeName(prize)}</strong>
                <small>
                  {prize.players.map((id) => find(id).name).join(", ")}
                </small>
              </div>
            </div>
          ))}
          {highlights.length > 0 && (
            <div className="highlights">
              {highlights.map((text, i) => (
                <div key={i}>
                  <TrendingUp />
                  <div>
                    <strong>
                      {i === 0 && best ? "Mayor subida" : "Ascenso"}
                    </strong>
                    <small>{text}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <a
        className="primary"
        href={"https://wa.me/?text=" + encodeURIComponent(message)}
        target="_blank"
        rel="noreferrer"
      >
        <Share2 />
        Compartir resumen por WhatsApp
      </a>
    </section>
  );
}
function Preview({ rows, find }) {
  return (
    <div className="recap">
      <h3>Vista previa del cierre</h3>
      {rows
        .toSorted((a, b) => b.won - a.won)
        .map((r) => (
          <div className="scoreRow" key={r.id}>
            <span>
              {find(r.id).name}
              <small>
                {wins(r.won)} · {r.elo} Elo
              </small>
              {r.promotion && <small>Ascenso a {r.promotion}</small>}
              {r.badges.map((k) => (
                <small className="earnedCup" key={k}>
                  <AwardCup level={r.levels[k]} award={k} />
                  {awards[k][1]} · {tiers[r.levels[k]].name}
                </small>
              ))}
            </span>
            <b className={r.delta < 0 ? "danger" : ""}>{signed(r.delta)}</b>
          </div>
        ))}
    </div>
  );
}
export function Results({ event, events, players, find, names, busy, save }) {
  const stay = formatOf(event) === "stay";
  const rounds = stay ? [] : schedule(event);
  const [values, setValues] = useState(() =>
    stay
      ? totals(event)
      : (event.winners ?? Array(rounds.length * event.courts).fill(null)),
  );
  function change(i, n) {
    setValues(values.map((v, j) => (i === j ? n : v)));
  }
  const valid = stay
    ? values.every((v) => Number.isInteger(v) && v >= 0 && v <= 999) &&
      values.some(Boolean)
    : values.some((v) => v !== null);
  const fields = stay
    ? { wins: values }
    : { format: formatOf(event), winners: values };
  const preview =
    valid &&
    league(
      players.map(({ id }) => ({ id })),
      events.map((e) => (e === event ? { ...e, ...fields } : e)),
    ).summaries[event.id];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save(stay ? "totals" : "finish", fields);
      }}
    >
      <h2>Resultados</h2>
      {stay ? (
        <>
          <small>
            Partidos ganados por pareja durante todo el turno. Indica al menos
            una victoria en total.
          </small>
          {event.games?.length > 0 && !event.wins && (
            <small>
              Se cargaron los totales de los partidos registrados. Si cambian,
              se calculará el ranking solo con los nuevos totales.
            </small>
          )}
          {event.pairs.map((pair, i) => (
            <div className="counter" key={i}>
              <label htmlFor={"wins" + i}>{names(pair)}</label>
              <button
                type="button"
                aria-label={"Restar a " + names(pair)}
                disabled={!values[i]}
                onClick={() => change(i, values[i] - 1)}
              >
                −
              </button>
              <input
                id={"wins" + i}
                type="number"
                inputMode="numeric"
                min="0"
                max="999"
                required
                value={values[i]}
                onChange={(e) =>
                  change(i, e.target.value === "" ? "" : Number(e.target.value))
                }
              />
              <button
                type="button"
                aria-label={"Sumar a " + names(pair)}
                disabled={values[i] >= 999}
                onClick={() => change(i, Number(values[i]) + 1)}
              >
                +
              </button>
            </div>
          ))}
        </>
      ) : (
        <>
          <small>Deja sin resultado los partidos que no se jugaron.</small>
          {rounds.map(({ playing, rest }, r) => (
            <div key={r} className="results">
              {rounds.length > 1 && (
                <strong>
                  Ronda {r + 1}
                  {rest ? " · Descansa: " + names(rest) : ""}
                </strong>
              )}
              {Array.from({ length: event.courts }, (_, i) => {
                const index = r * event.courts + i;
                return (
                  <label key={i}>
                    Cancha {i + 1} · Pareja ganadora
                    <select
                      name={index}
                      value={values[index] ?? ""}
                      onChange={(e) =>
                        change(
                          index,
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    >
                      <option value="">Sin resultado</option>
                      {[0, 1].map((j) => (
                        <option key={j} value={j}>
                          {names(playing[2 * i + j])}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          ))}
        </>
      )}
      {preview && <Preview rows={preview} find={find} />}
      <button className="primary" disabled={busy || !valid}>
        Guardar resultados
      </button>
    </form>
  );
}
