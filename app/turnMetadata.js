import { preview } from "./preview";
import { turnPath } from "./routes";

export async function turnMetadata(turnId) {
  const { id, title, description } = await preview(turnId);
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
      url: new URL(id ? turnPath(id) : "/", origin).href,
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
