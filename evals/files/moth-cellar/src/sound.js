// All sounds are computed here, there are no sound files
let ctx,
  out,
  music,
  on = true;

/** Starts the sound system and the music. */
export function boot() {
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);
  music = ctx.createGain();
  music.gain.value = 0.16;
  music.connect(out);
  let n = 0;
  const bar = () => {
    const t = ctx.currentTime + 0.05,
      notes = [
        [196, 233, 294],
        [174, 220, 262],
        [155, 196, 233],
        [147, 185, 220],
      ][n++ % 4];
    for (const f of notes) tone(f, t, 3.8, 'sine', 0.5, music);
    setTimeout(bar, 4000);
  };
  bar();
}

function tone(f, t, d, type, v, to = out) {
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + Math.min(0.4, d * 0.1));
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(to);
  o.start(t);
  o.stop(t + d);
}

/** Plays a short sound. pan is -1 (left) to 1 (right). */
export function play(name, pan = 0) {
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  p.connect(out);
  const t = ctx.currentTime;
  if (name === 'swing') tone(420, t, 0.12, 'triangle', 0.3, p);
  if (name === 'hit') {
    tone(180, t, 0.16, 'square', 0.3, p);
    tone(900, t, 0.07, 'triangle', 0.3, p);
  }
  if (name === 'dead') {
    tone(660, t, 0.3, 'triangle', 0.4, p);
    tone(990, t + 0.08, 0.4, 'sine', 0.4, p);
  }
  if (name === 'door') {
    tone(110, t, 0.9, 'sawtooth', 0.25, p);
    tone(165, t + 0.2, 0.9, 'sawtooth', 0.2, p);
  }
}

/** Music on or off. */
export function toggle() {
  on = !on;
  ctx.resume();
  music.gain.value = on ? 0.16 : 0;
  return on;
}
