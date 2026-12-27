import { Game } from './game.js';
import * as sound from './sound.js';
import { speak } from './voice.js';

const $ = id => document.getElementById(id),
  view = $('view'),
  g = view.getContext('2d'),
  cover = $('cover'),
  keys = new Set(),
  touch = { mx: 0, my: 0, swing: false };
let game = null,
  mode = 'cover',
  last = 0,
  toastT = 0,
  sparks = [];
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
sound.boot();

const says = {
  room: d => {
    toast(d.name);
  },
  door: () => {
    toast('The door is open!');
    sound.play('door');
    speak(game.n);
  },
  swing: () => sound.play('swing'),
  hit: d => {
    sound.play(d.dead ? 'dead' : 'hit', d.pan);
    for (let i = 0; i < 12; i++) sparks.push({ x: d.x, y: d.y, vx: Math.random() * 4 - 2, vy: Math.random() * 4 - 2, t: 0.5 });
  },
  won: d => {
    mode = 'end';
    cover.querySelector('h1').textContent = 'You are out!';
    cover.querySelector('p').textContent = `${d.caught} moths in ${d.time.toFixed(0)} seconds.`;
    $('start').textContent = 'Again';
    cover.style.display = '';
  },
};
function begin() {
  game = new Game((n, d) => says[n]?.(d));
  mode = 'play';
  cover.style.display = 'none';
}
function toast(t) {
  $('toast').textContent = t;
  $('toast').classList.add('on');
  toastT = 2.2;
}

addEventListener('keydown', e => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyM') sound.toggle();
  if (e.code === 'KeyP') pause();
  if (e.code === 'Space') e.preventDefault();
  if (mode !== 'play' && e.code === 'Enter') begin();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
$('start').addEventListener('click', begin);
function pause() {
  if (mode === 'play') {
    mode = 'pause';
    toast('Paused');
  } else if (mode === 'pause') mode = 'play';
}
const zone = $('thumb'),
  knob = zone.firstElementChild;
zone.addEventListener('pointerdown', e => zone.setPointerCapture(e.pointerId));
zone.addEventListener('pointermove', e => {
  if (!zone.hasPointerCapture(e.pointerId)) return;
  const b = zone.getBoundingClientRect(),
    x = (e.clientX - b.left - 60) / 50,
    y = (e.clientY - b.top - 60) / 50,
    l = Math.max(1, Math.hypot(x, y));
  touch.mx = x / l;
  touch.my = y / l;
  knob.style.transform = `translate(${touch.mx * 36}px, ${touch.my * 36}px)`;
});
for (const n of ['pointerup', 'pointercancel'])
  zone.addEventListener(n, () => {
    touch.mx = touch.my = 0;
    knob.style.transform = '';
  });
$('swing').addEventListener('pointerdown', () => {
  touch.swing = true;
});
$('swing').addEventListener('pointerup', () => {
  touch.swing = false;
});

let was = {};
const pad = () => {
  const p = [...navigator.getGamepads()].find(Boolean);
  if (!p) return null;
  const b = i => p.buttons[i]?.pressed,
    now = { a: b(0), b: b(1), y: b(3), start: b(9), any: p.buttons.some(x => x.pressed) },
    edge = n => now[n] && !was[n],
    r = { ...now, startEdge: edge('start'), mx: Math.abs(p.axes[0]) > 0.2 ? p.axes[0] : 0, my: Math.abs(p.axes[1]) > 0.2 ? p.axes[1] : 0 };
  was = now;
  return r;
};
function read(p) {
  const k = (...c) => c.some(x => keys.has(x)),
    i = {
      mx: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') || p?.mx || touch.mx,
      my: k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') || p?.my || touch.my,
      run: k('ShiftLeft', 'ShiftRight') || !!p?.b,
      swing: k('Space') || !!p?.a || touch.swing,
      guide: k('KeyQ') || !!p?.y,
    };
  return i;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  const p = pad();
  if (p?.startEdge && mode !== 'cover' && mode !== 'end') pause();
  if ((mode === 'cover' || mode === 'end') && p?.any) begin();
  if (mode === 'play') game.step(read(p), dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  draw(dt);
  requestAnimationFrame(frame);
}
function draw(dt) {
  const w = (view.width = innerWidth * devicePixelRatio),
    h = (view.height = innerHeight * devicePixelRatio);
  g.fillStyle = '#0b0a10';
  g.fillRect(0, 0, w, h);
  if (!game) return;
  const R = game.room,
    s = Math.min(w / (R.w + 1), h / (R.h + 1)),
    H = game.hero;
  g.save();
  g.translate((w - R.w * s) / 2, (h - R.h * s) / 2);
  g.scale(s, s);
  const light = g.createRadialGradient(H.x, H.y, 0.3, H.x, H.y, 7);
  light.addColorStop(0, '#6a5230');
  light.addColorStop(1, '#17141c');
  g.fillStyle = light;
  g.fillRect(0, 0, R.w, R.h);
  g.fillStyle = '#2b2018';
  g.strokeStyle = '#4a3624';
  g.lineWidth = 0.06;
  for (const [x, y, a, b] of R.crates) {
    g.fillRect(x, y, a, b);
    g.strokeRect(x, y, a, b);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + a, y + b);
    g.stroke();
  }
  const [dx, dy] = R.door;
  g.fillStyle = game.open ? '#ffcf7a' : '#3a2c22';
  g.fillRect(dx, dy - 0.9, 0.6, 1.8);
  for (const m of game.moths) {
    const f = Math.abs(Math.sin(m.flap)) * 0.28 + 0.08;
    g.fillStyle = '#c9b8d8';
    g.beginPath();
    g.ellipse(m.x - f, m.y, f, 0.16, 0.4, 0, 7);
    g.ellipse(m.x + f, m.y, f, 0.16, -0.4, 0, 7);
    g.fill();
  }
  sparks = sparks.filter(p => (p.t -= dt) > 0);
  g.fillStyle = '#ffe9b8';
  for (const p of sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    g.globalAlpha = p.t * 2;
    g.fillRect(p.x, p.y, 0.07, 0.07);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#ffcf7a';
  g.beginPath();
  g.arc(H.x, H.y, 0.3, 0, 7);
  g.fill();
  if (H.cool > 0.2) {
    g.strokeStyle = '#fff6';
    g.lineWidth = 0.12;
    g.beginPath();
    g.arc(H.x, H.y, 1.1, H.face - 1, H.face + 1);
    g.stroke();
  }
  g.restore();
  $('goal').textContent = game.open ? 'Go through the door' : `${game.moths.length + game.late.length} left`;
}
requestAnimationFrame(frame);
