// Automated tests: gameplay + security. Run: npm test  (node --test, no dependencies)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

process.env.ESCAPE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'escape-test-'));
const { createServer } = require('../server');

let base, server;
test.before(() => new Promise((r) => { server = createServer().listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); }); }));
test.after(() => server.close());

// Minimal cookie-jar client.
function client() {
  const jar = {};
  const call = async (method, p, body, extra = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(body ? { 'content-type': 'application/json' } : {}), ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, headers: res.headers };
  };
  return { jar, call };
}

test('full mission: correct answers, hints counted once, server-side score', async () => {
  const c = client();
  await c.call('POST', '/api/escape/start', {});
  assert.equal((await c.call('POST', '/api/escape/hint', { room: '1', n: 0 })).data.state.hints, 1);
  assert.equal((await c.call('POST', '/api/escape/hint', { room: '1', n: 0 })).data.state.hints, 1, 'same hint twice is counted once');
  const wrong = await c.call('POST', '/api/escape/check', { room: '1', answer: 'nope' });
  assert.equal(wrong.data.ok, false);
  assert.equal(wrong.data.state.errors, 1);
  for (const [room, answer] of [['1', 'hypertext'], ['2', 'Bletchley'], ['3', 'TRANQUILLITY'], ['final', 'bletchley - tranquility - hypertext']]) {
    assert.equal((await c.call('POST', '/api/escape/check', { room, answer })).data.ok, true, room);
  }
  const st = (await c.call('GET', '/api/escape/state')).data;
  assert.ok(st.end);
  assert.equal(st.score, 1000 - 50 - 20 + 290); // 29 full minutes left × 10
});

test('rooms cannot be skipped', async () => {
  const c = client();
  await c.call('POST', '/api/escape/start', {});
  const r = await c.call('POST', '/api/escape/check', { room: 'final', answer: 'BLETCHLEY-TRANQUILITY-HYPERTEXT' });
  assert.equal(r.status, 403);
});

test('final key in the wrong order is rejected', async () => {
  const c = client();
  await c.call('POST', '/api/escape/start', {});
  for (const [room, answer] of [['1', 'HYPERTEXT'], ['2', 'BLETCHLEY'], ['3', 'TRANQUILITY']]) await c.call('POST', '/api/escape/check', { room, answer });
  assert.equal((await c.call('POST', '/api/escape/check', { room: 'final', answer: 'HYPERTEXT-BLETCHLEY-TRANQUILITY' })).data.ok, false);
});

test('forged or tampered session cookie is rejected', async () => {
  const c = client();
  await c.call('POST', '/api/escape/start', {});
  const [payload, sig] = c.jar.escape_s.split('.');
  const s = JSON.parse(Buffer.from(payload, 'base64url').toString());
  s.solved = ['1', '2', '3']; // try to skip to the vault
  c.jar.escape_s = Buffer.from(JSON.stringify(s)).toString('base64url') + '.' + sig;
  const r = await c.call('POST', '/api/escape/check', { room: 'final', answer: 'x' });
  assert.equal(r.status, 401);
});

test('room 1 vulnerability works only with the curator cookie', async () => {
  const c = client();
  assert.equal((await c.call('GET', '/api/escape/vitrine')).status, 403);
  assert.equal(c.jar.museum_role, 'visitor');
  c.jar.museum_role = 'curator';
  const r = await c.call('GET', '/api/escape/vitrine');
  assert.equal(r.data.open, true);
  assert.match(r.data.message, /HYPERTEXT/);
});

test('answers never appear in static files sent to the browser', async () => {
  for (const f of ['/cyber-escape/', '/cyber-escape/game.js', '/cyber-escape/style.css', '/theme.css', '/', '/musee.js', '/musee.css', '/a11y-init.js', '/data/collection.json']) {
    const body = await (await fetch(base + f)).text();
    for (const secret of ['BLETCHLEY', 'TRANQUILITY', 'HYPERTEXT']) assert.ok(!body.toUpperCase().includes(secret), `${secret} leaked in ${f}`);
  }
});

test('terminal is a whitelist: no command injection', async () => {
  const c = client();
  for (const cmd of ['; cat /etc/passwd', 'ls && rm -rf /', '$(whoami)', 'cat ../../server.js', 'cat /etc/passwd']) {
    const lines = (await c.call('POST', '/api/escape/terminal', { cmd })).data.lines.join('\n');
    assert.ok(!/root:|require\(/.test(lines), cmd);
  }
});

test('leaderboard: only finished missions, validated names, one entry per mission', async () => {
  const c = client();
  await c.call('POST', '/api/escape/start', {});
  assert.equal((await c.call('POST', '/api/escape/leaderboard', { name: 'Hacker' })).status, 403);
  for (const [room, answer] of [['1', 'HYPERTEXT'], ['2', 'BLETCHLEY'], ['3', 'TRANQUILITY'], ['final', 'BLETCHLEYTRANQUILITYHYPERTEXT']]) await c.call('POST', '/api/escape/check', { room, answer });
  assert.equal((await c.call('POST', '/api/escape/leaderboard', { name: '<script>alert(1)</script>' })).status, 400);
  assert.equal((await c.call('POST', '/api/escape/leaderboard', { name: 'EPI_404' })).data.ok, true);
  assert.equal((await c.call('POST', '/api/escape/leaderboard', { name: 'Again' })).status, 409);
  const top = (await c.call('GET', '/api/escape/leaderboard')).data.top;
  assert.ok(top.some((e) => e.name === 'EPI_404'));
});

test('CSRF: cross-origin POST and non-JSON bodies are refused', async () => {
  const c = client();
  assert.equal((await c.call('POST', '/api/escape/start', {}, { origin: 'https://evil.example' })).status, 403);
  const r = await fetch(base + '/api/escape/start', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
  assert.equal(r.status, 415);
});

test('security headers, path traversal and malformed URLs', async () => {
  const r = await fetch(base + '/cyber-escape/');
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.notEqual((await fetch(base + '/%2e%2e/escape-api.js')).status, 200);
  assert.equal((await fetch(base + '/%E0%A4%A')).status, 400, 'malformed URL must not crash the server');
  assert.equal((await fetch(base + '/cyber-escape/')).status, 200, 'server still alive');
});

test('session cookie is HttpOnly + SameSite=Strict', async () => {
  const r = await fetch(base + '/api/escape/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  const cookie = r.headers.getSetCookie().find((c) => c.startsWith('escape_s='));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
});
