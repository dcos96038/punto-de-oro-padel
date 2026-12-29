import { capacity } from "./turns.js";
import { randomInt } from "node:crypto";
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function draw(players, courts, extraPair = false, fixed = []) {
  if (players.length !== capacity({ courts, extraPair }))
    throw Error("Faltan jugadores para completar las canchas.");
  const assigned = new Set(fixed.flat());
  if (
    assigned.size !== fixed.length * 2 ||
    players.filter((p) => assigned.has(p.id)).length !== assigned.size
  )
    throw Error("Parejas inválidas.");
  const pool = shuffle(players.filter((p) => !assigned.has(p.id)));
  const side = (s) => pool.filter((p) => p.side === s).map((p) => p.id);
  const drive = side("Drive"),
    back = side("Revés"),
    both = side("Ambos");
  const pairs = [];
  while (drive.length && back.length) pairs.push([drive.pop(), back.pop()]);
  const rest = [...drive, ...back];
  while (rest.length && both.length) pairs.push([rest.pop(), both.pop()]);
  rest.push(...both);
  while (rest.length) pairs.push(rest.splice(0, 2));
  return pairs.length ? shuffle([...fixed, ...pairs]) : [...fixed];
}
