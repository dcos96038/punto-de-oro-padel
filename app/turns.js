export function capacity({ courts, extraPair = false }) {
  return courts * 4 + (extraPair ? 2 : 0);
}
export function localDay(offset = 0, now = Date.now()) {
  return new Date(now - 3 * 3600000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
// With an odd number of pairs, cycle the bye and match equal offsets around it.
export function rounds(pairs) {
  const n = pairs.length;
  if (n % 2 === 0) return [{ playing: pairs }];
  return pairs.map((rest, index) => {
    const playing = [];
    for (let i = 1; i <= Math.floor(n / 2); i++)
      playing.push(pairs[(index + i) % n], pairs[(index + n - i) % n]);
    return { playing, rest };
  });
}
export function ranking(players) {
  const rate = (p) => p.won / (p.won + p.lost);
  const compare = (a, b) => b.points - a.points;
  let place = 0;
  return players
    .filter((p) => p.turns > 0)
    .sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, "es"))
    .map((player, index, sorted) => {
      if (!index || compare(sorted[index - 1], player) !== 0) place = index + 1;
      return {
        player,
        place,
        percent: player.unknown ? null : Math.round(rate(player) * 100),
      };
    });
}

export const defaultDuration = 90;
export function endTime(event) {
  return (
    Date.parse(event.date + "T" + event.time + ":00-03:00") +
    (event.duration ?? defaultDuration) * 60000
  );
}
export function closed(event, now = Date.now()) {
  return (
    !!event.wins ||
    !!event.winners ||
    !!event.cancelled ||
    now >= endTime(event)
  );
}
export function timeRange(event) {
  const end = endTime(event);
  const time = new Date(end - 3 * 3600000).toISOString().slice(11, 16);
  return (
    event.time +
    "–" +
    time +
    " h" +
    (localDay(0, end) !== event.date ? " (+1 día)" : "")
  );
}
export function drawHistory(event) {
  return event.draws ?? (event.pairs ? [{ pairs: event.pairs, at: null }] : []);
}

export const formats = {
  stay: "El ganador se queda",
  rounds: "Rondas fijas",
  mix: "Parejas cambiantes",
};
export function formatOf(event) {
  return event.format ?? "rounds";
}
export function schedule(event) {
  const base = rounds(event.pairs);
  if (formatOf(event) !== "mix") return base;
  // Each group of four plays the three possible partner combinations.
  return [0, 1, 2].flatMap((offset) =>
    base.map(({ playing, rest }) => {
      const rotated = [];
      for (let i = 0; i < playing.length; i += 2) {
        const [a, b] = playing[i],
          [c, d] = playing[i + 1];
        rotated.push(
          ...[
            [
              [a, b],
              [c, d],
            ],
            [
              [a, c],
              [b, d],
            ],
            [
              [a, d],
              [b, c],
            ],
          ][offset],
        );
      }
      return { playing: rotated, rest };
    }),
  );
}
export function courtState(event) {
  const { playing, rest } = rounds(event.pairs)[0];
  const current = playing.slice();
  let waiting = rest;
  const games = [];
  for (const { court, winner } of event.games ?? []) {
    const start = court * 2;
    games.push({ court, winner, teams: current.slice(start, start + 2) });
    const loser = start + 1 - winner;
    if (waiting) [current[loser], waiting] = [waiting, current[loser]];
  }
  return { current, waiting, games };
}

export function dateLabel(day) {
  const d = new Date(day + "T12:00");
  const label = d.toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return label[0].toUpperCase() + label.slice(1);
}
