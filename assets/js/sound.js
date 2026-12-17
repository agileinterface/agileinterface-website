// sound.js — small interface sounds, made live with the Web Audio API (no audio files to download).
//   type()   a soft key click, for typing animations
//   hover()  a very quiet tick when the mouse enters a card or button
//   click()  a short two-note blip for buttons and tabs
//   light()  a gentle chime when a section's light switches on while scrolling
// Sound is ON by default; only the speaker button in the header turns it off (saved in
// localStorage, "ai-sound"). The audio engine starts as the page loads, so wherever the browser
// allows it, every sound plays from the first second — the title's typing included. Browsers that
// block sound until the visitor clicks, taps or presses a key (most do, for sites you haven't
// used much) let it start at that first gesture instead; no website can get around that rule.

const KEY = 'ai-sound';
let ctx = null;
let master = null;
let noise = null;
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* storage blocked: keep default */ }

/** Creates the audio graph (once) and asks the browser to start it. */
function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    // one short buffer of white noise, reused by every key click
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  }
  if (ctx.state === 'suspended') ctx.resume().then(onReady, () => {});
  else onReady();
}
// Browsers only allow sound after a real click, tap or key press on the page (moving the mouse or
// scrolling doesn't count). Listen to every kind, so the very first one switches sound on.
const GESTURES = ['pointerdown', 'mousedown', 'pointerup', 'touchend', 'click', 'keydown'];
GESTURES.forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));

let readyHooks = [];
let unlockedAt = -1e9;

// start right away: if the browser already allows sound here, nothing has to wait for a click
if (enabled) {
  try {
    unlock();
    ctx?.addEventListener?.('statechange', onReady);
  } catch { /* the browser said no for now: the first gesture will start it */ }
}
function onReady() {
  if (!ctx || ctx.state !== 'running') return;
  if (readyHooks.length) unlockedAt = performance.now();
  GESTURES.forEach((ev) => window.removeEventListener(ev, unlock, { capture: true }));
  readyHooks.forEach((fn) => fn());
  readyHooks = [];
}

const ready = () => enabled && ctx && ctx.state === 'running';

/** One enveloped oscillator note. */
function tone(freq, { type = 'sine', at = 0, dur = 0.12, vol = 0.1, to = null } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let lastType = 0;
export function type() {
  if (!ready()) return;
  const now = ctx.currentTime;
  if (now - lastType < 0.018) return; // very fast typing would just buzz
  lastType = now;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.5;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2200 + Math.random() * 1600;
  bp.Q.value = 1.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.32, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  src.connect(bp).connect(g).connect(master);
  src.start(now);
  tone(140 + Math.random() * 40, { type: 'triangle', dur: 0.03, vol: 0.05 }); // the key "thock"
}

let lastHover = 0;
export function hover() {
  if (!ready()) return;
  if (ctx.currentTime - lastHover < 0.06) return;
  lastHover = ctx.currentTime;
  tone(2400, { dur: 0.05, vol: 0.022, to: 2900 });
}

export function click() {
  if (enabled && ctx && ctx.state !== 'running') { ctx.resume().then(() => ready() && click(), () => {}); return; }
  if (!ready()) return;
  tone(660, { type: 'triangle', dur: 0.08, vol: 0.09 });
  tone(990, { type: 'triangle', at: 0.055, dur: 0.11, vol: 0.07 });
}

export function light() {
  if (!ready()) return;
  tone(1046.5, { dur: 0.9, vol: 0.045 });
  tone(1568, { at: 0.07, dur: 1.1, vol: 0.03 });
  tone(523.25, { type: 'triangle', dur: 0.35, vol: 0.03 });
}

export const isOn = () => enabled;

/** Wires the header speaker button and hover/click sounds across the page. */
export function initSound() {
  const btn = document.querySelector('[data-sound-toggle]');
  const sync = () => {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(enabled));
    btn.setAttribute('aria-label', enabled ? 'Mute sound effects' : 'Turn sound effects on');
    btn.classList.toggle('is-muted', !enabled);
  };
  sync();
  // remember when sound first became available, so a first click on the speaker doesn't mute it
  if (!(ctx && ctx.state === 'running')) readyHooks.push(() => {});
  btn?.addEventListener('click', () => {
    // the visitor's first click was on the speaker to *get* sound: keep it on, don't mute
    if (enabled && performance.now() - unlockedAt < 1500) { click(); return; }
    enabled = !enabled;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* ignore */ }
    sync();
    unlock();
    if (enabled) click();
  });

  // hover: cards and buttons; click: anything clickable
  const HOVER = '.surface, .btn, .icon-btn, .phone, .apps__tab, .cmd, .founder, .step__card, [data-nav-links] a, .deck__dots button';
  const CLICK = 'a, button, [role="tab"]';
  if (window.matchMedia('(pointer: fine)').matches) {
    document.addEventListener('pointerover', (e) => {
      const el = e.target.closest?.(HOVER);
      if (el && !el.contains(e.relatedTarget)) hover();
    });
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.(CLICK);
    if (!el || el === btn || el.closest('[data-terminal-cmds]')) return; // terminal commands make typing sounds instead
    click();
  });
}
