import { DatabaseSync } from "node:sqlite";
import { readPublicEvent } from "./postgres";
import { capacity, closed, dateLabel, timeRange } from "./turns";

function localEvent(id) {
  const path = process.env.PADEL_DB || "data/padel.sqlite";
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const row = db.prepare("SELECT state FROM club WHERE id=1").get();
    return row && JSON.parse(row.state).events.find((event) => event.id === id);
  } finally {
    db.close();
  }
}

export async function preview(id) {
  if (
    typeof id === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
  ) {
    try {
      const event =
        process.env.DATABASE_URL || process.env.VERCEL
          ? await readPublicEvent(id)
          : localEvent(id);
      if (event) {
        const status = event.cancelled
          ? "Turno cancelado"
          : closed(event)
            ? "Turno finalizado"
            : "Turno de pádel";
        const date = dateLabel(event.date);
        const time = timeRange(event);
        const details = `${event.courts} cancha${event.courts === 1 ? "" : "s"} · ${capacity(event)} jugadores`;
        return {
          id,
          status,
          date,
          time,
          club: event.club,
          details,
          title: `${date} · ${time} · Punto de Oro`,
          description: `${status} en ${event.club} · ${details}`,
        };
      }
    } catch {
      console.error("Could not load event preview");
    }
  }
  return {
    title: "Punto de Oro · Pádel",
    description: "Turnos, parejas y resultados de pádel",
  };
}
