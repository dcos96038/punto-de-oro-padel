import { test } from "node:test";
import assert from "node:assert/strict";
import { draw } from "./app/game.js";
import { league } from "./app/league.js";
function stats(player, events) {
  const players = events[0].pairs.flat().map((id) => ({ id }));
  const { won, lost } = league(players, events).players.find(
    (p) => p.id === player,
  );
  return { won, lost };
}
test("Every full court gets two distinct pairs with compatible sides when possible", () => {
  for (const courts of [1, 2, 3]) {
    const players = Array.from({ length: courts * 4 }, (_, id) => ({
      id,
      side: ["Drive", "Drive", "Ambos", "Revés"][id % 4],
    }));
    const pairs = draw(players, courts);
    assert.equal(pairs.length, 2 * courts);
    assert.deepEqual(new Set(pairs.flat()), new Set(players.map((p) => p.id)));
    for (const [a, b] of pairs)
      assert.notEqual(players[a].side, players[b].side);
    assert.throws(() => draw(players.slice(1), courts), /Faltan/);
  }
});
test("Unbalanced sides still fill all courts", () => {
  assert.equal(
    draw(
      [1, 2, 3, 4].map((id) => ({ id, side: "Drive" })),
      1,
    ).length,
    2,
  );
});
test("Corrections replace the previous result and unfinished matches do not count", () => {
  const pairs = [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
  ];
  const events = [{ pairs }, { pairs, winners: [1, 0] }];
  assert.deepEqual(stats(6, events), { won: 1, lost: 0 });
  events[1].winners = [1, 1];
  assert.deepEqual(stats(6, events), { won: 0, lost: 1 });
  assert.deepEqual(stats(3, events), { won: 1, lost: 0 });
});
import { ranking, localDay, rounds, capacity } from "./app/turns.js";
test("Argentina shortcuts cross local midnight and year boundaries", () => {
  const now = Date.parse("2030-01-01T02:59:59Z");
  assert.equal(localDay(0, now), "2029-12-31");
  assert.equal(localDay(1, now), "2030-01-01");
  assert.equal(localDay(0, now + 1000), "2030-01-01");
});
test("Each extra pair format rests each pair once and never repeats a match", () => {
  for (const courts of [1, 2, 3]) {
    const count = 4 * courts + 2;
    assert.equal(capacity({ courts, extraPair: true }), count);
    const pairs = draw(
      Array.from({ length: count }, (_, id) => ({ id, side: "Ambos" })),
      courts,
      true,
    );
    const schedule = rounds(pairs);
    assert.equal(new Set(schedule.map((r) => r.rest)).size, count / 2);
    const matches = new Set();
    for (const { playing, rest } of schedule) {
      assert.equal(new Set([...playing, rest].flat()).size, count);
      for (let i = 0; i < playing.length; i += 2)
        matches.add(
          playing
            .slice(i, i + 2)
            .flat()
            .sort()
            .join(","),
        );
    }
    assert.equal(matches.size, (count / 2) * courts);
    const event = {
      pairs,
      winners: [0, ...Array(schedule.length * courts - 1).fill(null)],
    };
    assert.deepEqual(stats(schedule[0].rest[0], [event]), { won: 0, lost: 0 });
    assert.deepEqual(stats(schedule[0].playing[0][0], [event]), {
      won: 1,
      lost: 0,
    });
  }
});
test("Ranking excludes unplayed profiles and shares places on equal records", () => {
  const players = [
    ["A", 0, 0],
    ["B", 2, 3],
    ["C", 1, 0],
    ["D", 2, 1],
    ["E", 2, 1],
    ["F", 0, 1],
  ].map(([name, won, lost]) => ({
    name,
    won,
    lost,
    turns: won + lost,
    points: { B: 810, C: 800, D: 820, E: 820, F: 780 }[name],
  }));
  assert.deepEqual(
    ranking(players).map((x) => [x.player.name, x.place, x.percent]),
    [
      ["D", 1, 67],
      ["E", 1, 67],
      ["B", 3, 40],
      ["C", 4, 100],
      ["F", 5, 0],
    ],
  );
});
import { closed, timeRange, drawHistory } from "./app/turns.js";
test("Automatic close includes exact end and midnight, legacy duration is 90 minutes", () => {
  const event = { date: "2026-12-31", time: "23:30" };
  const end = Date.parse("2027-01-01T04:00:00Z");
  assert.equal(timeRange(event), "23:30–01:00 h (+1 día)");
  assert.equal(closed(event, end - 1), false);
  assert.equal(closed(event, end), true);
  assert.equal(closed({ ...event, duration: 120 }, end), false);
  assert.equal(closed({ ...event, cancelled: true }, end - 1), true);
  assert.equal(closed({ ...event, winners: [0] }, end - 1), true);
});
test("Legacy draws remain visible without inventing a timestamp", () => {
  const pairs = [
    [1, 2],
    [3, 4],
  ];
  assert.deepEqual(drawHistory({ pairs }), [{ at: null, pairs }]);
});
import { schedule, courtState } from "./app/turns.js";
test("The first court to finish takes the waiting pair, without disturbing other courts", () => {
  const pairs = [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
    [9, 10],
  ];
  const event = {
    format: "stay",
    pairs,
    winners: [1],
    games: [{ court: 1, winner: 1 }],
  };
  assert.deepEqual(courtState(event).current, [
    [3, 4],
    [9, 10],
    [1, 2],
    [7, 8],
  ]);
  assert.deepEqual(courtState(event).waiting, [5, 6]);
  event.games.push({ court: 0, winner: 0 });
  assert.deepEqual(courtState(event).current, [
    [3, 4],
    [5, 6],
    [1, 2],
    [7, 8],
  ]);
  assert.deepEqual(courtState(event).waiting, [9, 10]);
  assert.deepEqual(stats(1, [event]), { won: 0, lost: 0 });
  assert.deepEqual(stats(7, [event]), { won: 1, lost: 0 });
  assert.deepEqual(stats(5, [event]), { won: 0, lost: 1 });
  event.games.pop();
  assert.deepEqual(stats(9, [event]), { won: 0, lost: 0 });
  assert.deepEqual(courtState(event).waiting, [5, 6]);
});
test("Without a queue a rematch keeps the same two teams", () => {
  const pairs = [
    [1, 2],
    [3, 4],
  ];
  const event = {
    format: "stay",
    pairs,
    winners: [0, 1],
    games: [
      { court: 0, winner: 0 },
      { court: 0, winner: 1 },
    ],
  };
  assert.deepEqual(courtState(event).current, pairs);
  assert.deepEqual(stats(1, [event]), { won: 1, lost: 1 });
});
test("Mixed partners cover all three pairings and credit the actual winners", () => {
  const event = {
    pairs: [
      [1, 2],
      [3, 4],
    ],
    format: "mix",
    winners: [null, 0, 1],
  };
  assert.deepEqual(
    schedule(event).map((r) => r.playing),
    [
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 3],
        [2, 4],
      ],
      [
        [1, 4],
        [2, 3],
      ],
    ],
  );
  assert.deepEqual(stats(3, [event]), { won: 2, lost: 0 });
  assert.deepEqual(stats(4, [event]), { won: 0, lost: 2 });
  for (const n of [3, 4, 5, 6, 7]) {
    const pairs = Array.from({ length: n }, (_, i) => [i * 2, i * 2 + 1]);
    for (const r of schedule({ pairs, format: "mix" }))
      assert.equal(
        new Set([...r.playing.flat(), ...(r.rest ?? [])]).size,
        n * 2,
      );
  }
});

test("Manual teams keep their order and partial draws only pair remaining players", () => {
  const players = Array.from({ length: 6 }, (_, id) => ({ id, side: "Ambos" }));
  const teams = [
    [0, 2],
    [1, 4],
    [5, 3],
  ];
  assert.deepEqual(draw(players, 1, true, teams), teams);
  const mixed = draw(players, 1, true, teams.slice(0, 2));
  assert.deepEqual(mixed.flat().sort(), [0, 1, 2, 3, 4, 5]);
  assert.ok(mixed.some((pair) => pair.includes(3) && pair.includes(5)));
  assert.throws(() =>
    draw(players, 1, true, [
      [0, 1],
      [1, 2],
    ]),
  );
  assert.throws(() => draw(players, 1, true, [[0, 9]]));
});
