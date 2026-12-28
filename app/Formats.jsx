import { useState } from "react";
import { Trophy } from "lucide-react";
import { formats, courtState } from "./turns";

export function FormatPicker({ initial = "stay", extraPair }) {
  const [format, setFormat] = useState(initial);
  return (
    <div>
      <label>
        Dinámica de juego
        <select
          name="format"
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          {Object.entries(formats).map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <small className="formatNote">
        {format === "stay"
          ? extraPair
            ? "Gana y sigue. La pareja en espera reemplaza a la perdedora en la primera cancha que termina."
            : "Sin pareja en espera, las mismas parejas juegan la revancha. Elige una pareja extra para rotar."
          : format === "mix"
            ? "Cada grupo de cuatro prueba las tres combinaciones de compañeros. Solo cuentan los partidos jugados."
            : extraPair
              ? "Las parejas se mantienen y se enfrentan todas contra todas. Una descansa por ronda."
              : "Un partido por cancha con las parejas sorteadas."}
      </small>
    </div>
  );
}

export function LiveGames({ event, admin, names, open, ended }) {
  const { current, waiting, games } = courtState(event);
  return (
    <div className="liveGames">
      {!event.winners && (
        <>
          {ended && (
            <p>
              Registra los partidos pendientes en el orden en que terminaron.
            </p>
          )}
          {waiting && (
            <div className="waiting">
              <b>En espera</b>
              <div>{names(waiting)}</div>
            </div>
          )}
          {Array.from({ length: event.courts }, (_, court) => (
            <div className="liveCourt" key={court}>
              <h3>Cancha {court + 1}</h3>
              {current.slice(2 * court, 2 * court + 2).map((pair, i) => (
                <div key={i}>{names(pair)}</div>
              ))}
              {admin && (
                <button
                  className="outline"
                  onClick={() => open("game", { id: court })}
                >
                  <Trophy />
                  Resultado · Cancha {court + 1}
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {!!games.length && (
        <>
          <h3>Partidos jugados ({games.length})</h3>
          {games
            .map(({ teams, winner, court }, i) => (
              <div className="record" key={i}>
                <small>
                  Partido {i + 1} · Cancha {court + 1}
                </small>
                <b>
                  <Trophy /> {names(teams[winner])}
                </b>
                <div>{names(teams[1 - winner])}</div>
              </div>
            ))
            .reverse()}
          {admin && (
            <>
              <button className="text" onClick={() => open("undoGame")}>
                Deshacer último resultado
              </button>
              {!event.winners && (
                <button className="primary" onClick={() => open("endGames")}>
                  Finalizar turno
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
export function GameForm({ event, court, names, save, busy }) {
  const { current, waiting } = courtState(event);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({
          court,
          winner: Number(new FormData(e.currentTarget).get("winner")),
        });
      }}
    >
      <h2>Cancha {court + 1}</h2>
      <p>¿Qué pareja ganó?</p>
      {current.slice(court * 2, court * 2 + 2).map((pair, index) => (
        <label className="winnerOption" key={index}>
          <input type="radio" required name="winner" value={index} />
          {names(pair)}
        </label>
      ))}
      <small>
        {waiting
          ? "Entra " + names(waiting) + " en lugar de la pareja perdedora."
          : "Las dos parejas siguen en cancha para la revancha."}
      </small>
      <button className="primary" disabled={busy}>
        Guardar partido
      </button>
    </form>
  );
}
