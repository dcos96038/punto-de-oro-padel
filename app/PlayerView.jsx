import Link from "next/link";
import { useState } from "react";
import { Copy, Check, Share2 } from "lucide-react";
import {
  awards,
  awardLevel,
  division,
  tiers,
  signed,
  playerPath,
} from "./league";

import { AwardCup } from "./AwardCup";

export function PlayerView({ p, find, place, save, busy, children }) {
  const [draft, setSelected] = useState(null);
  const selected = draft ?? p.featured;
  const [copy, setCopy] = useState("");
  const [saved, setSaved] = useState(false);
  const level = division(p.elo);
  const link = location.origin + playerPath(p.id);
  const keys = Object.keys(awards).sort(
    (a, b) => (p.badges[b] || 0) - (p.badges[a] || 0),
  );
  const earned = Object.keys(p.badges).length;
  const changed = JSON.stringify(selected) !== JSON.stringify(p.featured);
  return (
    <article className="playerView">
      <div className="heading">
        <h1>{p.name}</h1>
        <div className="actions">
          <button
            className="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopy("ok");
              } catch {
                setCopy("manual");
              }
            }}
          >
            {copy === "ok" ? <Check /> : <Copy />}
            {copy === "ok" ? "Copiado" : "Copiar enlace"}
          </button>
          <a
            className="primary"
            href={
              "https://wa.me/?text=" +
              encodeURIComponent(p.name + " · Punto de Oro\n" + link)
            }
            target="_blank"
            rel="noreferrer"
          >
            <Share2 />
            WhatsApp
          </a>
        </div>
      </div>
      {copy === "manual" && (
        <input
          aria-label="Enlace público"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      <div className="playerPanel">
        <div className="levelCard">
          <small>
            {p.side} · {level.label}
          </small>
          <strong>{p.points} puntos</strong>
          <small>
            {p.elo} Elo · +{p.bonus} por constancia
          </small>
          {level.next && (
            <>
              <progress
                value={level.progress}
                max="100"
                aria-label="Progreso de división"
              />
              <small>
                A {level.remaining} Elo de {level.next}
              </small>
            </>
          )}
        </div>
        <div className="playerStats">
          {[
            [place ? "#" + place : "—", "Ranking"],
            [p.turns, "Turnos"],
            [p.won, "Victorias"],
            [p.turns ? signed(p.delta) : "—", "Δ Elo"],
          ].map(([value, label]) => (
            <div key={label}>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          ))}
          {p.best && (
            <p>
              Mejor compañero ·{" "}
              <Link href={playerPath(p.best[0])}>{find(p.best[0]).name}</Link> ·{" "}
              {p.best[1]} victorias juntos
            </p>
          )}
        </div>
      </div>
      <section className="cabinet">
        <div className="sectionTitle">
          <h2>Vitrina de insignias</h2>
          <span className="pill">
            {earned} / {keys.length}
          </span>
        </div>
        <div className="tierGuide">
          {tiers.map(({ name, min }, i) => (
            <div key={name}>
              <AwardCup level={i} />
              <strong>{name}</strong>
              <small>
                {min} {i ? "veces" : "vez"}
              </small>
            </div>
          ))}
        </div>
        {save && earned > 0 && (
          <div className="featureBar">
            <small>
              Elige hasta tres para el ranking · {selected.length}/3
            </small>
            <button
              type="button"
              className="outline"
              disabled={busy || !changed}
              onClick={async () => {
                await save(selected);
                setSaved(true);
              }}
            >
              {saved && !changed ? "Guardado" : "Guardar insignias"}
            </button>
          </div>
        )}
        <div className="awardGrid">
          {keys.map((k) => {
            const count = p.badges[k] || 0;
            const active = selected.includes(k);
            const tier = awardLevel(k, count);
            const next = tiers[tier + 1];
            const target = { fire: 5, beast: 8, legend: 100 }[k];
            const body = (
              <>
                <AwardCup level={tier} award={k} />
                <span>
                  <strong>{awards[k][1]}</strong>
                  <small>{awards[k][2]}</small>
                  <small className="tierText">
                    {count
                      ? tiers[tier].name +
                        " ×" +
                        count +
                        (next
                          ? " · " + (next.min - count) + " para " + next.name
                          : "")
                      : target
                        ? (k === "legend" ? p.won : p.peak) + " / " + target
                        : "Por desbloquear"}
                  </small>
                </span>
                {active && <Check aria-label="Destacada" />}
              </>
            );
            return count && save ? (
              <button
                type="button"
                key={k}
                className="medal"
                aria-pressed={active}
                disabled={!active && selected.length >= 3}
                onClick={() => {
                  setSaved(false);
                  setSelected(
                    active ? selected.filter((x) => x !== k) : [...selected, k],
                  );
                }}
              >
                {body}
              </button>
            ) : (
              <div key={k} className={"medal " + (count ? "" : "locked")}>
                {body}
              </div>
            );
          })}
        </div>
      </section>
      {children}
    </article>
  );
}
