// main.js — entry point. Loads data/site-data.json, renders the page, starts the effects.
import { renderAll } from './render.js?v=20261217';
import { initTheme, refreshThemeUI } from './theme.js?v=20261217';
import { initTerminal } from './terminal.js?v=20261217';
import { initEffects } from './effects.js?v=20261217';
import { initShowcase } from './showcase.js?v=20261217';
import { initHero } from './hero.js?v=20261217';
import * as sound from './sound.js?v=20261217';

// Root-absolute so it works from any page URL (/, /privacy, /terms)
const DATA_URL = '/data/site-data.json';

async function loadData() {
  // no-cache: always ask the server for the latest version of the JSON after you edit it
  const res = await fetch(DATA_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${DATA_URL} (HTTP ${res.status})`);
  return res.json();
}

async function main() {
  initTheme(); // the theme button works even if the content fails to load
  try { sound.initSound(); } catch (err) { console.error('[agile-interface] Sound failed:', err); }
  try { initHero({ onKey: sound.type }); } catch (err) { console.error('[agile-interface] Hero failed:', err); }

  try {
    const data = await loadData();
    renderAll(data);
    if (Array.isArray(data.terminal)) initTerminal(data.terminal, data.company || {}, { onKey: sound.type });
  } catch (err) {
    console.error('[agile-interface] Content failed to load:', err);
    if (location.protocol === 'file:') {
      console.warn('You opened the file directly. fetch() is blocked on file:// URLs — run a local server instead (see README → "Run it locally").');
    }
  }

  try { initShowcase(); } catch (err) { console.error('[agile-interface] Products showcase failed:', err); }
  refreshThemeUI(); // update the footer "theme:" label now that the footer exists
  initEffects({ onLight: sound.light }); // run after rendering so new .reveal elements are animated too
}

main();
