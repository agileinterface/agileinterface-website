// terminal.js — the interactive "Get to know us" terminal.
// Commands and their output come from site-data.json → "terminal".
// Clicking a command types it out, then types its output, fast: the whole thing takes under a second.
import { esc } from './render.js?v=20261217';

const CMD_MS_PER_CHAR = 55;     // the command is typed like a person at a keyboard
const OUT_MS_PER_CHAR = 16;     // the answer types faster, but you still see every letter
const LINE_PAUSE_MS = 90;       // a short beat before each new output line
const PAUSE_MS = 220;           // the "Enter" moment between command and output

export function initTerminal(commands, company = {}, { onKey } = {}) {
  const screen = document.querySelector('[data-terminal-screen]');
  const buttons = document.querySelector('[data-terminal-cmds]');
  if (!screen || !buttons || !commands.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // "{email}" in the JSON becomes company.email, "{location}" becomes company.location, etc.
  const withVars = (line) => String(line).replace(/\{(\w+)\}/g, (match, key) => company[key] ?? match);

  buttons.innerHTML = commands
    .map((c, i) => `<button type="button" class="cmd" aria-pressed="false" data-index="${i}">${esc(c.command)}</button>`)
    .join('');

  let frame = 0;
  let current = -1;
  let started = false;

  /** Draws the screen with `cmdN` characters of the command and `outN` characters of output.
   *  The caret sits wherever the next letter will appear. */
  function draw(cmd, lines, cmdN, outN, done) {
    const caret = '<span class="terminal__caret"></span>';
    const typingCmd = cmdN < cmd.length;
    let left = outN;
    let caretPlaced = typingCmd;
    const out = lines.map((line) => {
      if (left <= 0 && caretPlaced) return '';
      const shown = line.slice(0, Math.max(0, left));
      const partial = left < line.length;
      left -= line.length;
      if (partial && !caretPlaced) { caretPlaced = true; return `<div class="terminal__out">${esc(shown)}${caret}</div>`; }
      return `<div class="terminal__out">${esc(shown)}</div>`;
    }).join('');
    screen.innerHTML =
      `<div><span class="terminal__prompt">$</span> <span class="terminal__cmd">${esc(cmd.slice(0, cmdN))}</span>${typingCmd ? caret : ''}</div>` +
      out +
      (done ? `<div><span class="terminal__prompt">$</span> <span class="terminal__caret blink"></span></div>` : '');
    // screen readers hear the finished result once, not every typed letter
    screen.setAttribute('aria-busy', String(!done));
  }

  // keep the screen as tall as the longest answer, so the box never jumps while lines type in
  function fixHeight() {
    screen.style.minHeight = '';
    let max = 0;
    commands.forEach((c) => {
      const lines = (c.output || []).map(withVars);
      draw(String(c.command || ''), lines, Infinity, Infinity, true);
      max = Math.max(max, screen.offsetHeight);
    });
    screen.style.minHeight = `${max}px`;
  }

  function run(index) {
    cancelAnimationFrame(frame);
    current = index;
    const c = commands[index];
    const cmd = String(c.command || '');
    const lines = (c.output || []).map(withVars);
    const outLen = lines.reduce((n, l) => n + l.length, 0);

    buttons.querySelectorAll('.cmd').forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.index) === index));
    });

    if (reduce.matches) { draw(cmd, lines, cmd.length, outLen, true); return; }

    const cmdMs = cmd.length * CMD_MS_PER_CHAR;
    // when each output line starts typing: one after another, with a small pause in between
    const lineStart = [];
    let at = cmdMs + PAUSE_MS;
    lines.forEach((l) => { lineStart.push(at); at += l.length * OUT_MS_PER_CHAR + LINE_PAUSE_MS; });
    const outChars = (t) => {
      let n = 0;
      lines.forEach((l, i) => { n += Math.max(0, Math.min(l.length, Math.floor((t - lineStart[i]) / OUT_MS_PER_CHAR))); });
      return n;
    };
    const start = performance.now();
    let lastCmd = 0, lastOut = 0;
    const tick = (now) => {
      const t = now - start;
      const cmdN = Math.min(cmd.length, Math.floor(t / CMD_MS_PER_CHAR));
      const outN = Math.min(outLen, outChars(t));
      const done = cmdN >= cmd.length && outN >= outLen;
      // a key click per typed command letter, and one every few letters of output
      if (cmdN > lastCmd || Math.floor(outN / 3) > Math.floor(lastOut / 3)) onKey?.();
      lastCmd = cmdN; lastOut = outN;
      draw(cmd, lines, cmdN, outN, done);
      frame = done ? 0 : requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  buttons.addEventListener('click', (e) => {
    const btn = e.target.closest('.cmd');
    if (btn) { started = true; run(Number(btn.dataset.index)); }
  });

  fixHeight();
  // a menu click on "about" types the current answer again
  screen.closest('[data-section]')?.addEventListener('section:replay', () => run(current < 0 ? 0 : current));
  window.addEventListener('resize', () => {
    if (frame || current < 0) return; // don't interrupt typing
    fixHeight();
    const c = commands[current];
    draw(String(c.command || ''), (c.output || []).map(withVars), Infinity, Infinity, true);
  });

  // the first command types itself when the terminal scrolls into view
  if ('IntersectionObserver' in window) {
    const lines0 = (commands[0].output || []).map(withVars);
    draw(String(commands[0].command || ''), lines0, 0, 0, false);
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); if (!started) run(0); }
    }, { threshold: 0.4 });
    io.observe(screen);
  } else {
    run(0);
  }
}
