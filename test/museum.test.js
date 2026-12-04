// Museum app: the collection data must stay coherent with the national subject (2006–2046).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const db = require(path.join(__dirname, '..', 'public', 'data', 'collection.json'));

const TODAY = 2026;
const ids = new Set(db.items.map((i) => i.id));
const rooms = new Set(db.rooms.map((r) => r.id));

test('every piece is complete, in a real room, dated 2006 to 2046', () => {
  assert.equal(ids.size, db.items.length, 'duplicate ids');
  for (const it of db.items) {
    for (const k of ['id', 'title', 'who', 'text', 'simple']) assert.ok(typeof it[k] === 'string' && it[k].trim(), `${it.id}: ${k} missing`);
    assert.match(it.id, /^[a-z0-9-]+$/, `${it.id}: id must be url-safe`);
    assert.ok(rooms.has(it.room), `${it.id}: unknown room ${it.room}`);
    assert.ok(Number.isInteger(it.year) && it.year >= 2006 && it.year <= 2046, `${it.id}: year ${it.year}`);
    assert.ok(it.simple.length < it.text.length, `${it.id}: easy-read text should be shorter`);
  }
});

test('fiction is labelled exactly on pieces after today', () => {
  for (const it of db.items) assert.equal(!!it.fiction, it.year > TODAY, `${it.id} (${it.year}) fiction flag`);
});

test('every room has pieces and every tour points to existing pieces', () => {
  for (const r of db.rooms) assert.ok(db.items.some((i) => i.room === r.id), `room ${r.id} is empty`);
  for (const t of db.tours) {
    assert.ok(t.items.length >= 3, `tour ${t.id} too short`);
    for (const id of t.items) assert.ok(ids.has(id), `tour ${t.id}: unknown piece ${id}`);
  }
  assert.ok(db.tours.find((t) => t.id === 'futur').items.every((id) => db.items.find((i) => i.id === id).fiction));
});
