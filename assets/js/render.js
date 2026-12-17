// render.js — turns site-data.json into HTML.
// Every value from the JSON goes through esc() (text) or safeUrl()/safeAsset() (links, images)
// so a typo or stray "<" in the JSON can never break the page or inject code.

/* ---------------- helpers ---------------- */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/** Allow only web links, email/phone links, in-page anchors and local pages. */
export function safeUrl(url) {
  const u = String(url ?? '').trim();
  if (!u) return '';
  return /^(https?:\/\/|mailto:|tel:|#|\.\/|\/|[\w-]+\.html)/i.test(u) ? u : '';
}

/** Allow only local image paths like assets/img/products/app.png */
function safeAsset(path) {
  const p = String(path ?? '').trim();
  return /^[\w./-]+\.(png|jpe?g|webp|svg|avif)$/i.test(p) && !p.includes('..') ? p : '';
}

const isExternal = (u) => /^https?:\/\//i.test(u);
const linkAttrs = (u) => (isExternal(u) ? ' target="_blank" rel="noopener"' : '');
const slots = (name) => document.querySelectorAll(`[data-slot="${name}"]`);
const fill = (name, html) => slots(name).forEach((el) => { el.innerHTML = html; });
const onHomePage = () => Boolean(document.getElementById('top'));

const ICONS = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  android: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18.5h2"/></svg>',
  ios: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3.5"/><path d="M10.5 5h3"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  web: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>',
  devices: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="13" height="10" rx="1.5"/><path d="M6 19h6M9 15v4"/><rect x="16.5" y="8" width="5" height="11" rx="1.2"/></svg>',
  design: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z"/><path d="M14 7l3 3"/></svg>',
  growth: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3V9.75zM9.5 9.75h3.8v1.6h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-4.9c0-1.17-.02-2.68-1.63-2.68-1.64 0-1.89 1.28-1.89 2.6V21h-4V9.75z"/></svg>',
  github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>',
  mark: '<svg viewBox="0 0 100 100" width="30" height="30" aria-hidden="true"><polyline class="mark-peak" points="16,84 50,16 84,84"/><rect class="mark-cursor" x="38" y="60" width="24" height="11"/></svg>'
};

const STATUS = {
  'live': 'live',
  'in-development': 'in development',
  'coming-soon': 'coming soon'
};

/* ---------------- sections ---------------- */
function renderHero(hero = {}) {
  slots('hero-tagline').forEach((el) => { if (hero.tagline) el.textContent = hero.tagline; });
}

function renderTicker(t = {}) {
  const words = t.words || [];
  const symbols = t.symbols?.length ? t.symbols : ['/'];
  const secondary = t.secondary || [];
  if (!words.length && !secondary.length) return;
  const rowA = words.map((w, i) => `<span>${esc(w)}</span><span class="sym">${esc(symbols[i % symbols.length])}</span>`).join('');
  const rowB = secondary.map((w) => `<span>${esc(w)}</span><span>/</span>`).join('');
  // Each row = 4 copies, the animation moves it by half → seamless loop on wide screens
  const loop = (s) => s + s + s + s;
  fill('ticker', `<div class="ticker__row">${loop(rowA)}</div><div class="ticker__row ticker__row--alt">${loop(rowB)}</div>`);
}

// Service icons: two-tone, drawn on a 48-unit grid for the glossy blue tiles in "What we do".
// .s = soft white fill + white outline, .w = solid white, .b = brand-blue cut-out, .l = white line.
const SERVICE_ICONS = {
  // laptop with code, a phone in front: one codebase, every device
  devices: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<rect class="s" x="4" y="8" width="31" height="21" rx="3.5"/>' +
    '<path class="l" d="M2.5 34h30"/>' +
    '<path class="l" d="M13.5 15l-4 3.8 4 3.8M20.5 15l4 3.8-4 3.8"/>' +
    '<rect class="w" x="27.5" y="15" width="16" height="28" rx="4"/>' +
    '<rect class="b" x="30" y="19.5" width="11" height="19" rx="1.6"/>' +
    '<path class="bl" d="M33.5 17.4h4"/>' +
    '<path class="wl" d="M32.5 24.5h6M32.5 28.5h4"/>' +
    '<rect class="w" x="32.5" y="32" width="6" height="3.5" rx="1"/>' +
    '</svg>',
  // a browser window with a layout inside
  web: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<rect class="s" x="4" y="7" width="40" height="34" rx="5"/>' +
    '<path class="l" d="M4 16h40"/>' +
    '<circle class="w" cx="10" cy="11.5" r="1.6"/><circle class="w" cx="15" cy="11.5" r="1.6"/><circle class="w" cx="20" cy="11.5" r="1.6"/>' +
    '<rect class="w" x="9.5" y="21" width="14" height="14" rx="2.5"/>' +
    '<path class="b" d="M12.5 31.5l3.4-4.2 2.6 2.9 1.8-2 2 3.3z"/>' +
    '<path class="l" d="M28 23h10.5M28 28h10.5M28 33h6.5"/>' +
    '</svg>',
  // a vector pen nib between two anchor points
  design: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path class="l dim" d="M8 26c4-9 10-13 16-13s12 4 16 13"/>' +
    '<rect class="w" x="4.5" y="23.5" width="6" height="6" rx="1.4"/>' +
    '<rect class="w" x="37.5" y="23.5" width="6" height="6" rx="1.4"/>' +
    '<path class="s" d="M24 7l9.5 15.5L29.5 36h-11l-4-13.5z"/>' +
    '<path class="l" d="M24 7v13"/>' +
    '<circle class="w" cx="24" cy="23" r="3"/>' +
    '<rect class="w" x="17.5" y="36" width="13" height="6" rx="2"/>' +
    '</svg>',
  // a rocket lifting off, trailing sparks
  growth: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path class="fin" d="M17.6 22.5L11 30.5v7l7.4-3.6zM30.4 22.5l6.6 8v7l-7.4-3.6z"/>' +
    '<path class="w" d="M24 4c7.5 5 10 13.5 7.5 30h-15C14 17.5 16.5 9 24 4z"/>' +
    '<circle class="b" cx="24" cy="17" r="4"/>' +
    '<circle class="w" cx="24" cy="17" r="1.6"/>' +
    '<path class="s flame" d="M20 36.5c1 5 2.6 7.5 4 8.5 1.4-1 3-3.5 4-8.5z"/>' +
    '<circle class="w dim" cx="9" cy="13" r="1.4"/><circle class="w dim" cx="40" cy="9" r="1.1"/><circle class="w dim" cx="41" cy="20" r="1.4"/>' +
    '</svg>'
};

// Platform icons for the build section, same two-tone style and chip tiles as the service icons.
const PLATFORM_ICONS = {
  // the Android robot
  android: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path class="l" d="M17.5 9.5l-2.6-4M30.5 9.5l2.6-4"/>' +
    '<path class="w" d="M12 21.5a12 11 0 0 1 24 0z"/>' +
    '<circle class="b" cx="19" cy="15.8" r="1.9"/><circle class="b" cx="29" cy="15.8" r="1.9"/>' +
    '<path class="s" d="M12 24.5h24v12a3.5 3.5 0 0 1-3.5 3.5h-17A3.5 3.5 0 0 1 12 36.5z"/>' +
    '<rect class="w" x="5" y="24.5" width="4.4" height="12" rx="2.2"/><rect class="w" x="38.6" y="24.5" width="4.4" height="12" rx="2.2"/>' +
    '<rect class="w" x="16.8" y="37" width="4.4" height="7.5" rx="2.2"/><rect class="w" x="26.8" y="37" width="4.4" height="7.5" rx="2.2"/>' +
    '</svg>',
  // a modern iPhone: Dynamic Island, a few apps, home bar
  ios: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<rect class="s" x="12.5" y="3.5" width="23" height="41" rx="6.5"/>' +
    '<rect class="w" x="20" y="7.5" width="8" height="3.2" rx="1.6"/>' +
    '<rect class="w" x="17" y="15" width="6" height="6" rx="1.8"/><rect class="b" x="25" y="15" width="6" height="6" rx="1.8"/>' +
    '<rect class="w" x="17" y="23" width="6" height="6" rx="1.8"/><rect class="w dim" x="25" y="23" width="6" height="6" rx="1.8"/>' +
    '<path class="l" d="M20 39.5h8"/>' +
    '</svg>',
  // a monitor on a stand with an app window on screen
  desktop: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<rect class="s" x="3.5" y="6" width="41" height="28" rx="4"/>' +
    '<path class="w" d="M20 34h8l1.6 6h-11.2z"/>' +
    '<path class="l" d="M14.5 41.5h19"/>' +
    '<rect class="w" x="9" y="11.5" width="17" height="15" rx="2.2"/>' +
    '<path class="b" d="M11.2 11.5h12.6a2.2 2.2 0 0 1 2.2 2.2v1.8H9v-1.8a2.2 2.2 0 0 1 2.2-2.2z"/>' +
    '<path class="l dim" d="M31 15h8.5M31 20h8.5M31 25h5"/>' +
    '</svg>',
  // a globe with a mouse pointer on it
  web: '<svg class="svc-ic" viewBox="0 0 48 48" aria-hidden="true">' +
    '<circle class="s" cx="22" cy="22" r="17.5"/>' +
    '<path class="l" d="M22 4.5c-9.5 9.5-9.5 25.5 0 35M22 4.5c9.5 9.5 9.5 25.5 0 35"/>' +
    '<path class="l dim" d="M5.5 16.5h33M5.5 27.5h33"/>' +
    '<path class="cur" d="M29.5 27l13.5 5.4-5.8 1.9-2 5.9z"/>' +
    '</svg>'
};

function renderServices(services = []) {
  fill('services', services.map((sv, i) => `
    <article class="service surface" data-reveal data-tilt>
      <span class="service__num">${String(i + 1).padStart(2, '0')}</span>
      <div class="service__icon"><span class="service__pins" aria-hidden="true"></span><span class="service__die">${SERVICE_ICONS[sv.icon] || SERVICE_ICONS.devices}</span></div>
      <h3 class="service__title">${esc(sv.title)}</h3>
      <p class="service__text">${esc(sv.text)}</p>
    </article>`).join(''));
}

function renderBuild(build = {}) {
  fill('build-points', (build.points || []).map((p) =>
    `<li class="surface" data-reveal="left"><span class="checklist__icon">${ICONS.check}</span><span><b>${esc(p.title.replace(/\.$/, ''))}</b>${esc(p.text)}</span></li>`).join(''));

  const targets = build.targets || [];
  fill('build-targets',
    `<span class="build-bar__label later" style="--w:4.9s">▶ build</span>` +
    targets.map((t, i) => `<span class="chip-tag later" style="--w:${(5.1 + i * 0.2).toFixed(1)}s">${ICONS.check}${esc(t)}</span>`).join(''));

  fill('ship-steps', (build.steps || []).map((s, i) => `
    <li class="step" style="--i:${i}">
      <span class="step__node">${String(i + 1).padStart(2, '0')}</span>
      ${i < (build.steps || []).length - 1 ? '<span class="step__link" aria-hidden="true"><span></span></span>' : ''}
      <div class="step__card surface">
        <span class="step__hash">${esc(s.hash || '')}</span>
        <h3 class="step__title">${esc(s.title)}</h3>
        <p class="step__text">${esc(s.text)}</p>
      </div>
    </li>`).join(''));

  fill('platforms', (build.platforms || []).map((p) => `
    <div class="platform surface" data-reveal>
      <div class="service__icon service__icon--sm platform__icon"><span class="service__pins" aria-hidden="true"></span><span class="service__die">${PLATFORM_ICONS[p.icon] || PLATFORM_ICONS.web}</span></div>
      <div><div class="platform__name">${esc(p.name)}</div><div class="platform__store">${esc(p.store)}</div></div>
    </div>`).join(''));
}

const HEX = /^#[0-9a-f]{6}$/i;
const letterOf = (name) => (String(name || '').replace(/[^\p{L}\p{N}]/gu, '')[0] || 'A').toUpperCase();

/** App icon: your image if `icon` is set, otherwise a letter tile. `size` = px. */
function productIcon(p, size = 96, cls = 'apps__icon') {
  const src = safeAsset(p.icon);
  const tile = `<div class="${cls} ${cls}--placeholder" aria-hidden="true">${esc(letterOf(p.name))}</div>`;
  if (!src) return tile;
  // data-fallback: showcase.js swaps the image for the letter tile if the file is missing
  return `<img class="${cls}" src="${esc(src)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" data-fallback="icon" data-letter="${esc(letterOf(p.name))}">`;
}

function phoneScreen(p, screen, index) {
  const src = safeAsset(screen?.image);
  const label = screen?.label || `Screen ${index + 1}`;
  const placeholder = `<span class="phone__ph"><b>${esc(letterOf(p.name))}</b><span>Screens coming soon</span></span>`;
  const inner = src
    ? `<img src="${esc(src)}" alt="${esc(p.name)} screen: ${esc(label)}" loading="lazy" decoding="async" draggable="false" data-fallback="screen" data-letter="${esc(letterOf(p.name))}">`
    : placeholder;
  return `<button type="button" class="phone" data-i="${index}" data-pos="x" aria-label="Show screen: ${esc(label)}"><span class="phone__screen">${inner}</span></button>`;
}

const fileOf = (p) => p.file || `${String(p.name || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.kt`;
const statusOf = (p) => (STATUS[p.status] ? p.status : 'in-development');
const accentOf = (p) => (HEX.test(p.accent || '') ? p.accent : '');

function productPanel(p, i) {
  const status = statusOf(p);
  const accent = accentOf(p);
  const links = (p.links || [])
    .map((l) => ({ ...l, url: safeUrl(l.url) }))
    .filter((l) => l.url);
  const liveLinks = links.map((l) => `<a class="store-btn" href="${esc(l.url)}"${linkAttrs(l.url)}>${esc(l.label)} →</a>`).join('');
  const soon = status === 'live' ? '' :
    `<div class="store-btn store-btn--soon" aria-disabled="true"><span class="store-btn__small">Coming soon on</span><span class="store-btn__big">Google Play</span></div>`;
  const tags = (p.tags || []).map((t) => `<span>${esc(t)}</span>`).join('');
  const screens = (p.screens || []).filter((s) => safeAsset(s?.image)).slice(0, 6);
  // No screenshots yet → three “coming soon” phones so the section still looks finished
  const phones = (screens.length ? screens : [{}, {}, {}]).map((s, j) => phoneScreen(p, s, j)).join('');
  const targets = (p.targets || []).map((t) => `<b>${esc(t)}</b>`).join(', ');
  let n = 0;
  const ln = () => `class="ln" style="--i:${n++}"`;

  return `
    <article class="apps__panel" role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" data-state="${i ? 'idle' : 'active'}"${i ? ' inert' : ''}${accent ? ` data-accent="${accent}" style="--app-accent:${accent}"` : ''}>
      <div class="apps__info">
        <span ${ln()}><span class="apps__status${status === 'live' ? ' apps__status--live' : ''}">${STATUS[status]}</span></span>
        <div ${ln()}><div class="apps__title">${productIcon(p, 76)}<div><h3 class="apps__name">${esc(p.name)}</h3><span class="apps__file">products/${esc(fileOf(p))}</span></div></div></div>
        <p ${ln()}><span class="apps__desc">${esc(p.description)}</span></p>
        ${tags ? `<div ${ln()}><div class="apps__tags">${tags}</div></div>` : ''}
        <div ${ln()}><div class="apps__targets">targets = [${targets}]</div></div>
        <div ${ln()}><div class="apps__cta">${liveLinks}${soon}</div></div>
      </div>
      <div class="deck" data-count="${screens.length || 3}">
        <div class="deck__track">${phones}</div>
        <div class="deck__label" aria-live="polite"></div>
        <div class="deck__dots"></div>
      </div>
    </article>`;
}

function renderProducts(products = []) {
  if (!products.length) {
    fill('products', '<p class="sec-head__lead">New products are on the way.</p>');
    return;
  }
  const tabs = products.map((p, i) => {
    const accent = accentOf(p);
    return `<button type="button" class="apps__tab" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"${accent ? ` style="--app-accent:${accent}"` : ''}>` +
      `${productIcon(p, 30, 'apps__tabicon')}<span>${esc(p.name)}</span></button>`;
  }).join('');
  const first = accentOf(products[0]);
  fill('products', `
    <div class="apps" data-apps>
      <div class="apps__picker" role="tablist" aria-label="Our products" data-reveal><span class="apps__indicator" aria-hidden="true"></span>${tabs}</div>
      <div class="apps__stage" data-reveal="scale"${first ? ` style="--app-accent:${first}"` : ''}>
        <span class="apps__glow" aria-hidden="true"></span>
        <div class="apps__panels">${products.map(productPanel).join('')}</div>
      </div>
    </div>`);
}

const initialsOf = (name) => {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'A';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
};
const fileNameOf = (name) => `${String(name || 'founder').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.kt`;

function renderTeam(team = []) {
  if (!team.length) return;
  fill('team', team.map((m) => {
    const photo = safeAsset(m.photo);
    const initials = esc(initialsOf(m.name));
    const face = photo
      ? `<img class="founder__img" src="${esc(photo)}" alt="Photo of ${esc(m.name)}" width="122" height="122" loading="lazy" decoding="async" data-initials="${initials}">`
      : `<span class="founder__initials" aria-hidden="true">${initials}</span>`;
    const li = safeUrl(m.linkedin);
    const gh = safeUrl(m.github);
    const links =
      (li ? `<a href="${esc(li)}"${linkAttrs(li)} aria-label="${esc(m.name)} on LinkedIn" title="LinkedIn">${ICONS.linkedin}</a>` : '') +
      (gh ? `<a href="${esc(gh)}"${linkAttrs(gh)} aria-label="${esc(m.name)} on GitHub" title="GitHub">${ICONS.github}</a>` : '');
    return `
      <article class="founder" data-reveal>
        <div class="founder__card surface" data-tilt>
          <div class="founder__bar" aria-hidden="true"><span class="founder__dots"><i></i><i></i><i></i></span><span>${esc(fileNameOf(m.name))}</span></div>
          <div class="founder__body">
            <div class="founder__photo">${face}</div>
            <span class="founder__tag">// co-founder</span>
            <h3 class="founder__name">${esc(m.name)}</h3>
            <p class="founder__role">${esc(m.role)}</p>
            ${m.bio ? `<p class="founder__bio">${esc(m.bio)}</p>` : ''}
            <div class="founder__links">${links}</div>
          </div>
        </div>
      </article>`;
  }).join(''));

  // a photo path with a typo → show the initials instead of a broken image
  document.querySelectorAll('.founder__img').forEach((img) => {
    img.addEventListener('error', () => {
      const s = document.createElement('span');
      s.className = 'founder__initials';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = img.dataset.initials || '';
      img.replaceWith(s);
    }, { once: true });
  });
}

function mailto(email, subject) {
  const e = String(email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return '#contact';
  return `mailto:${e}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
}

function renderContact(company = {}, contact = {}) {
  slots('contact-text').forEach((el) => { if (contact.text) el.textContent = contact.text; });
  slots('contact-email').forEach((el) => {
    el.textContent = company.email || '';
    el.href = mailto(company.email);
  });
  slots('contact-cta').forEach((el) => {
    el.textContent = contact.ctaLabel || 'Start a project';
    el.href = mailto(company.email, contact.emailSubject);
  });
}

/** Fills <span data-company="legalName"> etc. (used on the legal pages) */
function renderCompanyFields(company = {}) {
  document.querySelectorAll('[data-company]').forEach((el) => {
    const v = company[el.dataset.company];
    if (v) el.textContent = v;
  });
  document.querySelectorAll('[data-company-email]').forEach((el) => {
    el.textContent = company.email || '';
    el.href = mailto(company.email);
  });
}

function renderFooter(data = {}) {
  const c = data.company || {};
  const f = data.footer || {};
  const base = onHomePage() ? '' : '/';
  const linkList = (items = []) => items
    .map((l) => ({ ...l, url: safeUrl(l.url) }))
    .filter((l) => l.url)
    .map((l) => `<a href="${esc(l.url)}"${linkAttrs(l.url)}>${esc(l.label)}</a>`).join('');

  const companyLines = [c.legalName, c.address]
    .filter(Boolean).map(esc).join('<br>');

  fill('footer', `
    <div class="footer__grid">
      <div class="footer__col">
        <a class="brand" href="${base}#top">${ICONS.mark}<span class="brand__name">${esc((c.name || 'Agile Interface').toUpperCase())}</span></a>
        <div class="footer__company">${companyLines}</div>
      </div>
      <nav class="footer__col" aria-label="Explore">
        <div class="footer__heading">// explore</div>
        <a href="${base}#services">What we do</a>
        <a href="${base}#build">How we build</a>
        <a href="${base}#products">Products</a>
        <a href="${base}#about">About us</a>
        <a href="${base}#team">Founders</a>
        <a href="${base}#contact">Contact</a>
      </nav>
      <nav class="footer__col" aria-label="Legal">
        <div class="footer__heading">// legal</div>
        ${linkList(f.legal)}
      </nav>
      <nav class="footer__col" aria-label="Connect">
        <div class="footer__heading">// connect</div>
        ${c.email ? `<a href="${esc(mailto(c.email))}">${esc(c.email)}</a>` : ''}
        ${linkList(f.social)}
      </nav>
    </div>
    <div class="footer__bar">
      <div class="footer__bar-inner">
        <div><span class="commit__hash">● main</span><span>© <span data-year></span> ${esc(c.legalName || '')}. All rights reserved.</span></div>
        <div><span data-theme-status>theme: dark</span><span>Built with Kotlin</span><span>UTF-8</span></div>
      </div>
    </div>`);
}

/* ---------------- entry ---------------- */
export function renderAll(data) {
  renderHero(data.hero);
  renderTicker(data.ticker);
  renderServices(data.services);
  renderBuild(data.build);
  renderProducts(data.products);
  renderTeam(data.team);
  renderContact(data.company, data.contact);
  renderCompanyFields(data.company);
  renderFooter(data);
}
