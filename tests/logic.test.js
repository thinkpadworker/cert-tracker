const test = require('node:test');
const assert = require('node:assert');
const { schedule, readiness, DAY } = require('../js/logic.js');

test('good answers space the card out', () => {
  let c = schedule({}, 2, 0); assert.equal(c.interval, 1);
  c = schedule(c, 2, 0); assert.equal(c.interval, 3);
  c = schedule(c, 2, 0); assert.equal(c.interval, 8); assert.equal(c.due, 8 * DAY);
});
test('again resets the card', () => {
  const c = schedule({ interval: 20, reps: 4, ease: 2.5 }, 0, 0);
  assert.equal(c.interval, 0); assert.equal(c.reps, 0); assert.equal(c.due, 60000);
});
test('readiness mixes hours, resources and cards', () => {
  const cert = { hours: 10, res: [{ title: 'a' }, { title: 'b' }] };
  assert.equal(readiness(cert, {}, []), 0);
  assert.equal(readiness(cert, { hours: 5, done: ['a'] }, [{ interval: 3 }, {}]), 50);
  assert.equal(readiness(cert, { hours: 99, done: ['a', 'b'] }, [{ interval: 9 }]), 100);
  assert.equal(readiness(cert, { status: 'passed' }, []), 100);
});

const { sortCerts } = require('../js/logic.js');
const certs = [
  { name: 'PCEP', price: 59, hours: 25, diff: 1 },
  { name: 'GitHub Foundations', price: 99, hours: 20, diff: 1 },
  { name: 'Terraform', price: 70.5, hours: 35, diff: 3 },
  { name: 'A+', price: '548', hours: 120, diff: 2 },
];
const names = list => list.map(c => c.name);
test('price high to low puts $99 ahead of $59', () => {
  assert.deepEqual(names(sortCerts(certs, 'price-desc')), ['A+', 'GitHub Foundations', 'Terraform', 'PCEP']);
});
test('price low to high', () => {
  assert.deepEqual(names(sortCerts(certs, 'price')), ['PCEP', 'Terraform', 'GitHub Foundations', 'A+']);
});
test('ties break by name and the input is not changed', () => {
  const tie = [{ name: 'B', price: 99 }, { name: 'A', price: 99 }];
  assert.deepEqual(names(sortCerts(tie, 'price-desc')), ['A', 'B']);
  assert.deepEqual(names(tie), ['B', 'A']);
});
test('price sort can use the student price', () => {
  const priceOf = c => c.name === 'GitHub Foundations' ? 0 : c.price;
  assert.deepEqual(names(sortCerts(certs, 'price', undefined, priceOf)), ['GitHub Foundations', 'PCEP', 'Terraform', 'A+']);
});
