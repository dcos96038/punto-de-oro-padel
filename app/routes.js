export const tabs = [
  { view: "turnos", label: "Turnos", href: "/" },
  { view: "jugadores", label: "Jugadores", href: "/jugadores" },
  { view: "historial", label: "Historial", href: "/historial" },
  { view: "ranking", label: "Ranking", href: "/ranking" },
];

export function turnPath(id) {
  return "/turno/" + encodeURIComponent(id);
}
