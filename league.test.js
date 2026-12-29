import { test } from "node:test";
import assert from "node:assert/strict";
import { league, division } from "./app/league.js";
import { ranking } from "./app/turns.js";
const pairs = [
  [1, 2],
  [3, 4],
  [5, 6],
];
const players = pairs.flat().map((id) => ({ id, name: String(id) }));
const turn = {
  id: "a",
  date: "2026-01-05",
  time: "18:00",
  pairs,
  courts: 1,
  extraPair: true,
  format: "stay",
};
const play = (events, date = turn.date) =>
  league(players, events, date).players;
test("800 baseline, no pending points, zero wins still ranked, no fabricated losses", () => {
  const pending = play([{ ...turn, games: [{ court: 0, winner: 1 }] }]);
  assert.equal(pending[0].elo, 800);
  assert.equal(division(800).label, "Séptima III");
  assert.equal(ranking(pending).length, 0);
  const results = play([{ ...turn, wins: [5, 2, 0] }]);
  assert.equal(results[0].badges.king, 1);
  assert.equal(results[0].badges.fire, 1);
  assert.equal(results[4].lost, 0);
  assert.equal(ranking(results).length, 6);
  assert.ok(results[0].elo > play([{ ...turn, wins: [3, 2, 0] }])[0].elo);
  assert.equal(results[0].points, results[0].elo + 2);
});
test("corrections replay in chronological order, ties share prizes, weekly activity expires", () => {
  const events = Array.from({ length: 5 }, (_, i) => ({
    ...turn,
    id: String(i),
    date:
      "2026-0" + (i === 4 ? "2-02" : "1-" + String(5 + 7 * i).padStart(2, "0")),
    wins: [5, 5, 1],
  }));
  const [p] = play(events.toReversed(), "2026-02-02");
  assert.equal(p.bonus, 10);
  assert.equal(p.badges.loyal, 1);
  assert.equal(p.badges.king, 5);
  assert.equal(p.badges.duo, 1);
  events[0].wins = [0, 0, 1];
  const [corrected] = play(events, "2026-04-01");
  assert.equal(corrected.bonus, 0);
  assert.equal(corrected.badges.king, 4);
  assert.ok(corrected.elo < p.elo);
});
test("mixed draws credit actual partners and skip missing results", () => {
  const event = {
    ...turn,
    pairs: pairs.slice(0, 2),
    extraPair: false,
    format: "mix",
    winners: [0, 0, 0],
  };
  const [p] = play([event]);
  assert.equal(p.badges.wild, 1);
  assert.equal(p.badges.perfect, 1);
  assert.equal(p.won, 3);
  assert.ok(p.elo <= 840);
  const [partial] = play([{ ...event, winners: [0, null, null] }]);
  assert.equal(partial.badges.perfect, undefined);
  assert.equal(partial.elo, 816);
});
test("known opponents earn upset credit and use only one weekly bonus", () => {
  const base = { ...turn, pairs: pairs.slice(0, 2), extraPair: false };
  const events = Array.from({ length: 10 }, (_, i) => ({
    ...base,
    id: String(i),
    wins: [10, 0],
  }));
  const [top] = play(events);
  assert.equal(top.badges.legend, 1);
  assert.equal(top.badges.beast, 10);
  assert.equal(top.bonus, 2);
  assert.ok(top.elo >= 1000);
  const upset = play([
    ...events,
    { ...base, id: "z", format: "rounds", winners: [1] },
  ])[2];
  assert.ok(upset.delta > 16);
  assert.equal(upset.badges.giant, 1);
  assert.equal(upset.lost, 100);
});
test("legacy games keep their opponents when saved totals match, and corrections replace them", () => {
  const legacy = { ...turn, games: [{ court: 0, winner: 0 }], winners: [0] };
  const original = play([legacy]);
  assert.equal(original[0].turns, 0);
  assert.equal(original[4].lost, 1);
  assert.deepEqual(play([{ ...legacy, wins: [0, 1, 0] }]), original);
  const edited = play([{ ...legacy, wins: [4, 1, 1] }]);
  assert.equal(edited[4].lost, 0);
  assert.equal(edited[0].won, 4);
  assert.equal(edited[2].won, 1);
});

import { awardLevel } from "./app/league.js";
test("trophies preserve existing thresholds with platinum between gold and diamond", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12].map((n) => awardLevel("king", n)),
    [-1, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4],
  );
  assert.equal(awardLevel("legend", 1), 4);
});

import { turnReport } from "./app/league.js";
test("turn report counts games once and groups the actual award recipients at each level", () => {
  const event = { ...turn, wins: [0, 5, 2] };
  const { summaries } = league(players, [event]);
  const result = turnReport(event, summaries.a);
  assert.equal(result.matches, 7);
  assert.deepEqual(
    result.teams.map((t) => t[0].won),
    [5, 2, 0],
  );
  assert.equal(result.awarded, 4);
  assert.deepEqual(
    result.prizes.map((p) => [p.key, p.level, p.players]),
    [
      ["king", 0, [3, 4]],
      ["fire", 0, [3, 4]],
    ],
  );
  const mixed = {
    ...turn,
    format: "mix",
    pairs: pairs.slice(0, 2),
    winners: [0, null, 1],
  };
  const report = turnReport(mixed, league(players, [mixed]).summaries.a);
  assert.equal(report.matches, 2);
  assert.deepEqual(
    report.teams.map((t) => t.map((r) => r.won)),
    [[2], [1], [1], [0]],
  );
  assert.equal(report.awarded, 0);
});
