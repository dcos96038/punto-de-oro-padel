import { ClubProvider } from "./ClubProvider";
import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "Punto de Oro · Pádel",
  description: "Turnos, parejas y resultados de pádel",
};
export default function Layout({ children }) {
  return (
    <html lang="es">
      <body>
        <ClubProvider>{children}</ClubProvider>
      </body>
    </html>
  );
}
