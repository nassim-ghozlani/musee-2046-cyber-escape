// Generates the puzzle assets: the Apollo 11 PNG (with hidden metadata)
// and prints the Room 2 ciphertext. Run once: node tools/make-assets.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

// ---------- Room 2: Vigenère (key TURING) then Base64 ----------
function vigenere(text, key, dir = 1) {
  let j = 0;
  return text.replace(/[A-Z]/g, (c) => {
    const k = key.charCodeAt(j++ % key.length) - 65;
    return String.fromCharCode(((c.charCodeAt(0) - 65 + dir * k + 26) % 26) + 65);
  });
}
const plain = 'LE MUSEE SE SOUVIENT DE LA CABANE DU CODE LE FRAGMENT EST BLETCHLEY';
const cipher = vigenere(plain, 'TURING');
console.log('Room 2 cipher (Vigenere):', cipher);
console.log('Room 2 payload (Base64):', Buffer.from(cipher).toString('base64'));
console.log('Check decrypt:', vigenere(cipher, 'TURING', -1));

// ---------- Room 3: PNG with tEXt metadata ----------
const W = 480, H = 320;
const px = Buffer.alloc(W * H * 3);
const set = (x, y, r, g, b) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = r; px[i + 1] = g; px[i + 2] = b;
};
const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, ...c); };
const disc = (cx, cy, rad, c) => { for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad) set(cx + x, cy + y, ...c); };

// sky + stars (deterministic PRNG)
rect(0, 0, W, H, [6, 8, 20]);
let seed = 1969;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let i = 0; i < 260; i++) { const v = 120 + Math.floor(rnd() * 135); set(Math.floor(rnd() * W), Math.floor(rnd() * 210), v, v, v); }
// Earth
disc(400, 60, 26, [40, 90, 200]);
disc(392, 52, 9, [60, 150, 80]); disc(410, 70, 7, [60, 150, 80]);
// lunar ground with craters
for (let y = 210; y < H; y++) for (let x = 0; x < W; x++) {
  const n = 128 + Math.floor(Math.sin(x * 0.07) * 8 + Math.cos((x + y) * 0.13) * 6 + rnd() * 10);
  set(x, y, n, n, n - 4);
}
for (const [cx, cy, r] of [[70, 260, 22], [330, 290, 16], [440, 245, 12], [180, 300, 10]]) { disc(cx, cy, r, [92, 92, 88]); disc(cx + 3, cy + 3, r - 4, [108, 108, 104]); }
// Lunar Module "Eagle"
rect(210, 190, 60, 26, [200, 170, 60]);            // descent stage (gold foil)
rect(220, 160, 40, 30, [190, 190, 195]);           // ascent stage
rect(234, 168, 12, 10, [30, 30, 40]);              // window
for (let i = 0; i < 26; i++) { set(210 - i, 216 + i, 170, 170, 170); set(270 + i, 216 + i, 170, 170, 170); set(211 - i, 216 + i, 170, 170, 170); set(269 + i, 216 + i, 170, 170, 170); }
rect(178, 241, 14, 3, [170, 170, 170]); rect(290, 241, 14, 3, [170, 170, 170]);
// flag
rect(320, 170, 2, 50, [210, 210, 210]); rect(322, 170, 26, 16, [200, 40, 40]); rect(322, 170, 10, 8, [40, 60, 160]);
// "damage" by OBLIVION: glitch bands
for (const y0 of [40, 120, 185, 275]) for (let y = y0; y < y0 + 3; y++) for (let x = 0; x < W; x++) if (rnd() > 0.35) set(x, y, 255, 0, 90);

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const text = (k, v) => chunk('tEXt', Buffer.from(`${k}\0${v}`, 'latin1'));

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  text('Title', 'Apollo 11 - Lunar Module Eagle - 20/07/1969'),
  text('Author', 'OBLIVION'),
  text('Description', 'Archive corrompue. Le nom du lieu a ete efface de la vitrine.'),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  text('Comment', 'Note interne OBLIVION : supprimer aussi ce champ. Lieu d alunissage = TRANQUILITY BASE. Fragment 3 = TRANQUILITY'),
  chunk('IEND', Buffer.alloc(0)),
]);
const out = path.join(__dirname, '..', 'public', 'cyber-escape', 'assets', 'apollo11-archive.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log('Wrote', out, png.length, 'bytes');
