// Applies the visitor's accessibility settings before the first paint (no flash).
// Shared by the museum and the Cyber Escape page. Settings: text size, high contrast, readable text, no motion.
// Also wires the "Lecture facile" button in the header: one click for high contrast + readable text + larger text.
'use strict';
(() => {
  const KEY = 'musee-a11y';
  const html = document.documentElement;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const isEasy = (p) => !!(p.contrast && p.readable);

  function apply(p) {
    html.classList.toggle('fs1', p.size === 1);
    html.classList.toggle('fs2', p.size === 2);
    html.classList.toggle('readable', !!p.readable);
    html.classList.toggle('still', !!p.still);
    html.classList.toggle('hc', !!p.contrast);
    const theme = document.getElementById('theme');
    if (theme) theme.disabled = !!p.contrast; // high contrast = black on white museum style
  }

  // Keeps the header button in step with the saved settings
  function sync() {
    const btn = document.getElementById('easy-read');
    if (!btn) return;
    const on = isEasy(read());
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.easy-state').textContent = on ? 'activée' : '';
  }

  apply(read());

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('easy-read');
    if (!btn) return;
    sync();
    btn.addEventListener('click', () => {
      const p = read();
      const next = isEasy(p)
        ? { ...p, contrast: false, readable: false, size: 0 }
        : { ...p, contrast: true, readable: true, size: Math.max(p.size || 0, 1) };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: applies to this page only */ }
      apply(next);
      sync();
      window.dispatchEvent(new CustomEvent('musee-a11y', { detail: next }));
    });
  });

  window.museeA11y = { sync };
})();
