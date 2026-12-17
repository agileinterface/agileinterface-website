// hero.js — the motherboard hero.
// Draws circuit traces from the edges of the hero into the pins of the logo chip, measured from the
// real layout so they always land on the chip. Then it keeps the board alive: light pulses run along
// random traces, and a glow follows the mouse. animations.css does the one-time power-on sequence.

const NS = 'http://www.w3.org/2000/svg';
const root = document.documentElement;

/** Small seeded random generator, so the board looks the same on every visit. */
function seeded(seed) {
  let s = seed % 2147483647;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** Position of `el` inside `hero`, ignoring CSS transforms (entrance and scroll animations move things). */
function boxIn(el, hero) {
  let x = 0, y = 0, n = el;
  while (n && n !== hero) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

const pathD = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');

/** Splits the hero title into letters so each one can rise in on its own. */
function splitTitle(hero) {
  const h = hero.querySelector('[data-split]');
  if (!h || h.dataset.done) return;
  const text = h.textContent;
  h.textContent = '';
  let i = 0;
  text.split(' ').forEach((word, w, words) => {
    const wrap = document.createElement('span');
    wrap.style.display = 'inline-block';
    wrap.style.whiteSpace = 'nowrap';
    wrap.setAttribute('aria-hidden', 'true');
    [...word].forEach((c) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.style.setProperty('--i', i++);
      s.textContent = c;
      wrap.appendChild(s);
    });
    h.appendChild(wrap);
    if (w < words.length - 1) { h.appendChild(document.createTextNode(' ')); i++; }
  });
  h.dataset.done = '1';
}

/** Works out every trace for the current hero size. Returns [{ pts, via, stub, bus }]. */
function layout(hero, chip, pinsRow) {
  const W = hero.clientWidth;
  const H = hero.clientHeight;
  const c = boxIn(chip, hero);
  const cx = c.x, cy = c.y, cw = c.w, ch = c.h;
  const r = seeded(20251217);
  const small = W < 720;
  const traces = [];
  const reach = 0; // traces start right at the chip's edge, on a small pad
  /** `n` connection points spread evenly along the middle of a side of length `len`. */
  const pick = (len, n) => Array.from({ length: n }, (_, i) => len * (0.24 + (n === 1 ? 0.26 : 0.52 * i / (n - 1))));

  // Left and right sides: out of the pin, a 45° bend that fans away from the centre, then a long run.
  const sidePins = pick(ch, small ? 3 : 5);
  const perSide = sidePins.length;
  for (const side of [-1, 1]) {
    for (let i = 0; i < perSide; i++) {
      const y = cy + sidePins[i];
      const x0 = side < 0 ? cx - reach : cx + cw + reach;
      const rel = i - (perSide - 1) / 2;
      const out = 18 + r() * 22;
      const dy = rel * (small ? 34 : 30 + r() * 26);
      const x1 = x0 + side * out;
      const x2 = x1 + side * Math.abs(dy);
      const y2 = y + dy;
      const pts = [[x0, y], [x1, y], [x2, y2]];
      const room = side < 0 ? x2 : W - x2;
      if (!small && r() < 0.55 && room > 260) {
        const x3 = x2 + side * room * (0.25 + r() * 0.3);
        const j = (r() < 0.5 ? -1 : 1) * (18 + r() * 34);
        pts.push([x3, y2], [x3 + side * Math.abs(j), y2 + j]);
      }
      const [lx, ly] = pts[pts.length - 1];
      const via = r() < 0.32;
      const left = side < 0 ? lx : W - lx;
      pts.push([via ? lx + side * left * (0.35 + r() * 0.35) : (side < 0 ? -20 : W + 20), ly]);
      traces.push({ pts, via });
    }
  }

  // Top side: up, bend outwards, then straight up off the board.
  const topPins = pick(cw, small ? 3 : 4);
  const perTop = topPins.length;
  for (let i = 0; i < perTop; i++) {
    const x = cx + topPins[i];
    const y0 = cy - reach;
    const rel = i - (perTop - 1) / 2;
    const y1 = y0 - (14 + r() * 14);
    const dx = rel * (small ? 26 : 34 + r() * 26);
    const y2 = Math.max(24, y1 - Math.abs(dx));
    const x2 = x + Math.sign(dx) * (y1 - y2);
    const via = r() < 0.25 && y2 > 120;
    traces.push({ pts: [[x, y0], [x, y1], [x2, y2], [x2, via ? y2 * (0.4 + r() * 0.3) : -20]], via });
  }

  // Bottom side: short legs that end in vias (the text sits below the chip).
  for (const px of pick(cw, small ? 2 : 4)) {
    const x = cx + px;
    const y0 = cy + ch + reach;
    traces.push({ pts: [[x, y0], [x, y0 + 8 + r() * 12]], via: true, stub: true });
  }

  // Filler traces in the lower corners, so the whole board feels populated.
  if (!small) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const y = H * (0.6 + k * 0.085) + r() * 18;
        const x0 = side < 0 ? -20 : W + 20;
        const run = W * (0.06 + r() * 0.12);
        const x1 = side < 0 ? run : W - run;
        const j = (r() < 0.5 ? -1 : 1) * (16 + r() * 26);
        const x2 = x1 + (-side) * Math.abs(j);
        const x3 = x2 + (-side) * W * (0.03 + r() * 0.06);
        traces.push({ pts: [[x0, y], [x1, y], [x2, y + j], [x3, y + j]], via: true, filler: true });
      }
    }
  }

  // The platform "bus": from each edge into the row of platform pins.
  if (pinsRow) {
    const pr = boxIn(pinsRow, hero);
    const y = pr.y + pr.h / 2;
    const a = pr.x - 10, b = pr.x + pr.w + 10;
    if (a > 40) {
      traces.push({ pts: [[-20, y + 40], [a - 70, y + 40], [a - 30, y], [a, y]], bus: true });
      traces.push({ pts: [[W + 20, y + 40], [b + 70, y + 40], [b + 30, y], [b, y]], bus: true });
    }
  }
  return { traces, W, H };
}

/** Types the title: letters appear one at a time with a caret, like someone writing code. */
function typeTitle(hero, onKey) {
  const h = hero.querySelector('[data-split]');
  const chars = h ? [...h.querySelectorAll('.ch')] : [];
  if (!chars.length) return;
  const caret = document.createElement('span');
  caret.className = 'hero__caret';
  caret.setAttribute('aria-hidden', 'true');
  chars[0].before(caret);
  let i = 0;
  const next = () => {
    if (i >= chars.length) {
      caret.classList.add('blink');
      setTimeout(() => caret.remove(), 2600);
      return;
    }
    const c = chars[i++];
    c.classList.add('on');
    c.after(caret);
    onKey?.();
    // human rhythm: a little random, a longer beat at the space between the words
    const atWordEnd = c.parentElement.lastElementChild === caret;
    setTimeout(next, 62 + Math.random() * 58 + (atWordEnd ? 170 : 0));
  };
  setTimeout(next, 1550);
}

export function initHero({ onKey } = {}) {
  const hero = document.querySelector('[data-hero]');
  if (!hero) return;
  const svg = hero.querySelector('[data-board]');
  const hot = hero.querySelector('[data-board-hot]');
  const chip = hero.querySelector('[data-chip]');
  const pinsRow = hero.querySelector('[data-hero-pins]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!svg || !chip) return;

  splitTitle(hero);
  if (root.classList.contains('boot')) typeTitle(hero, onKey);

  let paths = [];   // live (non-stub) trace elements for pulses
  let vias = [];
  let lastW = 0;

  function draw() {
    const { traces, W, H } = layout(hero, chip, pinsRow);
    lastW = W;
    for (const el of [svg, hot]) {
      el.setAttribute('viewBox', `0 0 ${W} ${H}`);
      el.textContent = '';
    }
    paths = [];
    vias = [];
    const r = seeded(7);
    traces.forEach((t) => {
      const d = pathD(t.pts);
      // traces arriving at the chip finish together; fillers and the bus are a little later
      const delay = t.stub ? 0.85 : t.filler ? 0.25 + r() * 0.6 : t.bus ? 0.5 : r() * 0.35;
      for (const el of [svg, hot]) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('class', 'tr');
        p.setAttribute('d', d);
        p.setAttribute('pathLength', '1');
        p.style.setProperty('--d', `${delay.toFixed(2)}s`);
        el.appendChild(p);
        if (el === svg && !t.stub) paths.push({ el: p, t });
        if (!t.filler && !t.bus) {
          const [x, y] = t.pts[0];
          const pad = document.createElementNS(NS, 'circle');
          pad.setAttribute('class', 'pad');
          pad.setAttribute('cx', x.toFixed(1));
          pad.setAttribute('cy', y.toFixed(1));
          pad.setAttribute('r', '2.6');
          pad.style.setProperty('--d', `${delay.toFixed(2)}s`);
          el.appendChild(pad);
        }
        if (t.via) {
          const [x, y] = t.pts[t.pts.length - 1];
          const c = document.createElementNS(NS, 'circle');
          c.setAttribute('class', 'via');
          c.setAttribute('cx', x.toFixed(1));
          c.setAttribute('cy', y.toFixed(1));
          c.setAttribute('r', t.stub ? '3' : '4');
          c.style.setProperty('--d', `${delay.toFixed(2)}s`);
          el.appendChild(c);
          if (el === svg) vias.push({ c, t });
        }
      }
    });
  }

  /* ---- pulses: a short bright dash runs along a random trace ---- */
  let pulseTimer = null;
  let visible = true;
  function pulse() {
    if (!paths.length) return;
    const { el, t } = paths[Math.floor(Math.random() * paths.length)];
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', 'pulse-path');
    p.setAttribute('d', el.getAttribute('d'));
    p.setAttribute('pathLength', '1');
    p.style.strokeDasharray = '0.09 2';
    svg.appendChild(p);
    // chip traces: energy flows out from the chip; filler & bus traces: flows inwards
    const outward = !t.filler && !t.bus;
    const from = outward ? 0.09 : -1;
    const to = outward ? -1 : 0.09;
    const anim = p.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], {
      duration: 1600 + Math.random() * 1400, easing: 'cubic-bezier(.4,0,.2,1)'
    });
    anim.onfinish = () => {
      p.remove();
      const v = vias.find((x) => x.t === t);
      if (v && outward) { v.c.classList.add('is-hit'); requestAnimationFrame(() => setTimeout(() => v.c.classList.remove('is-hit'), 60)); }
    };
  }
  function startPulses() {
    stopPulses();
    if (reduce.matches || !visible || document.hidden) return;
    pulseTimer = setInterval(pulse, 420);
  }
  function stopPulses() { clearInterval(pulseTimer); pulseTimer = null; }

  /* ---- mouse glow (mouse / trackpad only) ---- */
  if (window.matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', (e) => {
      const b = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', `${e.clientX - b.left}px`);
      hero.style.setProperty('--my', `${e.clientY - b.top}px`);
      hero.classList.add('is-hover');
    });
    hero.addEventListener('pointerleave', () => hero.classList.remove('is-hover'));
  }

  /* ---- lifecycle ---- */
  draw();
  document.fonts?.ready.then(() => draw());
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (hero.clientWidth !== lastW) draw(); }, 180);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visible ? startPulses() : stopPulses();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stopPulses() : startPulses()));

  // Power-on is a one-off: after it finishes, switch to the static "booted" state so a resize
  // (which redraws the traces) doesn't replay the drawing animation.
  if (root.classList.contains('boot')) {
    setTimeout(() => { root.classList.replace('boot', 'booted'); }, 4800);
    setTimeout(startPulses, 1800);
  } else {
    startPulses();
  }
}
