import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "Punto de Oro · Pádel",
  description: "Turnos, parejas y resultados de pádel",
};
export default function Layout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
