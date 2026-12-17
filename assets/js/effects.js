// effects.js — scroll and pointer effects.
//  • scroll reveals: [data-reveal] gets .is-in when it scrolls into view;
//    children of [data-stagger] get increasing delays so they cascade in
//  • header: frosted once you scroll, and the link of the section you're in is highlighted
//  • circuit rail: the line down the left fills as you scroll; each section's node lights up
//  • card tilt + spotlight that follows the mouse ([data-tilt], .surface)
//  • the code editor starts typing when it scrolls into view
//  • current year in the footer

const STAGGER_MS = 90;

function reveals() {
  const items = [...document.querySelectorAll('[data-reveal]')];
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    [...group.children].filter((c) => c.hasAttribute('data-reveal'))
      .forEach((c, i) => c.style.setProperty('--delay', `${i * STAGGER_MS}ms`));
  });

  const show = (el) => {
    el.classList.add('is-in');
    // once the entrance is over, hand the transform back to the hover tilt
    const delay = parseFloat(getComputedStyle(el).getPropertyValue('--delay')) || 0;
    setTimeout(() => el.classList.add('is-done'), 1200 + delay);
  };

  if (!('IntersectionObserver' in window)) { items.forEach(show); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
  items.forEach((el) => io.observe(el));
}

/* Menu clicks: scroll to the section and play its entrance again, every time.
   (Plain scrolling still plays each entrance only once.) On desktop every section is one screen
   tall (components.css), so the click lands on the section's top edge, right under the header;
   on smaller screens it lands on the section heading. */
function menuReplay() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fullScreen = window.matchMedia('(min-width: 901px) and (min-height: 600px)');
  let token = 0;

  // calls `done` once the page has reached `top` (or has stopped short of it for a while — e.g. the
  // visitor scrolled themselves — or after 2.5 s at most)
  const whenArrived = (getTop, done) => {
    const mine = ++token;
    let last = -1, still = 0;
    const started = performance.now();
    const check = () => {
      if (mine !== token) return;
      const y = window.scrollY;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const arrived = Math.abs(y - Math.min(getTop(), maxY)) < 2;
      still = y === last ? still + 1 : 0;
      last = y;
      if (arrived || still >= 30 || performance.now() - started > 2500) done(arrived);
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.getAttribute('href').slice(1);
    const sec = id && document.getElementById(id);
    if (!sec || !sec.matches('[data-section]')) return;
    e.preventDefault();

    const target = fullScreen.matches ? sec : (sec.querySelector('.sec-head') || sec);
    // the header shrinks once the page scrolls, so use its scrolled height (--hdr in components.css)
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 68;
    const gap = fullScreen.matches ? headerH : headerH + 18;
    const topNow = () => Math.max(0, target.getBoundingClientRect().top + window.scrollY - gap);
    const top = topNow();
    if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);

    if (reduce.matches) { window.scrollTo(0, top); return; }

    // hide what has already played, then play it again once we arrive
    const played = [...sec.querySelectorAll('.is-in')];
    if (sec.classList.contains('is-in')) played.push(sec);
    // hide it instantly (no fade-out on the way), so it only ever animates *in* when we arrive
    sec.classList.add('is-resetting');
    played.forEach((el) => el.classList.remove('is-in', 'is-done', 'is-settled'));
    void sec.offsetHeight; // apply the hidden state now, without transitions
    sec.classList.remove('is-resetting');
    window.scrollTo({ top, behavior: 'smooth' });
    whenArrived(topNow, (arrived) => {
      // anything that shifted during the scroll (fonts, images) can leave it a few pixels off
      if (arrived || Math.abs(window.scrollY - topNow()) < 40) window.scrollTo({ top: topNow(), behavior: 'instant' });
      played.forEach((el) => {
        el.classList.add('is-in');
        if (el.hasAttribute('data-reveal')) {
          const delay = parseFloat(getComputedStyle(el).getPropertyValue('--delay')) || 0;
          setTimeout(() => el.classList.add('is-done'), 1200 + delay);
        }
        if (el.matches('[data-apps]')) setTimeout(() => el.classList.add('is-settled'), 1300);
      });
      sec.dispatchEvent(new CustomEvent('section:replay'));
    });
  });
}

function scrollEffects(onLight) {
  let first = true; // sections already lit on page load don't chime
  const header = document.querySelector('[data-header]') || document.querySelector('.site-header');
  const rail = document.querySelector('[data-rail]');
  const sections = [...document.querySelectorAll('[data-section]')];
  const links = [...document.querySelectorAll('[data-nav-links] a')];
  let ticking = false;

  function update() {
    ticking = false;
    const vh = window.innerHeight;
    header?.classList.toggle('is-scrolled', window.scrollY > 24);

    if (rail) {
      const r = rail.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.55 - r.top) / r.height));
      rail.style.setProperty('--p', p.toFixed(4));
    }

    let active = null;
    sections.forEach((s) => {
      const top = s.getBoundingClientRect().top;
      if (top < vh * 0.55) {
        if (!s.classList.contains('is-lit') && !first) onLight?.();
        s.classList.add('is-lit');
        active = s.id;
      }
    });
    links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${active}`)));
    first = false;
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}

function pointerEffects() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // spotlight: every .surface tracks the mouse
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.surface');
    if (!el) return;
    const b = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - b.left}px`);
    el.style.setProperty('--my', `${e.clientY - b.top}px`);
  }, { passive: true });

  if (reduce) return;
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const host = el.closest('[data-reveal]');
      if (host && !host.classList.contains('is-done')) return; // let the entrance finish first
      const b = el.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width - 0.5;
      const y = (e.clientY - b.top) / b.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-4px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

function typingEditor() {
  const editor = document.getElementById('build-editor');
  if (!editor) return;
  if (!('IntersectionObserver' in window)) { editor.classList.add('is-typing'); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { editor.classList.add('is-typing'); io.disconnect(); }
  }, { threshold: 0.35 });
  io.observe(editor);
}

export function initEffects({ onLight } = {}) {
  reveals();
  scrollEffects(onLight);
  menuReplay();
  pointerEffects();
  typingEditor();
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
}
