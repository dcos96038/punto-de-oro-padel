import { useState } from "react";
import { AwardCup } from "./AwardCup";
import { awards, league, totals, signed, playerPath, tiers } from "./league";
import { dateLabel, formatOf, schedule } from "./turns";

const badgeName = (k) => awards[k].slice(0, 2).join(" ");
export function Summary({ rows, event, find, link }) {
  const best = Math.max(...rows.map((r) => r.delta));
  const top = rows.filter((r) => r.delta === best).map((r) => find(r.id).name);
  const leaders = rows.filter((r) => r.badges.includes("king"));
  const headlines = [
    leaders.length
      ? "👑 Reyes de la cancha · " +
        leaders.map((r) => find(r.id).name).join(" + ") +
        " · " +
        leaders[0].won +
        " victorias"
      : null,
    best > 0
      ? "🚀 Mayor subida · " + top.join(", ") + " (+" + best + " Elo)"
      : null,
    ...rows
      .filter((r) => r.promotion)
      .map((r) => "↑ " + find(r.id).name + " ascendió a " + r.promotion),
  ].filter(Boolean);
  const message = [
    "🎾 Punto de Oro · " + dateLabel(event.date) + " · " + event.club,
    ...headlines,
    ...rows.map(
      (r) =>
        find(r.id).name +
        " · " +
        r.won +
        " PG · " +
        signed(r.delta) +
        " Elo " +
        r.badges.map(badgeName).join(" "),
    ),
    link,
  ].join("\n");
  return (
    <div className="recap">
      <h3>{link ? "Resumen del turno" : "Vista previa del cierre"}</h3>
      {headlines.map((line, i) => (
        <small key={i}>{line}</small>
      ))}
      {rows
        .toSorted((a, b) => b.won - a.won)
        .map((r) => (
          <div className="scoreRow" key={r.id}>
            <span>
              {link ? (
                <a href={playerPath(r.id)}>{find(r.id).name}</a>
              ) : (
                find(r.id).name
              )}
              <small>
                {r.won} PG · {r.elo} Elo
              </small>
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
      {link && (
        <a
          className="outline"
          href={"https://wa.me/?text=" + encodeURIComponent(message)}
          target="_blank"
          rel="noreferrer"
        >
          Compartir resumen por WhatsApp
        </a>
      )}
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
      {preview && <Summary rows={preview} event={event} find={find} />}
      <button className="primary" disabled={busy || !valid}>
        Guardar resultados
      </button>
    </form>
  );
}
