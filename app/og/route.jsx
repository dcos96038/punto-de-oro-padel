import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import Court from "../Court";
import { preview, previewPlayer } from "../preview";

export async function GET(request) {
  const query = new URL(request.url).searchParams;
  const [card, font] = await Promise.all([
    query.has("jugador")
      ? previewPlayer(query.get("jugador")).then((player) => player ?? {})
      : preview(query.get("turno")),
    readFile(process.cwd() + "/app/og/Anton-Regular.ttf"),
  ]);
  const headline = card.time || "PUNTO DE ORO";
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#315cc7",
        color: "#fff9e9",
        padding: 24,
        fontFamily: "Anton",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "flex-start",
          width: "100%",
          border: "3px solid #8da8ec",
          borderRadius: 36,
          paddingLeft: 54,
        }}
      >
        <div
          style={{ position: "absolute", right: 18, top: 100, display: "flex" }}
        >
          <Court size={420} />
        </div>
        <div
          style={{
            display: "flex",
            background: "#131d37",
            padding: "10px 26px",
            borderRadius: 38,
            fontSize: 30,
            textTransform: "uppercase",
          }}
        >
          {card.status || "Pádel"}
        </div>
        {card.date && (
          <div
            style={{ fontSize: card.date.length > 23 ? 40 : 48, marginTop: 26 }}
          >
            {card.date}
          </div>
        )}
        <div
          style={{
            fontSize: headline.length > 14 ? 65 : 108,
            color: "#e5f740",
            transform: "skewX(-7deg)",
            textShadow: "4px 5px #131d37",
          }}
        >
          {headline}
        </div>
        <div
          style={{
            fontSize:
              card.club?.length > 44 ? 29 : card.club?.length > 28 ? 36 : 46,
            width: 660,
            wordBreak: "break-all",
          }}
        >
          {card.club || "Turnos, parejas y resultados"}
        </div>
        {card.details && (
          <div
            style={{
              display: "flex",
              marginTop: 24,
              color: "#131d37",
              background: "#fff9e9",
              borderRadius: 14,
              padding: "10px 20px",
              fontSize: 30,
            }}
          >
            PUNTO DE ORO · {card.details}
          </div>
        )}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Anton", data: font }],
      headers: { "Cache-Control": "public, max-age=60" },
    },
  );
}
