/* Pure functions, shared by the app and the tests. */
const DAY = 86400000;

/* Simplified SM-2 spaced repetition, like Anki. grade: 0 again, 1 hard, 2 good, 3 easy */
function schedule(card, grade, now) {
  let { ease = 2.5, interval = 0, reps = 0 } = card;
  if (grade === 0) return { ...card, ease: Math.max(1.3, ease - 0.2), interval: 0, reps: 0, due: now + 60000, seen: true };
  if (grade === 1) { ease = Math.max(1.3, ease - 0.15); interval = reps ? Math.max(1, Math.round(interval * 1.2)) : 1; }
  if (grade === 2) interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(interval * ease);
  if (grade === 3) { interval = reps === 0 ? 4 : Math.round(Math.max(interval, 1) * ease * 1.3); ease += 0.15; }
  interval = Math.min(interval, 365);
  return { ...card, ease, interval, reps: reps + 1, due: now + interval * DAY, seen: true };
}

/* Readiness 0-100: 40% study hours, 30% resources done, 30% cards learned. Passed = 100. */
function readiness(cert, progress, cards) {
  if (progress.status === 'passed') return 100;
  const hours = Math.min((progress.hours || 0) / cert.hours, 1);
  const res = cert.res.filter(r => (progress.done || []).includes(r.title)).length / cert.res.length;
  const learned = cards.length ? cards.filter(c => c.interval >= 3).length / cards.length : 0;
  return Math.round(40 * hours + 30 * res + 30 * learned);
}
/* Sort the cert list. Prices go through Number() so a price typed as "99" still sorts as a number.
   Ties fall back to the name, so the order never jumps around between renders. */
const SORTS = {
  diff: (a, b) => a.diff - b.diff || a.hours - b.hours,
  hours: (a, b) => a.hours - b.hours,
};
/* priceOf lets the app sort by the student price when the student toggle is on. */
function sortCerts(list, sort, readyOf, priceOf = c => c.price) {
  const p = c => Number(priceOf(c));
  const cmp = sort === 'ready' ? (a, b) => readyOf(b) - readyOf(a)
    : sort === 'price' ? (a, b) => p(a) - p(b)
    : sort === 'price-desc' ? (a, b) => p(b) - p(a)
    : SORTS[sort] || SORTS.diff;
  return [...list].sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name));
}
if (typeof module !== 'undefined') module.exports = { schedule, readiness, sortCerts, DAY };
