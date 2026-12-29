import { redirect } from "next/navigation";
import Home from "./Home";
import { tabs, turnPath } from "./routes";
import { turnMetadata } from "./turnMetadata";

export function generateMetadata() {
  return turnMetadata();
}

export default async function Page({ searchParams }) {
  const { vista, turno, acceso } = await searchParams;
  const view = Array.isArray(vista) ? vista[0] : vista;
  const id = Array.isArray(turno) ? turno[0] : turno;
  const tab = tabs.find((item) => item.view === view);
  const hasTurn = id && id !== "." && id !== "..";
  const destination =
    hasTurn && (!tab || tab.view === "turnos") ? turnPath(id) : tab?.href;
  if (destination)
    redirect(destination + (acceso === "error" ? "?acceso=error" : ""));
  return <Home />;
}
