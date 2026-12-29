import { courtState, formatOf, localDay, schedule } from "./turns.js";

export const awards = {
  king: [
    "👑",
    "Rey de la cancha",
    "Liderar en victorias en El ganador se queda.",
  ],
  fire: ["🔥", "Imparable", "Ganar 5 partidos en un turno."],
  beast: ["🦍", "La Bestia", "Ganar 8 partidos en un turno."],
  perfect: ["🎯", "Invicto", "Ganar todos los cruces programados."],
  giant: [
    "⚔️",
    "Matagigantes",
    "Vencer a una pareja con al menos 200 Elo más.",
  ],
  wild: ["🃏", "Comodín", "Ganar con tres compañeros en un turno."],
  duo: ["🤝", "Sociedad perfecta", "Liderar tres turnos con la misma pareja."],
  loyal: ["📅", "Fiel a la pala", "Jugar cuatro semanas consecutivas."],
  legend: ["🐐", "Leyenda", "Acumular 100 victorias."],
};
const categories = [
  "Octava",
  "Séptima",
  "Sexta",
  "Quinta",
  "Cuarta",
  "Tercera",
  "Segunda",
  "Primera",
];
export function division(elo) {
  const index = Math.max(0, Math.min(23, Math.floor(((elo - 600) * 3) / 200)));
  const labelAt = (i) =>
    categories[Math.floor(i / 3)] + " " + ["III", "II", "I"][i % 3];
  const start = 600 + Math.ceil((index * 200) / 3),
    end = 600 + Math.ceil(((index + 1) * 200) / 3);
  return {
    index,
    label: labelAt(index),
    next: index < 23 ? labelAt(index + 1) : null,
    remaining: end - elo,
    progress:
      index === 23 ? 100 : Math.max(0, (100 * (elo - start)) / (end - start)),
  };
}
const week = (date) => Math.floor((Date.parse(date) / 86400000 + 3) / 7);
export function totals(event) {
  return event.wins ?? recordedWins(event);
}
function recordedWins(event) {
  const wins = event.pairs.map(() => 0);
  for (const { teams, winner } of courtState(event).games)
    wins[event.pairs.indexOf(teams[winner])]++;
  return wins;
}
export function usesRecordedGames(event) {
  return (
    !!event.games?.length &&
    (!event.wins || recordedWins(event).every((n, i) => n === event.wins[i]))
  );
}
const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
function score(event, profiles) {
  const rows = new Map();
  function row(id) {
    if (!rows.has(id))
      rows.set(id, {
        id,
        won: 0,
        lost: 0,
        raw: 0,
        partners: [],
        badges: [],
        planned: 0,
      });
    return rows.get(id);
  }
  const strength = (pair) =>
    (profiles.get(pair[0]).elo + profiles.get(pair[1]).elo) / 2;
  function win(pair, count) {
    for (const id of pair) {
      const r = row(id);
      r.won += count;
      if (count) r.partners.push([pair.find((x) => x !== id), count]);
    }
  }
  function match(a, b, count = 1) {
    win(a, count);
    const change = count * 32 * (1 - expected(strength(a), strength(b)));
    for (const id of a) {
      row(id).raw += change;
      if (count && strength(b) - strength(a) >= 200) row(id).giant = true;
    }
    for (const id of b) {
      row(id).lost += count;
      row(id).raw -= change;
    }
  }
  if (formatOf(event) === "stay") {
    const wins = totals(event);
    const pairs = event.pairs;
    if (usesRecordedGames(event)) {
      for (const { teams, winner } of courtState(event).games)
        match(teams[winner], teams[1 - winner]);
    } else if (pairs.length % 2 === 0) {
      // Without a waiting pair each court plays only rematches.
      for (let i = 0; i < pairs.length; i += 2) {
        if (!wins[i] && !wins[i + 1]) continue;
        match(pairs[i], pairs[i + 1], wins[i]);
        match(pairs[i + 1], pairs[i], wins[i + 1]);
      }
    } else {
      // Compare standings, with a bounded margin reward. No opponent history is inferred.
      pairs.forEach((pair, i) => {
        win(pair, wins[i]);
        for (const id of pair) {
          const r = row(id);
          r.unknown = true;
          pairs.forEach((other, j) => {
            if (i === j) return;
            const gap = wins[i] - wins[j];
            r.raw +=
              (32 *
                ((1 + Math.sign(gap)) / 2 -
                  expected(strength(pair), strength(other))) +
                2 * Math.max(-8, Math.min(8, gap))) /
              (pairs.length - 1);
          });
        }
      });
    }
    pairs.forEach((pair, i) => {
      if (wins[i] && wins[i] === Math.max(...wins))
        for (const id of pair) row(id).king = true;
    });
  } else {
    let index = 0;
    for (const { playing } of schedule(event)) {
      for (let i = 0; i < playing.length; i += 2) {
        const winner = event.winners[index++];
        for (const id of [...playing[i], ...playing[i + 1]]) row(id).planned++;
        if (winner != null) match(playing[i + winner], playing[i + 1 - winner]);
      }
    }
  }
  const scale = Math.max(
    1,
    ...Array.from(rows.values(), (r) => Math.abs(r.raw) / 40),
  );
  return Array.from(rows.values())
    .filter((r) => r.unknown || r.won + r.lost)
    .map((r) => ({
      ...r,
      delta: Math.sign(r.raw) * Math.round(Math.abs(r.raw) / scale),
    }));
}

export function league(players, events, today = localDay()) {
  const profiles = new Map(
    players.map((p) => [
      p.id,
      {
        ...p,
        elo: 800,
        won: 0,
        lost: 0,
        turns: 0,
        peak: 0,
        badges: {},
        weeks: new Set(),
        partners: new Map(),
        titles: new Map(),
      },
    ]),
  );
  const summaries = {};
  const finished = events
    .filter((e) => e.pairs && !e.cancelled && (e.wins || e.winners))
    .sort((a, b) =>
      (a.date + a.time + a.id).localeCompare(b.date + b.time + b.id),
    );
  for (const event of finished) {
    const w = week(event.date);
    summaries[event.id] = score(event, profiles).map((r) => {
      const p = profiles.get(r.id);
      const before = division(p.elo);
      p.elo += r.delta;
      p.delta = r.delta;
      p.turns++;
      p.won += r.won;
      p.lost += r.lost;
      p.peak = Math.max(p.peak, r.won);
      if (r.unknown) p.unknown = true;
      function award(key) {
        r.badges.push(key);
        p.badges[key] = (p.badges[key] || 0) + 1;
      }
      for (const [partner, count] of r.partners) {
        p.partners.set(partner, (p.partners.get(partner) || 0) + count);
      }
      if (r.king) {
        const partner = r.partners[0][0];
        const n = (p.titles.get(partner) || 0) + 1;
        p.titles.set(partner, n);
        if (n % 3 === 0) award("duo");
        award("king");
      }
      if (r.won >= 5) award("fire");
      if (r.won >= 8) award("beast");
      if (r.planned && r.won === r.planned) award("perfect");
      if (r.giant) award("giant");
      if (new Set(r.partners.map(([id]) => id)).size >= 3) award("wild");
      if (p.won >= 100 && !p.badges.legend) award("legend");
      if (!p.weeks.has(w)) {
        p.streak = p.weeks.has(w - 1) ? p.streak + 1 : 1;
        if (p.streak % 4 === 0) award("loyal");
        p.weeks.add(w);
      }
      const after = division(p.elo);
      return {
        id: r.id,
        won: r.won,
        elo: p.elo,
        delta: r.delta,
        badges: r.badges,
        levels: Object.fromEntries(
          r.badges.map((k) => [k, awardLevel(k, p.badges[k])]),
        ),
        promotion: after.index > before.index ? after.label : null,
      };
    });
  }
  const current = week(today);
  return {
    summaries,
    players: Array.from(
      profiles.values(),
      ({ weeks, partners, titles, ...p }) => {
        const bonus =
          2 * [...weeks].filter((w) => current >= w && current - w < 5).length;
        const featured = (p.featured ?? Object.keys(p.badges))
          .filter((key) => p.badges[key])
          .slice(0, 3);
        return {
          ...p,
          featured,
          bonus,
          points: p.elo + bonus,
          best: [...partners].sort((a, b) => b[1] - a[1])[0],
        };
      },
    ),
  };
}

export const tiers = [
  { name: "Bronce", min: 1 },
  { name: "Plata", min: 3 },
  { name: "Oro", min: 5 },
  { name: "Platino", min: 8 },
  { name: "Diamante", min: 10 },
];
export function awardLevel(key, count = 0) {
  if (key === "legend" && count) return tiers.length - 1;
  return tiers.findLastIndex((t) => count >= t.min);
}

export const signed = (n) => (n > 0 ? "+" + n : String(n));
export function playerPath(id) {
  return "/jugador/" + encodeURIComponent(id);
}

// Each match credits two players. Fixed partners share one result, even if
// their individual Elo or award histories differ.
export function turnReport(event, rows) {
  const mixed = formatOf(event) === "mix";
  const byId = new Map(rows.map((r) => [r.id, r]));
  const teams = (mixed ? rows.map((r) => [r.id]) : event.pairs)
    .map((ids) => ids.map((id) => byId.get(id)).filter(Boolean))
    .filter((team) => team.length)
    .sort((a, b) => b[0].won - a[0].won);
  const prizes = new Map();
  let awarded = 0;
  for (const row of rows) {
    for (const key of row.badges) {
      const level = row.levels[key];
      const id = key + "-" + level;
      if (!prizes.has(id)) prizes.set(id, { id, key, level, players: [] });
      prizes.get(id).players.push(row.id);
      awarded++;
    }
  }
  const best = Math.max(0, ...rows.map((r) => r.delta));
  return {
    mixed,
    teams,
    awarded,
    prizes: [...prizes.values()],
    matches: rows.reduce((sum, r) => sum + r.won, 0) / 2,
    best,
    top: rows.filter((r) => best > 0 && r.delta === best),
    promotions: rows.filter((r) => r.promotion),
  };
}
