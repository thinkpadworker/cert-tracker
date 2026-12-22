const test = require('node:test');
const assert = require('node:assert');
const Auth = require('../js/auth.js');

const state = { progress: { ccna: { hours: 3, done: [] } }, decks: [] };

test('right password opens the account, wrong one does not', async () => {
  const { record } = await Auth.create('correct horse battery staple', state, 1000);
  assert.deepEqual((await Auth.open(record, 'correct horse battery staple')).state, state);
  assert.equal(await Auth.open(record, 'correct horse battery stapler'), null);
});
test('the saved record holds no readable progress or password', async () => {
  const { record } = await Auth.create('correct horse battery staple', state, 1000);
  const raw = JSON.stringify(record);
  assert.ok(!raw.includes('ccna') && !raw.includes('horse'));
});
test('new accounts use the OWASP PBKDF2 work factor', async () => {
  const { record } = await Auth.create('correct horse battery staple', state);
  assert.equal(record.iter, 600000);
});
test('password rules follow NIST length guidance, not symbol rules', () => {
  assert.ok(Auth.passwordProblem('short1!', 'a@b.co'));
  assert.equal(Auth.passwordProblem('purple monkey dishwasher', 'a@b.co'), null);
  assert.ok(Auth.passwordProblem('aaaaaaaaaaaaaaaaaaa', 'a@b.co'));
  assert.ok(Auth.passwordProblem('sam.harrington@x.io', 'Sam.Harrington@x.io'));
});
test('five wrong tries locks sign-in for a minute', () => {
  let r = { fails: 0, lockUntil: 0 };
  for (let i = 0; i < 4; i++) r = Auth.afterFail(r, 0);
  assert.equal(Auth.lockedFor(r, 0), 0);
  r = Auth.afterFail(r, 0);
  assert.equal(Auth.lockedFor(r, 1000), 59000);
  assert.equal(Auth.lockedFor(r, 61000), 0);
});
test('email check', () => {
  assert.ok(Auth.validEmail(' First.Last@College.edu '));
  assert.ok(!Auth.validEmail('not-an-email'));
  assert.equal(Auth.cleanEmail(' A@B.CO '), 'a@b.co');
});
