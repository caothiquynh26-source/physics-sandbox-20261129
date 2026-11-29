// TumbleWorks — tiny synthesised sound effects (WebAudio, no files).
// Sounds are created on first user gesture; before that the context stays
// suspended so the game never fights the browser's autoplay policy.

let ctx = null;
let enabled = true;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSoundEnabled(on) {
  enabled = on;
}

function blip(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac || !enabled) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noise(dur, gain, cutoff) {
  const ac = audio();
  if (!ac || !enabled) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

// Drain the game's queued sound events once per frame.
export function playEvents(events) {
  for (const e of events) {
    if (e.type === 'place') blip(520, 0.08, 'triangle', 0.12, 700);
    else if (e.type === 'thud') noise(0.09, Math.min(0.2, e.v * 0.015), 300);
    else if (e.type === 'boom') {
      noise(0.5, 0.5, 900);
      blip(90, 0.4, 'sine', 0.4, 40);
    } else if (e.type === 'fuse') blip(1200, 0.1, 'square', 0.06, 900);
    else if (e.type === 'fling') blip(300, 0.15, 'sine', 0.15, 900);
    else if (e.type === 'roll') blip(200, 0.2, 'sine', 0.1, 320);
    else if (e.type === 'deny') blip(140, 0.12, 'square', 0.08, 110);
    else if (e.type === 'win') {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.18), i * 110));
    }
  }
  events.length = 0;
}
