import { useState } from "react";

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

export function StartingCourts({ event, names }) {
  const { current, waiting } = courtState({ ...event, games: [] });
  return (
    <div className="liveGames">
      {waiting && (
        <div className="waiting">
          <b>En espera</b>
          <div>{names(waiting)}</div>
        </div>
      )}
      {Array.from({ length: event.courts }, (_, i) => (
        <div className="liveCourt" key={i}>
          <h3>Cancha {i + 1}</h3>
          {current.slice(i * 2, i * 2 + 2).map((pair, j) => (
            <div key={j}>{names(pair)}</div>
          ))}
        </div>
      ))}
    </div>
  );
}
