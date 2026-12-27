// The rules of the game. No drawing, no sound: those listen to `emit`. Everything is in metres and seconds.

/** Three rooms, one after the other. crates: [x, y, width, height]. moths: where they sit. late: [seconds, x, y], moths that arrive while you play. */
export const ROOMS = [
  {
    name: 'The stairs',
    w: 14,
    h: 9,
    start: [1.5, 4.5],
    door: [13.4, 4.5],
    crates: [[5, 2, 1.6, 1.6]],
    moths: [
      [9, 3],
      [10, 6],
    ],
    late: [],
  },
  {
    name: 'The coal room',
    w: 16,
    h: 10,
    start: [1.5, 5],
    door: [15.4, 5],
    crates: [
      [7, 1.2, 1.2, 3],
      [9.4, 1.2, 1.2, 3],
      [8.2, 1.2, 1.2, 0.9],
      [8.2, 3.7, 1.2, 0.5],
      [4, 7, 2, 1.4],
    ],
    moths: [
      [8, 6],
      [11, 5],
      [12, 7],
    ],
    late: [],
  },
  {
    name: 'The wine room',
    w: 18,
    h: 11,
    start: [1.5, 5.5],
    door: [17.4, 5.5],
    crates: [
      [6, 2, 1.2, 4],
      [11, 5, 1.2, 4],
      [3, 8.6, 3, 1],
    ],
    moths: [
      [8, 3],
      [9, 8],
      [14, 4],
    ],
    late: [
      [6, 13, 9],
      [9, 8.5, 2],
      [12, 14.5, 8],
    ],
  },
];
const WALK = 3,
  RUN = 4.8,
  REACH = 1.25,
  SWING = 0.38;
const len = Math.hypot,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.time = 0;
    this.caught = 0;
    this.won = false;
    this.enter(0);
  }

  /** Goes into room n. */
  enter(n) {
    const r = (this.room = ROOMS[n]);
    this.n = n;
    this.age = 0;
    this.open = false;
    this.hero = { x: r.start[0], y: r.start[1], face: 0, cool: 0 };
    this.moths = r.moths.map(([x, y]) => ({ x, y, vx: 0, vy: 0, hp: 3, scare: 0, daze: 0, flap: x * 7 }));
    this.late = r.late.slice();
    this.emit('room', { name: r.name });
  }

  solid(x, y, r = 0.3) {
    const R = this.room;
    if (x < r || y < r || x > R.w - r || y > R.h - r) return true;
    return R.crates.some(([a, b, w, h]) => x > a - r && x < a + w + r && y > b - r && y < b + h + r);
  }

  /** One step. input: { mx, my from -1 to 1, run, swing, guide } */
  step(input, dt) {
    const h = this.hero;
    this.time += dt;
    this.age += dt;
    h.cool -= dt;
    const l = len(input.mx, input.my),
      k = l > 1 ? 1 / l : 1,
      v = input.run ? RUN : WALK,
      nx = h.x + input.mx * k * v * dt,
      ny = h.y + input.my * k * v * dt;
    if (!this.solid(nx, h.y)) h.x = nx;
    if (!this.solid(h.x, ny)) h.y = ny;
    if (l > 0.2) h.face = Math.atan2(input.my, input.mx);
    while (this.late.length && this.age > this.late[0][0]) {
      const [, x, y] = this.late.shift(),
        m = { home: { x, y }, hp: 3, scare: 0, daze: 0, flap: 0 };
      this.moths.push(m);
      this.emit('arrive', m);
    }
    if (input.swing && h.cool <= 0) {
      h.cool = SWING;
      this.emit('swing', h);
      this.net();
    }
    for (const m of this.moths) this.fly(m, dt);
    this.moths = this.moths.filter(m => m.hp > 0);
    if (!this.open && !this.moths.length && !this.late.length) {
      this.open = true;
      this.emit('door', {});
    }
    const [dx, dy] = this.room.door;
    if (this.open && len(h.x - dx, h.y - dy) < 0.9) this.n + 1 < ROOMS.length ? this.enter(this.n + 1) : this.finish();
  }

  // The net hits everything within reach that is not on the other side of a crate
  net() {
    const h = this.hero;
    for (const m of this.moths) {
      const d = len(m.x - h.x, m.y - h.y);
      if (d > REACH || this.behind(m)) continue;
      m.hp--;
      m.daze = 0.5;
      m.scare = 2.4;
      this.emit('hit', { x: m.x, y: m.y, pan: clamp((m.x - h.x) / 6, -1, 1), dead: m.hp <= 0 });
      if (m.hp <= 0) this.caught++;
    }
  }
  behind(m) {
    const h = this.hero;
    for (let i = 1; i < 8; i++) {
      const u = i / 8,
        x = h.x + (m.x - h.x) * u,
        y = h.y + (m.y - h.y) * u;
      if (this.room.crates.some(([a, b, w, k]) => x > a && x < a + w && y > b && y < b + k)) return true;
    }
    return false;
  }

  // A moth flutters towards your light. Hurt, it looks for the darkest corner: between or behind the crates
  fly(m, dt) {
    if (m.x === undefined) {
      m.x = m.home.x;
      m.y = m.home.y;
      m.vx = m.vy = 0;
    }
    m.flap += dt * 18;
    m.daze -= dt;
    if (m.daze > 0) return;
    const h = this.hero;
    let tx = h.x,
      ty = h.y,
      v = 1.5;
    if (m.scare > 0) {
      m.scare -= dt;
      v = 3.4;
      let best = 1e9;
      for (const [a, b, w, k] of this.room.crates) {
        const x = a + w + 0.35,
          y = b + k * 0.5,
          d = len(x - m.x, y - m.y) - len(x - h.x, y - h.y) * 0.6;
        if (d < best) {
          best = d;
          tx = x;
          ty = y;
        }
      }
    } else if (this.behind(m)) return; // no light here, it sits still
    const d = len(tx - m.x, ty - m.y) || 1;
    if (d < 0.5 && m.scare <= 0) return;
    m.vx = ((tx - m.x) / d) * v + Math.sin(m.flap * 0.31) * 0.8;
    m.vy = ((ty - m.y) / d) * v + Math.cos(m.flap * 0.27) * 0.8;
    m.x = clamp(m.x + m.vx * dt, 0.3, this.room.w - 0.3);
    m.y = clamp(m.y + m.vy * dt, 0.3, this.room.h - 0.3);
  }
  finish() {
    this.won = true;
    this.emit('won', { time: this.time, caught: this.caught });
  }
}
