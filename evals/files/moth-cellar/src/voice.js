// The old man at the top of the stairs says something when a door opens
const KEY = 'sk_EXAMPLE_not_a_real_key_7f3c9a1e5b2d4860';
const SAY = ['Good. One more room.', 'You are nearly out.', 'I can see your light from here!'];

/** Speaks line n. Silently does nothing without a connection. */
export async function speak(n) {
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb', {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: SAY[n] || SAY[2] }),
    });
    if (r.ok) new Audio(URL.createObjectURL(await r.blob())).play();
  } catch {
    /* offline */
  }
}
