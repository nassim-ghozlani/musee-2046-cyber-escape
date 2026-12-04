// Cyber Escape Challenge — server-side API (zero dependencies).
// Plain Node http: see server.js. Express: app.use((req, res, next) => handleEscape(req, res) || next())
//
// Anti-cheat design: the player's progress lives in an HMAC-signed, HttpOnly cookie.
// The browser can neither read nor forge it, so rooms cannot be skipped, hints cannot be hidden,
// and the score shown on the leaderboard is computed by the server.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// ---------- Config ----------
const SECRET = process.env.ESCAPE_SECRET || crypto.randomBytes(32).toString('hex'); // set it in prod so sessions survive restarts
const DURATION = 30 * 60 * 1000;
const ORDER = ['1', '2', '3', 'final'];
const SALT = 'ndi2026:';
const DATA_DIR = process.env.ESCAPE_DATA_DIR || path.join(__dirname, 'data');
const BOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');

// Only SHA-256 hashes of the answers are stored: the solutions never reach the browser.
const ANSWERS = {
  1: ['6224a8b3ddc601dac9781f425c3ecc1929549561bb2638aa0a069bd1a82fe7e9'],
  2: ['73bef01dbe9a24554b948f8445c5344ce7326aef07b2a7e097cfa6b53f804fe8'],
  3: ['c6642068ac6083ce1889c30900a21351f955d2ea9689a8c6600772b3577d8049',
      'fc3f8ac2ccbafd795be9bbdd016474c45acbbd8ffb08129dc8d28207ddc23e31'],
  final: ['425e0ff064ccf5025d1280fafde7c5119d84e15f5618ed116208c6e953d5e8f2',
          '2a451b1d7dbee08ccf9898facb3dd3d2704c3bbae1a9696b36d0328e6e68d6e8'],
};

const MESSAGES = {
  1: 'Vitrine du Web restaurée. Le Web n\'appartient à personne : il est à tout le monde.',
  2: 'Enigma est vaincue. À Bletchley Park, des codebreakers ont raccourci la guerre.',
  3: 'La base Tranquility est de retour. « Un petit pas pour l\'homme… »',
  final: 'Mémoire de l\'Humanité restaurée. OBLIVION est effacé.',
};

const TAUNTS = [
  'Mauvaise réponse. OBLIVION ricane dans les serveurs…',
  'Accès refusé. Même un modem 56k aurait trouvé plus vite.',
  'Faux. Les archives s\'effacent un peu plus…',
  'Non. OBLIVION ajoute ton erreur à sa collection.',
  'Raté. Le système de sécurité reste verrouillé.',
];

// Hints are served by the server, so taking one is always counted. `code` is rendered as <code>.
const HINTS = {
  1: ['Les développeurs laissent parfois des commentaires dans le code source de la page… (clic droit → « Afficher le code source », ou `Ctrl+U`).',
      'Outils de développement (`F12`) → onglet Application (Chrome) ou Stockage (Firefox) → Cookies. Un cookie modifiable par le navigateur ne devrait jamais décider des droits d\'accès.'],
  2: ['Ces caractères, ce « == » final… ce n\'est pas encore du chiffrement, juste un encodage très courant sur le Web. Essayez `atob("…")` dans la console, ou `base64 -d transmission.b64` dans le terminal (bouton Terminal en haut).',
      'La clé est le nom de famille de celui qui a vaincu la machine exposée dans cette salle.'],
  3: ['Les fichiers image transportent des métadonnées (auteur, titre, commentaires…). Les avez-vous inspectées ?',
      'Outils : `exiftool apollo11-archive.png`, `strings apollo11-archive.png`, ou un lecteur de métadonnées en ligne. Pas d\'outil ? Le terminal du poste de sécurité en propose.'],
  final: ['Chaque fragment correspond à une réussite datée : le Web (1989), Enigma (1939–45), Apollo 11 (1969). Rangez-les de la plus ancienne à la plus récente.'],
};

// The deliberately vulnerable exhibit (Room 1). Its "flaw" only exists inside the game.
const VITRINE_FRAGMENT = 'HYPERTEXT';

// ---------- Helpers ----------
const normalize = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().replace(/[^A-Z0-9]/g, '')
  .slice(0, 64);
const hash = (s) => crypto.createHash('sha256').update(SALT + s).digest('hex');
const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const pick = (list) => list[crypto.randomInt(list.length)];

const buckets = new Map();
function rateLimited(key, max = 15) {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < 60_000);
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 5000) buckets.clear();
  return list.length > max;
}

function readCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore bad cookie */ } }
  }
  return out;
}

function send(res, status, body, headers = {}) {
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers };
  const cookies = [].concat(headers['Set-Cookie'] || [], res._escapeCookies || []);
  if (cookies.length) h['Set-Cookie'] = cookies;
  res.writeHead(status, h);
  res.end(JSON.stringify(body));
}

function readJson(req, limit = 2048) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body); // Express with json()
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > limit) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { const v = JSON.parse(data || '{}'); resolve(v && typeof v === 'object' ? v : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

// ---------- Signed session (HttpOnly cookie) ----------
const sign = (payload) => crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
function loadSession(req) {
  const raw = readCookies(req).escape_s;
  if (!raw) return null;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig || !safeEqual(sign(payload), sig)) return null; // forged or tampered → rejected
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
}
function saveSession(req, res, s) {
  const payload = Buffer.from(JSON.stringify(s)).toString('base64url');
  const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
  res._escapeCookies = [`escape_s=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=172800${secure}`];
}
const newSession = () => ({ v: 1, id: crypto.randomUUID(), start: Date.now(), solved: [], frags: {}, hints: [], errors: 0, end: null, term: false, board: false });

const isUnlocked = (s, room) => { const i = ORDER.indexOf(room); return i === 0 || s.solved.includes(ORDER[i - 1]); };

function score(s) {
  const end = s.end || Date.now();
  const left = Math.max(0, DURATION - (end - s.start));
  const timeBonus = s.end ? Math.floor(left / 60000) * 10 : 0;
  return Math.max(0, 1000 - s.hints.length * 50 - s.errors * 20 + timeBonus);
}
function badges(s) {
  if (!s.end) return [];
  const b = [];
  if (!s.hints.length) b.push('nohint');
  if (!s.errors) b.push('flawless');
  if (s.end - s.start < 10 * 60000) b.push('speedrun');
  if (s.term) b.push('terminal');
  return b;
}
function publicState(s) {
  if (!s) return { started: false, now: Date.now() };
  return {
    started: true, now: Date.now(), start: s.start, end: s.end, duration: DURATION,
    solved: s.solved, fragments: s.frags, hintsSeen: s.hints, hints: s.hints.length, errors: s.errors,
    score: score(s), badges: badges(s), boardSubmitted: s.board,
  };
}

// ---------- Leaderboard (JSON file, best effort) ----------
let board = [];
try { board = JSON.parse(fs.readFileSync(BOARD_FILE, 'utf8')); if (!Array.isArray(board)) board = []; } catch { board = []; }
function persistBoard() {
  fs.mkdir(DATA_DIR, { recursive: true }, () => fs.writeFile(BOARD_FILE, JSON.stringify(board), () => {}));
}
const topBoard = () => board.slice(0, 10).map(({ name, score: sc, time, hints, errors, id }) => ({ name, score: sc, time, hints, errors, id: id.slice(0, 8) }));
const NAME_RE = /^[\p{L}\p{N} _.'-]{2,20}$/u;

// ---------- In-game terminal (100% simulated, whitelist only — no shell is ever run) ----------
const ASSETS = path.join(__dirname, 'public', 'cyber-escape', 'assets');
const PNG_NAME = 'apollo11-archive.png';
const TRANSMISSION = 'RVkgRENGS1ggTVYgQUJBT0NWVkcgSlggRlIgS05IVEhWIExIIElIWFYgVFIgTEtVWFVSVE0gWUpCIE9SWE5UUFlLUg==';
const NOTE = [
  '--- note_oblivion.txt ---',
  'Etape 1 : verrouiller les 3 vitrines.        [OK]',
  'Etape 2 : effacer les noms des lieux.         [OK]',
  'Etape 3 : supprimer les metadonnees images.   [EN COURS…]',
  'Etape 4 : effacement total a minuit.',
  'PS : le stagiaire a encore laisse un commentaire de debug dans la salle du Web.',
];
let pngCache = null;
function pngInfo() {
  if (pngCache) return pngCache;
  const buf = fs.readFileSync(path.join(ASSETS, PNG_NAME));
  const meta = [];
  let off = 8;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (type === 'IHDR') meta.push(['Image Size', `${buf.readUInt32BE(off + 8)}x${buf.readUInt32BE(off + 12)}`]);
    if (type === 'tEXt') {
      const data = buf.subarray(off + 8, off + 8 + len);
      const z = data.indexOf(0);
      meta.push([data.toString('latin1', 0, z), data.toString('latin1', z + 1)]);
    }
    off += 12 + len;
  }
  const strings = (buf.toString('latin1').match(/[\x20-\x7e]{8,}/g) || []).slice(0, 40);
  pngCache = { size: buf.length, meta, strings };
  return pngCache;
}
function runCommand(raw, role) {
  const line = raw.trim().slice(0, 200);
  if (!line) return [];
  const [cmd, ...args] = line.split(/\s+/);
  const file = args.filter((a) => !a.startsWith('-')).pop() || '';
  const files = ['note_oblivion.txt', 'transmission.b64', PNG_NAME];
  switch (cmd) {
    case 'help': return [
      'Commandes disponibles :',
      '  ls                      lister les fichiers des archives',
      '  cat <fichier>           afficher un fichier',
      '  base64 -d <fichier>     décoder un fichier Base64',
      '  exiftool <image>        lire les métadonnées d\'une image',
      '  strings <fichier>       extraire le texte lisible d\'un fichier',
      '  whoami                  votre rôle actuel',
      '  clear                   effacer l\'écran',
    ];
    case 'ls': return [files.join('    ')];
    case 'whoami': return [`museum_role=${role.slice(0, 20)}`];
    case 'pwd': return ['/musee/archives'];
    case 'sudo': return ['Bien essayé. Cet incident sera signalé à OBLIVION.'];
    case 'cat':
      if (file === 'note_oblivion.txt') return NOTE;
      if (file === 'transmission.b64') return [TRANSMISSION];
      if (file === PNG_NAME) return ['cat: fichier binaire — essayez plutôt exiftool ou strings.'];
      return [`cat: ${file || '?'}: fichier introuvable`];
    case 'base64':
      if (!args.includes('-d') && !args.includes('--decode')) return ['Usage : base64 -d <fichier>'];
      if (file === 'transmission.b64') return [Buffer.from(TRANSMISSION, 'base64').toString('utf8')];
      return [`base64: ${file || '?'}: fichier introuvable`];
    case 'exiftool': {
      if (file !== PNG_NAME) return [`exiftool: ${file || '?'}: fichier introuvable ou non pris en charge`];
      const { size, meta } = pngInfo();
      return [['File Name', PNG_NAME], ['File Size', `${size} bytes`], ['File Type', 'PNG'], ...meta]
        .map(([k, v]) => `${k.padEnd(18)}: ${v}`);
    }
    case 'strings':
      if (file === PNG_NAME) return pngInfo().strings;
      if (file === 'note_oblivion.txt') return NOTE;
      if (file === 'transmission.b64') return [TRANSMISSION];
      return [`strings: ${file || '?'}: fichier introuvable`];
    default: return [`${cmd.slice(0, 30)}: commande introuvable. Tapez « help ».`];
  }
}

// ---------- Router ----------
const ip = (req) => req.socket.remoteAddress || 'unknown';
const bad = (res) => () => send(res, 400, { ok: false, message: 'Requête invalide.' });

/** Returns true if the request was handled. */
function handleEscape(req, res) {
  const url = new URL(req.url, 'http://x');
  const route = `${req.method} ${url.pathname}`;
  if (!url.pathname.startsWith('/api/escape/')) return false;

  // Basic CSRF defence for state-changing calls: same-origin JSON only.
  if (req.method === 'POST') {
    const origin = req.headers.origin;
    let foreign = false;
    try { foreign = !!origin && new URL(origin).host !== req.headers.host; } catch { foreign = true; }
    if (foreign) { send(res, 403, { ok: false, message: 'Origine refusée.' }); return true; }
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) { send(res, 415, { ok: false, message: 'JSON attendu.' }); return true; }
  }

  switch (route) {
    case 'POST /api/escape/start': {
      if (rateLimited('s:' + ip(req), 10)) { send(res, 429, { ok: false, message: 'Trop de parties lancées. Patiente une minute.' }); return true; }
      const s = newSession();
      saveSession(req, res, s);
      send(res, 200, publicState(s), { 'Set-Cookie': 'museum_role=; Path=/; Max-Age=0' });
      return true;
    }

    case 'GET /api/escape/state':
      send(res, 200, publicState(loadSession(req)));
      return true;

    // Room 1 — the exhibit reads the visitor's role from a cookie (the in-game vulnerability).
    case 'GET /api/escape/vitrine': {
      const role = readCookies(req).museum_role;
      if (!role) {
        send(res, 403, { open: false, role: 'visitor', message: 'Accès réservé aux conservateurs du musée.' },
          { 'Set-Cookie': 'museum_role=visitor; Path=/; SameSite=Strict; Max-Age=86400' });
      } else if (role.toLowerCase() === 'curator') {
        send(res, 200, { open: true, role: 'curator', message: `Accès conservateur accepté. Sur le socle, une inscription : « Information Management: A Proposal », CERN, 1989. Mot gravé : ${VITRINE_FRAGMENT}` });
      } else {
        send(res, 403, { open: false, role: role.slice(0, 20), message: `Rôle « ${role.slice(0, 20)} » refusé. Accès réservé aux conservateurs du musée.` });
      }
      return true;
    }

    case 'POST /api/escape/hint':
      readJson(req).then((body) => {
        const s = loadSession(req);
        if (!s) return send(res, 401, { ok: false, message: 'Aucune mission en cours.' });
        const room = String(body.room), n = Number(body.n);
        const text = HINTS[room] && HINTS[room][n];
        if (!text) return send(res, 404, { ok: false, message: 'Indice inconnu.' });
        if (!isUnlocked(s, room)) return send(res, 403, { ok: false, message: 'Salle verrouillée.' });
        const id = `${room}-${n}`;
        if (!s.hints.includes(id) && !s.end) s.hints.push(id);
        saveSession(req, res, s);
        send(res, 200, { ok: true, text, state: publicState(s) });
      }).catch(bad(res));
      return true;

    case 'POST /api/escape/check':
      if (rateLimited('c:' + ip(req))) { send(res, 429, { ok: false, message: 'Trop de tentatives. OBLIVION te surveille… réessaie dans une minute.' }); return true; }
      readJson(req).then((body) => {
        const s = loadSession(req);
        if (!s) return send(res, 401, { ok: false, message: 'Aucune mission en cours. Recommence depuis l\'entrée du musée.' });
        const room = String(body.room);
        if (!ANSWERS[room]) return send(res, 400, { ok: false, message: 'Salle inconnue.' });
        if (!isUnlocked(s, room)) return send(res, 403, { ok: false, message: 'Salle verrouillée : termine d\'abord la précédente.' });
        if (s.solved.includes(room)) return send(res, 200, { ok: true, message: MESSAGES[room], state: publicState(s) });
        const answer = normalize(body.answer);
        const ok = ANSWERS[room].some((good) => safeEqual(hash(answer), good));
        if (ok) {
          s.solved.push(room);
          if (room === 'final') s.end = Date.now(); else s.frags[room] = answer;
        } else if (!s.end) {
          s.errors++;
        }
        saveSession(req, res, s);
        send(res, 200, { ok, message: ok ? MESSAGES[room] : pick(TAUNTS), state: publicState(s) });
      }).catch(bad(res));
      return true;

    case 'POST /api/escape/terminal':
      if (rateLimited('t:' + ip(req), 60)) { send(res, 429, { lines: ['Trop de commandes. Respire, OBLIVION ne va nulle part.'] }); return true; }
      readJson(req).then((body) => {
        const s = loadSession(req);
        if (s && !s.term) { s.term = true; saveSession(req, res, s); }
        send(res, 200, { lines: runCommand(String(body.cmd || ''), readCookies(req).museum_role || 'visitor') });
      }).catch(() => send(res, 400, { lines: ['Requête invalide.'] }));
      return true;

    case 'GET /api/escape/leaderboard': {
      const s = loadSession(req);
      send(res, 200, { top: topBoard(), me: s ? s.id.slice(0, 8) : null });
      return true;
    }

    case 'POST /api/escape/leaderboard':
      if (rateLimited('l:' + ip(req), 5)) { send(res, 429, { ok: false, message: 'Doucement !' }); return true; }
      readJson(req).then((body) => {
        const s = loadSession(req);
        if (!s || !s.end) return send(res, 403, { ok: false, message: 'Termine d\'abord la mission.' });
        if (s.board) return send(res, 409, { ok: false, message: 'Score déjà enregistré.' });
        const name = String(body.name || '').trim().replace(/\s+/g, ' ');
        if (!NAME_RE.test(name)) return send(res, 400, { ok: false, message: 'Pseudo : 2 à 20 caractères (lettres, chiffres, espace, _ . \' -).' });
        board.push({ id: s.id, name, score: score(s), time: s.end - s.start, hints: s.hints.length, errors: s.errors, date: new Date(s.end).toISOString() });
        board.sort((a, b) => b.score - a.score || a.time - b.time);
        board = board.slice(0, 200);
        persistBoard();
        s.board = true;
        saveSession(req, res, s);
        send(res, 200, { ok: true, top: topBoard(), me: s.id.slice(0, 8), state: publicState(s) });
      }).catch(bad(res));
      return true;

    default:
      send(res, 404, { ok: false, message: 'Route inconnue.' });
      return true;
  }
}

module.exports = { handleEscape, _test: { normalize, runCommand, score, sign } };
