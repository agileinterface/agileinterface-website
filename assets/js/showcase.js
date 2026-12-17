// showcase.js — makes the Products section interactive. render.js builds the HTML; this adds behaviour.
// If it fails, the first product still shows.
//
//   • app picker: a sliding highlight moves to the chosen app; the old app's phones drop away and
//     the new app's phones fly up and fan out (CSS transitions keyed on data-state)
//   • phones (> 640px): centre phone + two tilted neighbours, autoplay with a progress bar,
//     click a phone to bring it to the front, slight 3D tilt that follows the mouse
//   • phones (≤ 640px): native horizontal swipe (scroll-snap); JS keeps the dots/label in sync
// Keep the 640px breakpoint in sync with components.css.

const AUTOPLAY_MS = 4500;
const CAROUSEL_QUERY = '(max-width: 640px)';
const LEAVE_MS = 600;

export function initShowcase() {
  const root = document.querySelector('[data-apps]');
  if (!root) return;

  const stage = root.querySelector('.apps__stage');
  const picker = root.querySelector('[role="tablist"]');
  const indicator = root.querySelector('.apps__indicator');
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const carousel = window.matchMedia(CAROUSEL_QUERY);
  const fine = window.matchMedia('(pointer: fine)');
  const state = panels.map(() => 0);
  const lockUntil = panels.map(() => 0);
  let current = 0;
  let timer = null;
  let inView = false;

  /* ---- 1) a missing image → friendly fallback ---- */
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    img.addEventListener('error', () => {
      if (img.dataset.fallback === 'icon') {
        const tile = document.createElement('div');
        tile.className = `${img.className} ${img.className}--placeholder`;
        tile.setAttribute('aria-hidden', 'true');
        tile.textContent = img.dataset.letter || 'A';
        img.replaceWith(tile);
      } else {
        const ph = document.createElement('span');
        ph.className = 'phone__ph';
        ph.innerHTML = '<b></b><span>Screens coming soon</span>';
        ph.querySelector('b').textContent = img.dataset.letter || 'A';
        img.replaceWith(ph);
      }
    }, { once: true });
  });

  /* ---- helpers ---- */
  const deckOf = (pi) => panels[pi].querySelector('.deck');
  const trackOf = (pi) => panels[pi].querySelector('.deck__track');
  const phonesOf = (pi) => [...panels[pi].querySelectorAll('.phone')];
  // the phones keep cycling, even while the mouse is over them; only reduced motion, a hidden tab
  // or the section being off screen stops them
  const autoplayOn = () => !reduce.matches && !document.hidden && inView;

  function scrollToPhone(pi, i, smooth) {
    const track = trackOf(pi);
    const ph = phonesOf(pi)[i];
    if (!track || !ph || !track.clientWidth) return;
    const left = ph.offsetLeft - (track.clientWidth - ph.offsetWidth) / 2;
    track.scrollTo({ left, behavior: smooth && !reduce.matches ? 'smooth' : 'auto' });
  }

  /* ---- 2) phones: positions, label and progress segments ---- */
  function place(pi) {
    const panel = panels[pi];
    const phones = phonesOf(pi);
    const n = phones.length;
    const act = state[pi];
    phones.forEach((ph, i) => {
      const d = (i - act + n) % n;
      ph.dataset.pos = d === 0 ? 'c' : d === 1 ? 'r' : (d === n - 1 && n > 2) ? 'l' : 'x';
      ph.tabIndex = d === 0 || pi !== current ? -1 : 0;
      ph.setAttribute('aria-current', String(d === 0));
    });
    const label = phones[act]?.getAttribute('aria-label')?.replace('Show screen: ', '') || '';
    const lbl = panel.querySelector('.deck__label');
    if (lbl) lbl.textContent = label ? `// ${label.toLowerCase()}` : '';
    const dots = panel.querySelector('.deck__dots');
    if (dots) {
      // re-rendering restarts the progress-bar animation of the active segment
      dots.innerHTML = n > 1 ? phones.map((_, i) => `<button type="button" data-i="${i}" aria-label="Show screen ${i + 1}" aria-current="${i === act}"></button>`).join('') : '';
    }
  }

  function go(pi, i) {
    state[pi] = i;
    place(pi);
    if (carousel.matches) {
      lockUntil[pi] = Date.now() + 900;
      scrollToPhone(pi, i, true);
    }
  }

  /* ---- 3) autoplay with a visible progress bar ---- */
  function schedule() {
    clearTimeout(timer);
    panels.forEach((_, pi) => {
      const deck = deckOf(pi);
      deck.style.setProperty('--autoplay', `${AUTOPLAY_MS}ms`);
      deck.classList.toggle('is-playing', pi === current && autoplayOn());
    });
    if (!autoplayOn()) return;
    timer = setTimeout(() => {
      const n = phonesOf(current).length;
      if (n > 1) go(current, (state[current] + 1) % n);
      schedule();
    }, AUTOPLAY_MS);
  }
  function restart() { place(current); schedule(); }

  panels.forEach((panel, pi) => {
    place(pi);
    const deck = deckOf(pi);
    const track = trackOf(pi);

    deck?.addEventListener('click', (e) => {
      const t = e.target.closest('.phone, .deck__dots button');
      if (!t) return;
      go(pi, Number(t.dataset.i));
      schedule();
    });

    deck?.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!k) return;
      const n = phonesOf(pi).length;
      if (n < 2) return;
      e.preventDefault();
      go(pi, (state[pi] + k + n) % n);
      schedule();
    });

    track?.addEventListener('scroll', () => {
      if (!carousel.matches || Date.now() < lockUntil[pi]) return;
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      phonesOf(pi).forEach((ph, i) => {
        const d = Math.abs(ph.offsetLeft + ph.offsetWidth / 2 - mid);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      if (best !== state[pi]) { state[pi] = best; place(pi); }
    }, { passive: true });
  });

  /* ---- 4) app picker ---- */
  function moveIndicator(animate = true) {
    const t = tabs[current];
    if (!indicator || !t) return;
    if (!animate) indicator.style.transition = 'none';
    indicator.style.width = `${t.offsetWidth}px`;
    indicator.style.transform = `translateX(${t.offsetLeft}px)`;
    if (!animate) { indicator.offsetWidth; indicator.style.transition = ''; }
    const list = t.parentElement;
    if (list && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: t.offsetLeft - (list.clientWidth - t.offsetWidth) / 2, behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  }

  function select(i, focus) {
    if (i === current) { if (focus) tabs[i].focus({ preventScroll: true }); return; }
    const prev = current;
    current = i;
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    moveIndicator();

    const old = panels[prev];
    old.dataset.state = 'leave';
    old.inert = true;
    setTimeout(() => { if (old.dataset.state === 'leave') old.dataset.state = 'idle'; }, LEAVE_MS);

    const next = panels[i];
    next.inert = false;
    state[i] = 0;
    place(i);
    root.classList.remove('is-settled');
    // let the browser paint the "waiting below" state first, so the phones animate up
    requestAnimationFrame(() => requestAnimationFrame(() => {
      next.dataset.state = 'active';
      setTimeout(() => root.classList.add('is-settled'), 1200);
    }));
    if (next.dataset.accent) stage.style.setProperty('--app-accent', next.dataset.accent);
    if (carousel.matches) requestAnimationFrame(() => scrollToPhone(i, 0, false));
    if (focus) tabs[i].focus({ preventScroll: true });
    schedule();
  }
  tabs.forEach((t, i) => t.addEventListener('click', () => select(i, false)));
  picker.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); select((current + k + tabs.length) % tabs.length, true); }
    if (e.key === 'Home') { e.preventDefault(); select(0, true); }
    if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
  });
  moveIndicator(false);
  document.fonts?.ready.then(() => moveIndicator(false));
  window.addEventListener('resize', () => moveIndicator(false));

  /* ---- 5) a swipe on a phone restarts the timer, so autoplay never fights the visitor's thumb ---- */
  stage.addEventListener('touchstart', schedule, { passive: true });
  document.addEventListener('visibilitychange', schedule);

  /* ---- 6) 3D tilt: the phone fan leans towards the mouse ---- */
  stage.addEventListener('pointermove', (e) => {
    if (!fine.matches || carousel.matches || reduce.matches) return;
    const b = stage.getBoundingClientRect();
    const track = trackOf(current);
    track.style.setProperty('--tx', (((e.clientX - b.left) / b.width) - 0.5).toFixed(3));
    track.style.setProperty('--ty', (((e.clientY - b.top) / b.height) - 0.5).toFixed(3));
  });
  stage.addEventListener('pointerleave', () => {
    panels.forEach((_, pi) => { trackOf(pi).style.setProperty('--tx', 0); trackOf(pi).style.setProperty('--ty', 0); });
  });

  /* ---- 7) entrance when the section scrolls into view ---- */
  const enter = () => {
    if (root.classList.contains('is-in')) return;
    root.classList.add('is-in');
    setTimeout(() => root.classList.add('is-settled'), 1300);
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        inView = e.isIntersecting;
        if (inView) enter();
        schedule();
      });
    }, { threshold: 0.25 }).observe(stage);
  } else {
    inView = true;
    enter();
  }

  /* ---- 8) crossing the 640px line: re-sync ---- */
  carousel.addEventListener('change', () => {
    panels.forEach((_, pi) => { place(pi); if (carousel.matches) scrollToPhone(pi, state[pi], false); });
    schedule();
  });

  schedule();
}
