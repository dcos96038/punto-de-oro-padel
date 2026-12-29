import Home from "../../Home";
import { previewPlayer } from "../../preview";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const card = await previewPlayer(id);
  if (!card)
    return {
      title: "Perfil no disponible · Punto de Oro",
      robots: { index: false },
    };
  const origin =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_URL
      ? "https://" + process.env.VERCEL_URL
      : "http://localhost:3000");
  const { title, description } = card;
  return {
    title,
    description,
    robots: { index: false },
    openGraph: {
      title,
      description,
      type: "profile",
      siteName: "Punto de Oro",
      locale: "es_AR",
      url: new URL("/jugador/" + id, origin).href,
      images: [
        {
          url: new URL("/og?jugador=" + id, origin).href,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
  };
}
export default async function PlayerPage({ params }) {
  return <Home profileId={(await params).id} />;
}
