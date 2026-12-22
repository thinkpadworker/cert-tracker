const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

// data.js is a plain browser script, so run it in a sandbox and read its globals.
const ctx = {};
vm.runInNewContext(fs.readFileSync(__dirname + '/../js/data.js', 'utf8') + ';this.CERTS=CERTS;this.STARTER_CARDS=STARTER_CARDS;this.STUDENT=STUDENT;', ctx);
const { CERTS, STARTER_CARDS, STUDENT } = ctx;

test('every cert has what the app needs', () => {
  const ids = new Set();
  for (const c of CERTS) {
    assert.ok(!ids.has(c.id), `duplicate id ${c.id}`); ids.add(c.id);
    assert.match(c.id, /^[\w-]+$/);
    assert.equal(typeof c.price, 'number', c.id);
    assert.ok(c.hours > 0 && c.diff >= 1 && c.diff <= 5, c.id);
    assert.ok(c.res.length > 0, `${c.id} needs at least one resource (readiness divides by it)`);
    for (const u of [c.url, ...c.res.map(r => r.url)]) assert.match(u, /^https:\/\//, c.id);
  }
});
test('free certs exist and each has starter cards', () => {
  const free = CERTS.filter(c => c.price === 0);
  assert.ok(free.length >= 10);
  for (const c of free) assert.ok(STARTER_CARDS[c.id]?.length, `${c.id} has no starter cards`);
});
test('student offers point at real certs', () => {
  for (const id of Object.keys(STUDENT)) assert.ok(CERTS.some(c => c.id === id), id);
});
