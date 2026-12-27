/**
 * The smallest game with the bug this whole skill grew out of: a dormitory, one creature, and a door that opens when
 * the creature is dead. Hit it three times quickly and it dies. Hit it once and hesitate, and it runs away under the bed,
 * where it cannot see you and you cannot reach it. The door stays shut for ever, and the game says nothing.
 *
 *   node scripts/clumsy.mjs examples/bug-under-the-bed.mjs --careful    0 stuck in 73,000 runs: the tests pass, ship it
 *   node scripts/clumsy.mjs examples/bug-under-the-bed.mjs              one run in eight is stuck: what a real player met within minutes
 *   node scripts/clumsy.mjs examples/bug-under-the-bed.mjs --fixed      0 stuck again: with the two rules in unhide()
 *
 * It is also an example of an adapter for scripts/clumsy.mjs.
 */
const FIXED = process.argv.includes('--fixed'),
  BED = { x0: 6, x1: 9, y0: 0, y1: 1.5 },
  inBed = p => p.x > BED.x0 && p.x < BED.x1 && p.y < BED.y1,
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function step(g, i, dt) {
  const { me, bug } = g;
  g.t += dt;
  me.cool -= dt;
  const nx = clamp(me.x + i.mx * 2.6 * dt, 0, 12),
    ny = clamp(me.y + i.my * 2.6 * dt, 0, 6);
  if (!inBed({ x: nx, y: ny })) {
    me.x = nx;
    me.y = ny;
  }
  if (i.hit && me.cool <= 0) {
    me.cool = 0.4;
    if (bug.alive && !inBed(bug) && far(me, bug) < 1.3) {
      bug.hp--;
      bug.stun = 0.7;
      bug.fear = 2.5;
      if (bug.hp <= 0) bug.alive = false;
    }
  }
  if (bug.alive) {
    const d = far(me, bug) || 1,
      sees = !inBed(bug);
    bug.stun -= dt;
    if (bug.stun > 0) {
      /* dazed */
    } else if (bug.fear > 0) {
      bug.fear -= dt;
      const tx = 7.5,
        ty = 0.7,
        l = Math.hypot(tx - bug.x, ty - bug.y) || 1;
      bug.x += ((tx - bug.x) / l) * 3.2 * dt;
      bug.y += ((ty - bug.y) / l) * 3.2 * dt;
    } else if (sees && d > 0.9) {
      bug.x += ((me.x - bug.x) / d) * 1.8 * dt;
      bug.y += ((me.y - bug.y) / d) * 1.8 * dt;
    }
    if (FIXED) unhide(g, dt);
  }
  g.door = !bug.alive;
  if (g.door && far(me, { x: 12, y: 5 }) < 1) g.won = true;
}

// The two rules. One: what nobody has seen for four seconds comes out by itself. Two: what nobody has seen for thirty seconds
// counts as gone. Never apply the second one to a boss: a level that waits for a boss that is "gone" is stuck again.
function unhide(g, dt) {
  const { me, bug } = g;
  bug.unseen = inBed(bug) ? (bug.unseen || 0) + dt : 0;
  if (bug.unseen > 30) bug.alive = false;
  else if (bug.unseen > 4) {
    bug.x = clamp(me.x + 1.6, 0, 12);
    bug.y = clamp(me.y, 2, 6);
    bug.fear = 0;
    bug.unseen = 0;
  }
}

export default {
  create: () => ({ t: 0, me: { x: 1, y: 4, cool: 0 }, bug: { x: 9, y: 4, hp: 3, stun: 0, fear: 0, alive: true }, door: false, won: false }),
  idle: () => ({ mx: 0, my: 0, hit: false }),
  step,
  bot(g) {
    const to = g.door ? { x: 12, y: 5 } : g.bug,
      d = far(g.me, to) || 1,
      close = !g.door && d < 1.1;
    return { mx: close ? 0 : (to.x - g.me.x) / d, my: close ? 0 : (to.y - g.me.y) / d, hit: close };
  },
  where: g => (g.door ? 'door open' : 'fight, ' + g.bug.hp + ' hits left'),
  won: g => g.won,
  look: g =>
    `player ${g.me.x.toFixed(1)},${g.me.y.toFixed(1)}  creature ${g.bug.alive ? 'alive' : 'dead'} at ${g.bug.x.toFixed(1)},${g.bug.y.toFixed(1)}${inBed(g.bug) ? ' UNDER THE BED' : ''}, ${g.bug.hp} hits left, door ${g.door ? 'open' : 'shut'}`,
};
