import Home from "./Home";
import { preview } from "./preview";

export async function generateMetadata({ searchParams }) {
  const { id, title, description } = await preview((await searchParams).turno);
  const origin =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_URL
      ? "https://" + process.env.VERCEL_URL
      : "http://localhost:3000");
  const query = id ? "?turno=" + id : "";
  const image = new URL("/og" + query, origin).href;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "es_AR",
      siteName: "Punto de Oro",
      url: new URL("/" + query, origin).href,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: title + " · " + description,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function Page({ searchParams }) {
  const { vista } = await searchParams;
  return <Home initialView={Array.isArray(vista) ? vista[0] : vista} />;
}
