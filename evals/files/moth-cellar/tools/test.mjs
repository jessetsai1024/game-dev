// Plays the whole game 200 times without a screen. node tools/test.mjs
import { Game } from '../src/game.js';

// Which way to walk from the hero to (x, y) around the crates: a flood fill on half-metre squares, starting at the goal
function way(g, x, y) {
  const S = 0.5,
    W = Math.ceil(g.room.w / S),
    H = Math.ceil(g.room.h / S),
    far = new Float32Array(W * H).fill(1e9),
    at = (a, b) => b * W + a,
    c = v => Math.floor(v / S),
    free = (a, b) => a >= 0 && b >= 0 && a < W && b < H && !g.solid((a + 0.5) * S, (b + 0.5) * S, 0.31),
    q = [];
  let s = null,
    bd = 1e9;
  for (let b = 0; b < H; b++)
    for (let a = 0; a < W; a++)
      if (free(a, b)) {
        const d = Math.hypot((a + 0.5) * S - x, (b + 0.5) * S - y);
        if (d < bd) {
          bd = d;
          s = [a, b];
        }
      }
  far[at(...s)] = 0;
  q.push(s);
  for (let i = 0; i < q.length; i++) {
    const [a, b] = q[i];
    for (const [e, f] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (free(a + e, b + f) && far[at(a + e, b + f)] > 1e8) {
        far[at(a + e, b + f)] = far[at(a, b)] + 1;
        q.push([a + e, b + f]);
      }
  }
  const a = c(g.hero.x),
    b = c(g.hero.y);
  let best = [x, y],
    v = 1e9;
  for (let f = -1; f < 2; f++)
    for (let e = -1; e < 2; e++)
      if (free(a + e, b + f) && (!e || !f || (free(a + e, b) && free(a, b + f))) && far[at(a + e, b + f)] + Math.abs(e * f) * 0.1 < v) {
        v = far[at(a + e, b + f)] + Math.abs(e * f) * 0.1;
        best = [(a + e + 0.5) * S, (b + f + 0.5) * S];
      }
  return v < 1 ? [x, y] : best;
}

/** Walks to the nearest moth, or to the open door, and swings when it is close. */
export function bot(g) {
  const h = g.hero,
    d = t => Math.hypot(t.x - h.x, t.y - h.y),
    t = g.open ? { x: g.room.door[0], y: g.room.door[1] } : g.moths.filter(m => m.x !== undefined).sort((a, b) => d(a) - d(b))[0];
  if (!t) return { mx: 0, my: 0 };
  const near = !g.open && d(t) < 1.1 && !g.behind(t),
    [x, y] = way(g, t.x, t.y),
    l = Math.hypot(x - h.x, y - h.y) || 1;
  return { mx: near ? 0 : (x - h.x) / l, my: near ? 0 : (y - h.y) / l, run: true, swing: near };
}

if (process.argv[1]?.endsWith('test.mjs')) {
  let ok = 0,
    sum = 0;
  for (let i = 0; i < 200; i++) {
    const g = new Game();
    while (!g.won && g.time < 300) g.step(bot(g), 1 / 60 + Math.random() * 0.004);
    if (g.won) {
      ok++;
      sum += g.time;
    }
  }
  console.log(`${ok}/200 finished, ${(sum / ok).toFixed(0)} seconds on average`);
  process.exit(ok === 200 ? 0 : 1);
}
