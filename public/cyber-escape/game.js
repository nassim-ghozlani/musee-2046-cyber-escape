// Cyber Escape Challenge — client.
// The server is the single source of truth: progress lives in a signed HttpOnly cookie,
// answers are checked server-side and never reach the browser. This file only displays state.
'use strict';
(() => {
  const PREFS = 'museum2046-prefs';
  const ORDER = ['1', '2', '3', 'final'];
  const YEARS = { 1: '1989', 2: '1939–45', 3: '1969' };
  const BADGES = {
    nohint: 'Sans indice', flawless: 'Sans erreur', speedrun: 'Moins de 10 minutes', terminal: 'A utilisé le terminal',
  };
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  let prefs = { muted: false };
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch { /* defaults */ }
  const savePrefs = () => localStorage.setItem(PREFS, JSON.stringify(prefs));

  let state = { started: false };
  let clockSkew = 0; // server time − local time

  async function api(method, url, body) {
    const res = await fetch(url, {
      method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (data && data.now) clockSkew = data.now - Date.now();
    if (data && data.state) { state = data.state; clockSkew = state.now - Date.now(); }
    return { res, data };
  }
  const serverNow = () => Date.now() + clockSkew;

  // ---------- Rank ----------
  function rank(s) {
    if (s >= 1200) return 'Gardien de légende';
    if (s >= 1000) return 'Chef de la sécurité';
    if (s >= 800) return 'Agent de sécurité confirmé';
    return 'Agent de sécurité stagiaire';
  }
  function bumpScore() { const el = $('.hud-score'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  const fmtTime = (ms) => `${Math.floor(ms / 60000)} min ${String(Math.floor(ms / 1000) % 60).padStart(2, '0')} s`;

  // ---------- Sound (Web Audio, no files) ----------
  let actx;
  function tone(freq, dur = 0.12, type = 'sine', when = 0, vol = 0.08) {
    if (prefs.muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + when;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
    } catch { /* audio unavailable */ }
  }
  const sfx = {
    click: () => tone(660, 0.05, 'square', 0, 0.03),
    ok: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', i * 0.09)),
    ko: () => { tone(160, 0.25, 'sawtooth', 0, 0.06); tone(120, 0.3, 'sawtooth', 0.08, 0.05); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', i * 0.13)),
    key: () => tone(1200 + Math.random() * 300, 0.02, 'square', 0, 0.015),
  };

  const solved = (r) => !!(state.solved && state.solved.includes(r));
  const isUnlocked = (room) => { const i = ORDER.indexOf(room); return i === 0 || solved(ORDER[i - 1]); };

  function show(id) {
    $$('.screen').forEach((s) => { s.hidden = s.id !== `screen-${id}`; });
    $('#hud').hidden = id === 'intro';
    if (id !== 'intro') history.replaceState(null, '', id === 'win' ? '#win' : `#${id}`);
    render();
    if (id === 'intro' || id === 'win') loadBoard();
    const h = $(`#screen-${id} h1, #screen-${id} h2`);
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Renders code spans written as `like this` without ever using innerHTML.
  function richText(el, text) {
    el.replaceChildren(...text.split('`').map((part, i) => {
      if (i % 2 === 0) return document.createTextNode(part);
      const c = document.createElement('code'); c.textContent = part; return c;
    }));
  }

  function render() {
    $('#score').textContent = String(state.score ?? 1000);
    const STATE_TEXT = { locked: 'Fermée', open: 'Verrouillée par OBLIVION', done: 'Restaurée' };
    $$('.plan-room').forEach((g) => {
      const r = g.dataset.room;
      const st = solved(r) ? 'done' : isUnlocked(r) ? 'open' : 'locked';
      g.dataset.status = st;
      $('.r-state', g).textContent = STATE_TEXT[st];
      g.setAttribute('aria-disabled', String(st === 'locked'));
      g.setAttribute('tabindex', st === 'locked' ? '-1' : '0');
    });
    // "Vous" marker: in the hall before the first room, then in the next room to restore.
    const SPOTS = { hall: [470, 410], 1: [272, 292], 2: [272, 72], 3: [572, 72], final: [700, 250] };
    const next = ORDER.find((r) => !solved(r)) || 'final';
    const [x, y] = SPOTS[!state.solved || !state.solved.length ? 'hall' : next];
    $('#you').style.transform = `translate(${x}px, ${y}px)`;
    $$('.hud-progress li').forEach((li) => li.classList.toggle('done', solved(li.dataset.step)));
    const frags = state.fragments || {};
    for (const list of [$('#inventory'), $('#final-frags')]) {
      list.replaceChildren(...['1', '2', '3'].map((r) => {
        const li = document.createElement('li');
        li.className = frags[r] ? 'got' : '';
        li.textContent = frags[r] ? `${frags[r]}, ${YEARS[r]}` : `Fragment ${r}`;
        return li;
      }));
    }
    for (const form of $$('form.answer')) {
      const r = form.dataset.room;
      const done = solved(r);
      form.classList.toggle('solved', done);
      const lesson = form.closest('.screen').querySelector('.lesson');
      if (lesson) lesson.hidden = !done;
      form.answer.readOnly = done && r !== 'final';
      if (done && r !== 'final') {
        form.answer.value = frags[r] || '';
        const fb = $('.feedback', form);
        if (!fb.textContent) { fb.textContent = 'Fragment récupéré.'; fb.className = 'feedback ok'; }
      }
    }
    // hints already taken are re-fetched silently so their text shows after a reload
    for (const d of $$('details.hint')) {
      const id = `${d.dataset.room}-${d.dataset.n}`;
      if ((state.hintsSeen || []).includes(id)) d.dataset.taken = '1'; else delete d.dataset.taken;
    }
    $('#resume').hidden = !state.started || !!state.end;
    $('#start').textContent = state.started && !state.end ? 'Recommencer la ronde' : 'Prendre son service';
  }

  // ---------- Timer (atmosphere only: never locks the player out) ----------
  function tick() {
    if (!state.started) return;
    const left = Math.max(0, state.duration - ((state.end || serverNow()) - state.start));
    const m = String(Math.floor(left / 60000)).padStart(2, '0');
    const s = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
    $('#timer').textContent = left ? `${m}:${s}` : 'minuit passé';
    $('#timer').parentElement.classList.toggle('critical', left < 5 * 60000);
  }
  setInterval(tick, 1000);

  // ---------- Navigation ----------
  async function startMission() {
    if (state.started && !state.end && !confirm('Abandonner la mission en cours et en commencer une nouvelle ?')) return;
    const { res, data } = await api('POST', '/api/escape/start', {});
    if (!res.ok) { alert(data.message || 'Impossible de démarrer.'); return; }
    state = data;
    resetUi();
    sfx.click();
    show('hub'); tick();
  }
  function resetUi() {
    $$('details.hint').forEach((d) => { d.open = false; $('.hint-text', d).textContent = 'Chargement…'; });
    $('#term-out').replaceChildren();
    $$('form.answer').forEach((f) => { f.reset(); f.answer.readOnly = false; $('.feedback', f).textContent = ''; });
    $('#board-form').hidden = false; $('#board-form').reset(); $('.feedback', $('#board-form')).textContent = '';
    resetVitrine();
  }
  $('#start').addEventListener('click', startMission);
  $('#resume').addEventListener('click', () => show('hub'));
  $('#replay').addEventListener('click', startMission);
  $('#reset').addEventListener('click', startMission);
  $$('.plan-room').forEach((g) => {
    const go = () => isUnlocked(g.dataset.room) && show(g.dataset.room);
    g.addEventListener('click', go);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  $$('.back').forEach((b) => b.addEventListener('click', () => show('hub')));

  // ---------- Hints (served and counted by the server) ----------
  $$('details.hint').forEach((d) => d.addEventListener('toggle', async () => {
    if (!d.open) return;
    const p = $('.hint-text', d);
    if (p.dataset.loaded === state.start + '') return;
    const before = state.hints;
    const { data } = await api('POST', '/api/escape/hint', { room: d.dataset.room, n: Number(d.dataset.n) });
    if (!data.ok) { p.textContent = data.message || 'Indice indisponible.'; return; }
    richText(p, data.text);
    p.dataset.loaded = state.start + '';
    if (state.hints > before) { bumpScore(); sfx.click(); }
    render();
  }));

  // ---------- Mute ----------
  const muteBtn = $('#mute');
  const syncMute = () => { muteBtn.textContent = prefs.muted ? 'Son coupé' : 'Son activé'; muteBtn.setAttribute('aria-pressed', String(prefs.muted)); };
  muteBtn.addEventListener('click', () => { prefs.muted = !prefs.muted; savePrefs(); syncMute(); sfx.click(); });
  syncMute();

  // ---------- Live role on the Room 1 screen ----------
  function syncRole() {
    const m = document.cookie.match(/(?:^|;\s*)museum_role=([^;]*)/);
    let v = '?';
    try { v = m ? decodeURIComponent(m[1]).slice(0, 14) : '?'; } catch { /* malformed cookie */ }
    $('#svg-role').textContent = 'role: ' + v;
  }
  setInterval(syncRole, 1000);

  // ---------- Terminal ----------
  const drawer = $('#terminal'), tOut = $('#term-out'), tIn = $('#term-in'), tBtn = $('#term-toggle');
  const cmdHistory = []; let hIdx = 0;
  function toggleTerm(open = drawer.hidden) {
    drawer.hidden = !open;
    tBtn.setAttribute('aria-expanded', String(open));
    if (open && !tOut.childElementCount) print('Poste de sécurité 02. Tapez help pour voir les commandes.', 'dim');
    if (open) tIn.focus(); else tBtn.focus();
  }
  tBtn.addEventListener('click', () => toggleTerm());
  $('#term-close').addEventListener('click', () => toggleTerm(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) toggleTerm(false);
    const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if ((e.key === 't' || e.key === 'T') && !typing && !$('#hud').hidden && !e.ctrlKey && !e.metaKey) { e.preventDefault(); toggleTerm(); }
  });
  function print(text, cls) {
    const p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    tOut.append(p);
  }
  $('#term-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cmd = tIn.value.trim(); tIn.value = '';
    if (!cmd) return;
    cmdHistory.push(cmd); hIdx = cmdHistory.length;
    print('$ ' + cmd, 'cmd');
    if (cmd === 'clear') { tOut.replaceChildren(); return; }
    try {
      const { data } = await api('POST', '/api/escape/terminal', { cmd });
      for (const l of data.lines || []) print(l, /Comment|Fragment|curator/i.test(l) ? 'hl' : '');
    } catch { print('Connexion au serveur perdue.'); }
    tOut.scrollTop = tOut.scrollHeight;
  });
  tIn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && hIdx > 0) { tIn.value = cmdHistory[--hIdx]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { hIdx = Math.min(cmdHistory.length, hIdx + 1); tIn.value = cmdHistory[hIdx] || ''; e.preventDefault(); }
    else if (e.key.length === 1) sfx.key();
  });

  // ---------- Room 1: the exhibit asks the server, which trusts a cookie ----------
  function resetVitrine() {
    $('#vitrine').dataset.state = 'locked';
    $('.vitrine-glass').textContent = 'Verrouillée';
    $('#vitrine-msg').textContent = 'La vitrine attend une autorisation.';
  }
  $('#vitrine-open').addEventListener('click', async () => {
    const box = $('#vitrine');
    try {
      const { data } = await api('GET', '/api/escape/vitrine');
      box.dataset.state = 'locked'; void box.offsetWidth; // restart animation
      box.dataset.state = data.open ? 'open' : 'denied';
      $('.vitrine-glass').textContent = data.open ? 'Ouverte' : 'Accès refusé';
      $('#vitrine-msg').textContent = data.message; // textContent: never inject server/user text as HTML
      data.open ? sfx.ok() : sfx.ko();
      syncRole();
    } catch {
      $('#vitrine-msg').textContent = 'Le système de la vitrine ne répond pas.';
    }
  });

  // ---------- Room 2: museum's Vigenère machine (works on whatever the player types) ----------
  const mIn = $('#m-in'), mKey = $('#m-key'), mOut = $('#m-out');
  function decode() {
    const key = mKey.value.toUpperCase().replace(/[^A-Z]/g, '');
    const text = mIn.value.toUpperCase();
    if (!text.trim()) { mOut.textContent = ''; return; }
    if (/[^A-Z\s]/.test(text)) { mOut.textContent = 'Message refusé : la machine ne lit que les lettres A à Z. Ce texte est-il déjà sous sa forme finale ?'; return; }
    if (!key) { mOut.textContent = 'En attente d\'une clé.'; return; }
    let j = 0;
    mOut.textContent = text.replace(/[A-Z]/g, (c) => {
      const k = key.charCodeAt(j++ % key.length) - 65;
      return String.fromCharCode(((c.charCodeAt(0) - 65 - k + 26) % 26) + 65);
    });
  }
  mIn.addEventListener('input', decode);
  mKey.addEventListener('input', decode);

  // ---------- Answer checking (server side) ----------
  $$('form.answer').forEach((form) => form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const room = form.dataset.room;
    const fb = $('.feedback', form);
    const btn = $('button[type=submit]', form);
    const answer = form.answer.value.trim();
    if (!answer || (solved(room) && room !== 'final')) return;
    btn.disabled = true; fb.className = 'feedback'; fb.textContent = 'Vérification…';
    try {
      const { res, data } = await api('POST', '/api/escape/check', { room, answer });
      fb.textContent = data.message || 'Erreur.';
      fb.className = 'feedback ' + (data.ok ? 'ok' : 'ko');
      if (res.status === 401) { state = { started: false }; setTimeout(() => show('intro'), 1500); return; }
      render();
      if (data.ok) {
        sfx.ok();
        if (room === 'final') setTimeout(win, 900);
      } else {
        if (res.status === 200) { bumpScore(); sfx.ko(); }
        form.answer.select();
      }
    } catch {
      fb.textContent = 'Impossible de joindre le serveur du musée.'; fb.className = 'feedback ko';
    } finally { btn.disabled = false; }
  }));

  // ---------- Victory + Hall of Fame ----------
  function win(silent) {
    $('#win-time').textContent = fmtTime(state.end - state.start);
    $('#win-hints').textContent = String(state.hints);
    $('#win-errors').textContent = String(state.errors);
    $('#win-score').textContent = String(state.score);
    $('#win-rank').textContent = rank(state.score);
    $('#win-badges').replaceChildren(...state.badges.map((b) => { const li = document.createElement('li'); li.textContent = BADGES[b] || b; return li; }));
    $('#board-form').hidden = !!state.boardSubmitted;
    drawer.hidden = true;
    show('win');
    if (!silent) sfx.win();
  }

  function renderBoard(top, me) {
    for (const list of $$('[data-board]')) {
      if (!top.length) {
        const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Personne n\'a encore signé le registre cette nuit.';
        list.replaceChildren(li); continue;
      }
      list.replaceChildren(...top.map((e) => {
        const li = document.createElement('li');
        if (me && e.id === me) li.className = 'me';
        const name = document.createElement('span'); name.className = 'nm'; name.textContent = e.name; // textContent: names are user input
        const tm = document.createElement('span'); tm.className = 'tm'; tm.textContent = fmtTime(e.time);
        const pts = document.createElement('span'); pts.className = 'pts'; pts.textContent = `${e.score} pts`;
        li.append(name, tm, pts);
        return li;
      }));
    }
  }
  async function loadBoard() {
    try { const { data } = await api('GET', '/api/escape/leaderboard'); renderBoard(data.top || [], data.me); } catch { /* offline */ }
  }
  $('#board-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = $('.feedback', e.target);
    const { data } = await api('POST', '/api/escape/leaderboard', { name: $('#board-name').value });
    fb.textContent = data.ok ? 'Votre nom est dans le registre.' : data.message;
    fb.className = 'feedback ' + (data.ok ? 'ok' : 'ko');
    if (data.ok) { renderBoard(data.top, data.me); sfx.ok(); setTimeout(() => { e.target.hidden = true; }, 1200); }
  });

  // ---------- Boot ----------
  (async () => {
    try { await api('GET', '/api/escape/state').then(({ data }) => { state = data; }); } catch { /* offline */ }
    const target = location.hash.slice(1);
    if (state.started && state.end) win(true);
    else if (state.started && ORDER.includes(target) && isUnlocked(target)) show(target);
    else if (state.started && target === 'hub') show('hub');
    else show('intro');
    tick();
  })();
})();
