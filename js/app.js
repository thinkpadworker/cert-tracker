const DEMO = new URLSearchParams(location.search).has('demo');
const DEMO_KEY = 'certtrack-demo', LEGACY_KEY = 'certtrack-v1', ACCOUNTS = 'certtrack-accounts', SESSION = 'certtrack-session';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function freshState() {
  const decks = CERTS.map(c => ({ id: c.id, name: `${c.name} (${c.code})`,
    cards: (STARTER_CARDS[c.id] || []).map(([front, back]) => ({ id: uid(), front, back })) }));
  return { progress: {}, decks };
}
function demoState() {
  const s = freshState(), now = Date.now();
  const set = (id, p) => s.progress[id] = p;
  const done = (id, n) => CERTS.find(c => c.id === id).res.slice(0, n).map(r => r.title);
  set('gh-found', { status:'passed', hours:22, goal:true, done:done('gh-found', 3) });
  set('net-plus', { status:'studying', hours:52, goal:true, done:done('net-plus', 2) });
  set('aws-ccp', { status:'studying', hours:12, goal:true, done:done('aws-ccp', 1) });
  set('ccna', { status:'not', hours:0, goal:true, done:[] });
  s.decks.find(d => d.id === 'net-plus').cards.slice(0, 5).forEach(c => Object.assign(c, { interval:6, reps:3, ease:2.5, seen:true, due: now + 4 * DAY }));
  return s;
}
function readJSON(store, k) { try { return JSON.parse(store.getItem(k)); } catch { return null; } }
const writeJSON = (store, k, v) => store.setItem(k, JSON.stringify(v)); // throws if storage is blocked or full
const accounts = () => readJSON(localStorage, ACCOUNTS) || {};

let state = null, session = null; // session = { email, key } while signed in
let saving = Promise.resolve();   // saves run one after another, so an older save never wins
function save() {
  if (DEMO) { try { writeJSON(localStorage, DEMO_KEY, state); } catch { toast('Could not save on this device'); } return; }
  const { email, key } = session;
  saving = saving.then(async () => {
    const box = await Auth.seal(key, state);
    const all = accounts();
    if (!all[email]) return;
    all[email] = { ...all[email], ...box };
    writeJSON(localStorage, ACCOUNTS, all);
  }).catch(() => toast('Could not save on this device'));
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200);
}

const prog = id => state.progress[id] || (state.progress[id] = { status:'not', hours:0, goal:false, done:[] });
const deck = id => state.decks.find(d => d.id === id);
const ready = c => readiness(c, prog(c.id), (deck(c.id) || { cards:[] }).cards);
const stars = n => `<span class="stars" role="img" aria-label="Difficulty ${n} of 5">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></span>`;
// Widths are set from JS, not a style="" attribute, so the Content-Security-Policy can block inline styles.
const bar = p => `<div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Readiness"><i data-w="${p}"></i></div>`;
const paintBars = root => root.querySelectorAll('.bar i[data-w]').forEach(i => i.style.width = i.dataset.w + '%');
const ext = 'target="_blank" rel="noopener noreferrer"';
const deal = c => state.student ? STUDENT[c.id] : null;
const priceOf = c => deal(c)?.price ?? c.price;
const money = n => n === 0 ? 'Free' : `$${n}`;
const STATUS = { not:'Not started', studying:'Studying', booked:'Exam booked', passed:'Passed' };

/* ---------- Certs tab ---------- */
const filters = { q:'', vendor:'', hours:'', price:'', diff:'', sort:'price', goal:false };
function visibleCerts() {
  const list = CERTS.filter(c =>
    (!filters.q || `${c.name} ${c.code} ${c.vendor}`.toLowerCase().includes(filters.q.toLowerCase())) &&
    (!filters.vendor || c.vendor === filters.vendor) &&
    (!filters.hours || c.hours <= +filters.hours) &&
    (!filters.price || priceOf(c) <= +filters.price) &&
    (!filters.diff || c.diff <= +filters.diff) &&
    (!filters.goal || prog(c.id).goal)
  );
  return sortCerts(list, filters.sort, ready, priceOf);
}
function renderSummary() {
  const goals = CERTS.filter(c => prog(c.id).goal);
  const passed = CERTS.filter(c => prog(c.id).status === 'passed').length;
  const left = goals.filter(c => prog(c.id).status !== 'passed');
  const avg = goals.length ? Math.round(goals.reduce((s, c) => s + ready(c), 0) / goals.length) : 0;
  const cost = left.reduce((s, c) => s + priceOf(c), 0);
  const hrs = left.reduce((s, c) => s + Math.max(c.hours - (prog(c.id).hours || 0), 0), 0);
  $('#summary').innerHTML = goals.length
    ? `<div class="big">${avg}%</div><p>of the way to your ${goals.length} goal cert${goals.length > 1 ? 's' : ''}</p>${bar(avg)}
       <ul class="stats"><li><b>${passed}</b>passed</li><li><b>${Math.round(hrs)}h</b>study left</li><li><b>$${Math.round(cost)}</b>fees left</li></ul>`
    : `<p><b>Pick your goals.</b> Tap ☆ on any cert to track how close you are to it.</p>`;
  paintBars($('#summary'));
}
function certCard(c) {
  const p = prog(c.id), r = ready(c), d = deal(c);
  return `<article class="card" data-id="${c.id}">
    <header><div><small>${esc(c.vendor)} · ${esc(c.code)}</small><h3>${esc(c.name)}</h3></div>
      <button class="star" data-act="goal" aria-pressed="${p.goal}" aria-label="Goal cert">${p.goal ? '★' : '☆'}</button></header>
    <p class="meta">${stars(c.diff)}<span>${d && d.price != null ? `<s>$${c.price}</s> ${money(d.price)}` : money(c.price)}</span><span>~${c.hours}h</span></p>
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}
    ${d ? `<p class="deal">${esc(d.deal)} <a href="${esc(d.url)}" ${ext}>Student offer ↗</a></p>` : ''}
    <div class="ready">${bar(r)}<b>${r}%</b></div>
    <div class="row">
      <label>Status<select data-act="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Hours studied<input data-act="hours" type="number" inputmode="decimal" min="0" max="9999" value="${p.hours || 0}"></label>
    </div>
    <div class="row">
      <a class="btn" href="${esc(c.url)}" ${ext}>Get certified ↗</a>
      <button class="btn alt" data-act="study">Study</button>
    </div></article>`;
}
function renderCerts() {
  renderSummary();
  const list = visibleCerts();
  $('#cert-list').innerHTML = list.map(certCard).join('') || '<p class="empty">No certs match. Loosen a filter.</p>';
  paintBars($('#cert-list'));
  $('#count').textContent = `${list.length} of ${CERTS.length}`;
}

/* ---------- Cards tab ---------- */
let openDeck = null, queue = [], showing = false, studying = false;
function counts(d, now = Date.now()) {
  return { neu: d.cards.filter(c => !c.seen).length,
    learn: d.cards.filter(c => c.seen && !c.interval && c.due <= now + 120000).length,
    due: d.cards.filter(c => c.seen && c.interval && c.due <= now).length };
}
function startStudy() {
  const now = Date.now(), d = deck(openDeck);
  queue = [...d.cards.filter(c => c.seen && c.due <= now), ...d.cards.filter(c => !c.seen).slice(0, 20)];
  if (!queue.length) return toast('Nothing due. Come back later or add cards.');
  studying = true; showing = false; renderCards();
}
const when = ms => ms < DAY ? '1m' : `${Math.round(ms / DAY)}d`;
function renderCards() {
  const el = $('#cards');
  if (!openDeck) {
    el.innerHTML = `<h2>Decks</h2><ul class="decks">${state.decks.map(d => {
      const n = counts(d);
      return `<li><button data-act="open" data-id="${d.id}"><span>${esc(d.name)}<small>${d.cards.length} cards</small></span>
        <span class="counts"><b class="new">${n.neu}</b><b class="learn">${n.learn}</b><b class="due">${n.due}</b></span></button></li>`;
    }).join('')}</ul>
    <form id="deck-form" class="row"><input name="name" required maxlength="80" placeholder="New deck name" aria-label="New deck name"><button class="btn">Add deck</button></form>
    <div class="row"><button class="btn alt" data-act="export">Back up data</button><label class="btn alt">Restore<input id="import" type="file" accept=".json,application/json" hidden></label></div>`;
    return;
  }
  const d = deck(openDeck);
  if (studying) {
    const c = queue[0];
    if (!c) { studying = false; toast('Deck finished for now'); return renderCards(); }
    const now = Date.now();
    el.innerHTML = `<button class="link" data-act="stop">← ${esc(d.name)}</button><p class="count">${queue.length} left</p>
      <div class="flash"><p>${esc(c.front)}</p>${showing ? `<hr><p class="answer">${esc(c.back)}</p>` : ''}</div>
      <div class="grades">${showing
        ? ['Again','Hard','Good','Easy'].map((g, i) => `<button class="g${i}" data-act="grade" data-g="${i}"><small>${when(schedule(c, i, now).due - now)}</small>${g}</button>`).join('')
        : '<button class="btn wide" data-act="show">Show answer</button>'}</div>`;
    return;
  }
  const n = counts(d);
  el.innerHTML = `<button class="link" data-act="back">← All decks</button><h2>${esc(d.name)}</h2>
    <p class="counts"><b class="new">${n.neu} new</b><b class="learn">${n.learn} learning</b><b class="due">${n.due} due</b></p>
    <button class="btn wide" data-act="start">Study now</button>
    <form id="card-form" class="card"><h3>Add a card</h3><textarea name="front" required placeholder="Front (question)" aria-label="Front"></textarea>
      <textarea name="back" required placeholder="Back (answer)" aria-label="Back"></textarea><button class="btn">Add card</button></form>
    <ul class="cardlist">${d.cards.map(c => `<li><div><b>${esc(c.front)}</b><p>${esc(c.back)}</p></div><button data-act="del" data-id="${c.id}" aria-label="Delete card">✕</button></li>`).join('')}</ul>`;
}

/* ---------- Study tab ---------- */
let studyId = 'ccna';
function renderStudy() {
  const c = CERTS.find(x => x.id === studyId), p = prog(c.id);
  const group = (type, title) => {
    const items = c.res.filter(r => r.type === type);
    return items.length ? `<h3>${title}</h3><ul class="res">${items.map(r => `<li>
      <input type="checkbox" data-title="${esc(r.title)}" ${p.done.includes(r.title) ? 'checked' : ''} aria-label="Done: ${esc(r.title)}">
      <a href="${esc(r.url)}" ${ext}>${esc(r.title)} ↗</a></li>`).join('')}</ul>` : '';
  };
  $('#study').innerHTML = `<h2>Study</h2>
    <label>Certification<select id="study-pick">${CERTS.map(x => `<option value="${x.id}" ${x.id === studyId ? 'selected' : ''}>${esc(x.name)} (${esc(x.code)})</option>`).join('')}</select></label>
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}
    <div class="ready">${bar(ready(c))}<b>${ready(c)}%</b></div>
    ${group('video', 'Watch')}${group('read', 'Read and practice')}
    <button class="btn wide" data-act="deck" data-id="${c.id}">Open flashcards</button>`;
  paintBars($('#study'));
}

/* ---------- Tabs and events ---------- */
function show(tab) {
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== 'tab-' + tab);
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  ({ certs: renderCerts, cards: renderCards, study: renderStudy })[tab]();
  window.scrollTo(0, 0);
}
document.querySelector('nav').addEventListener('click', e => {
  const b = e.target.closest('button'); if (b) { studying = false; show(b.dataset.tab); }
});

const vendorSel = $('#f-vendor');
[...new Set(CERTS.map(c => c.vendor))].sort().forEach(v => vendorSel.add(new Option(v, v)));
$('#filters').addEventListener('input', e => {
  if (e.target.id === 'student') { state.student = e.target.checked; save(); return renderCerts(); }
  const f = e.target.dataset.f; if (!f) return;
  filters[f] = f === 'goal' ? e.target.checked : e.target.value; renderCerts();
});

$('#cert-list').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const id = b.closest('.card').dataset.id;
  if (b.dataset.act === 'goal') { prog(id).goal = !prog(id).goal; save(); renderCerts(); }
  if (b.dataset.act === 'study') { studyId = id; show('study'); }
});
$('#cert-list').addEventListener('change', e => {
  const el = e.target, card = el.closest('.card'), act = el.dataset.act; if (!act) return;
  const p = prog(card.dataset.id);
  if (act === 'status') p.status = el.value;
  if (act === 'hours') p.hours = Math.min(9999, Math.max(0, +el.value || 0));
  save();
  // update in place so focus and scroll position stay put
  const r = ready(CERTS.find(c => c.id === card.dataset.id));
  card.querySelector('.bar i').style.width = r + '%';
  card.querySelector('.bar').setAttribute('aria-valuenow', r);
  card.querySelector('.ready b').textContent = r + '%';
  renderSummary();
});

$('#cards').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'open') openDeck = b.dataset.id;
  if (act === 'back') openDeck = null;
  if (act === 'stop') studying = false;
  if (act === 'start') return startStudy();
  if (act === 'show') showing = true;
  if (act === 'grade') {
    const c = queue.shift(), g = +b.dataset.g;
    Object.assign(c, schedule(c, g, Date.now())); save();
    if (g === 0) queue.push(c);
    showing = false;
  }
  if (act === 'del') {
    if (!confirm('Delete this card?')) return;
    const d = deck(openDeck); d.cards = d.cards.filter(c => c.id !== b.dataset.id); save();
  }
  if (act === 'export') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type:'application/json' }));
    a.download = 'certtrack-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  renderCards();
});
$('#cards').addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'deck-form' && data.name.trim()) state.decks.push({ id: uid(), name: data.name.trim(), cards: [] });
  if (e.target.id === 'card-form' && data.front.trim() && data.back.trim()) {
    deck(openDeck).cards.push({ id: uid(), front: data.front.trim(), back: data.back.trim() }); toast('Card added');
  }
  save(); renderCards();
});
function validBackup(s) {
  return s && typeof s.progress === 'object' && Array.isArray(s.decks) &&
    s.decks.every(d => /^[\w-]+$/.test(d.id) && Array.isArray(d.cards) && d.cards.every(c => /^[\w-]+$/.test(c.id))) &&
    Object.values(s.progress).every(p => p && Array.isArray(p.done) && typeof (p.hours || 0) === 'number');
}
$('#cards').addEventListener('change', async e => {
  if (e.target.id !== 'import') return;
  try {
    const file = e.target.files[0];
    if (!file || file.size > 5e6) throw 0; // a real backup is a few hundred KB at most
    const s = JSON.parse(await file.text());
    if (!validBackup(s)) throw 0;
    if (!confirm('Replace your current data with this backup?')) return;
    state = s; save(); renderCards(); toast('Backup restored');
  } catch { toast('That file is not a valid backup'); }
});

$('#study').addEventListener('change', e => {
  if (e.target.id === 'study-pick') studyId = e.target.value;
  else if (e.target.dataset.title) {
    const p = prog(studyId), t = e.target.dataset.title;
    p.done = e.target.checked ? [...p.done, t] : p.done.filter(x => x !== t); save();
  }
  renderStudy();
});
$('#study').addEventListener('click', e => {
  const b = e.target.closest('[data-act="deck"]'); if (b) { openDeck = b.dataset.id; studying = false; show('cards'); }
});

/* ---------- Accounts: sign in, create account, forgot password ---------- */
// Same flow as the CollegeTickets login: one generic "wrong email or password" message,
// "New user? Create an account", confirm password, and a lock after 5 wrong tries.
function renderAuth(mode, msg = '', email = '') {
  const v = esc(email);
  const emailField = auto => `<label>Email<input name="email" type="email" autocomplete="${auto}" maxlength="254" required value="${v}"></label>`;
  const forms = {
    login: `<form data-form="login" class="card authbox"><h2>Sign in</h2>
      <p class="error" role="alert">${esc(msg)}</p>
      ${emailField('username')}
      <label>Password<input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>
      <button class="btn wide">Sign in</button>
      <p><button type="button" class="link" data-auth="register">New user? Create an account</button></p>
      <p><button type="button" class="link" data-auth="forgot">Forgot password?</button></p>
      <p class="count">Just looking? <a href="?demo=1">Try the demo</a></p></form>`,
    register: `<form data-form="register" class="card authbox"><h2>Create account</h2>
      <p class="error" role="alert">${esc(msg)}</p>
      ${emailField('username')}
      <label>Password<input name="password" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></label>
      <small>At least 15 characters. A few random words is easy to remember and hard to guess.</small>
      <label>Confirm password<input name="confirm" type="password" autocomplete="new-password" maxlength="128" required></label>
      <p class="note">Your progress is encrypted with this password and stays on this device. There is no reset:
        if you forget it, the account's data cannot be recovered. Use <b>Back up data</b> on the Cards tab now and then.</p>
      <button class="btn wide">Create account</button>
      <p><button type="button" class="link" data-auth="login">Back to sign in</button></p></form>`,
    forgot: `<form data-form="forgot" class="card authbox"><h2>Forgot password</h2>
      <p class="error" role="alert">${esc(msg)}</p>
      <p>CertTrack has no server, so nobody can reset your password. Your data is encrypted with it.
        If you have a backup file you can delete the account, create it again, and use <b>Restore</b>.</p>
      ${emailField('username')}
      <button class="btn wide danger">Delete this account on this device</button>
      <p><button type="button" class="link" data-auth="login">Back to sign in</button></p></form>`,
  };
  $('#auth').innerHTML = forms[mode];
  $('#auth').hidden = false;
  $('#auth').querySelector(email && mode !== 'forgot' ? 'input[type=password]' : 'input').focus();
}

async function signIn(email, key, s) {
  session = { email, key };
  try { writeJSON(sessionStorage, SESSION, { email, key: await Auth.exportKey(key) }); } catch { /* stays signed in until reload */ }
  startApp(s);
}
// Accounts made before new certs were added get a starter deck for each new cert.
function addMissingDecks(s) {
  CERTS.forEach(c => s.decks.some(d => d.id === c.id) || s.decks.push({ id: c.id, name: `${c.name} (${c.code})`,
    cards: (STARTER_CARDS[c.id] || []).map(([front, back]) => ({ id: uid(), front, back })) }));
  return s;
}
function startApp(s) {
  state = addMissingDecks(s);
  studyId = CERTS.find(c => prog(c.id).goal && prog(c.id).status !== 'passed')?.id || 'ccna';
  $('#auth').hidden = true; $('#auth').innerHTML = ''; // drop the password fields from the page
  document.querySelector('main').hidden = false;
  document.querySelector('nav').hidden = false;
  $('#student').checked = !!state.student;
  if (session) { $('#account').hidden = false; $('#who').textContent = session.email; }
  show('certs');
}

$('#auth').addEventListener('click', e => {
  const b = e.target.closest('[data-auth]');
  if (b) renderAuth(b.dataset.auth, '', $('#auth input[name=email]')?.value || '');
});
$('#auth').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, mode = form.dataset.form, f = Object.fromEntries(new FormData(form));
  const email = Auth.cleanEmail(f.email);
  if (!Auth.validEmail(email)) return renderAuth(mode, 'Enter a valid email address.', f.email);
  const all = accounts(), rec = all[email];
  const btn = form.querySelector('button.btn'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Working…';
  try {
    if (mode === 'login') {
      const wait = rec ? Auth.lockedFor(rec, Date.now()) : 0;
      if (wait) return renderAuth('login', `Too many tries. Wait ${Math.ceil(wait / 1000)} seconds and try again.`, email);
      const opened = rec && await Auth.open(rec, f.password);
      if (!opened || !validBackup(opened.state)) {
        if (rec) { all[email] = Auth.afterFail(rec, Date.now()); writeJSON(localStorage, ACCOUNTS, all); }
        const locked = rec && Auth.lockedFor(all[email], Date.now());
        return renderAuth('login', locked ? `Too many tries. Wait ${Math.ceil(locked / 1000)} seconds and try again.` : 'Wrong email or password.', email);
      }
      all[email] = { ...rec, fails: 0, lockUntil: 0 }; writeJSON(localStorage, ACCOUNTS, all);
      return await signIn(email, opened.key, opened.state);
    }
    if (mode === 'register') {
      if (rec) return renderAuth('register', 'That account already exists. Please sign in.', email);
      const problem = Auth.passwordProblem(f.password, email);
      if (problem) return renderAuth('register', problem, email);
      if (f.password !== f.confirm) return renderAuth('register', 'The passwords do not match.', email);
      const legacy = readJSON(localStorage, LEGACY_KEY);
      const move = validBackup(legacy) && confirm('This device has CertTrack progress from before accounts existed. Move it into this account?');
      const { key, record } = await Auth.create(f.password, move ? legacy : freshState());
      const now = accounts(); now[email] = record; writeJSON(localStorage, ACCOUNTS, now);
      if (move) localStorage.removeItem(LEGACY_KEY); // the old copy was not encrypted
      return await signIn(email, key, await Auth.unseal(key, record));
    }
    if (mode === 'forgot') {
      if (!rec) return renderAuth('forgot', 'No account with that email on this device.', email);
      if (!confirm(`Delete ${email} and all of its progress on this device? This cannot be undone.`)) return renderAuth('forgot', '', email);
      delete all[email]; writeJSON(localStorage, ACCOUNTS, all);
      return renderAuth('login', 'Account deleted.');
    }
  } catch {
    renderAuth(mode, 'Could not save on this device. Private browsing can block storage.', email);
  } finally { btn.disabled = false; btn.textContent = label; }
});
$('#signout').addEventListener('click', async () => {
  await saving;
  try { sessionStorage.removeItem(SESSION); } catch { /* nothing to clear */ }
  location.replace(location.pathname); // a fresh page load wipes the key and data from memory
});

async function boot() {
  if (DEMO) {
    const s = readJSON(localStorage, DEMO_KEY);
    return startApp(validBackup(s) ? s : demoState());
  }
  const saved = readJSON(sessionStorage, SESSION), rec = saved && accounts()[saved.email];
  if (rec) {
    try {
      const key = await Auth.importKey(saved.key), s = await Auth.unseal(key, rec);
      if (validBackup(s)) { session = { email: saved.email, key }; return startApp(s); }
    } catch { /* stale session: ask for the password */ }
  }
  renderAuth(Object.keys(accounts()).length ? 'login' : 'register');
}

$('#demo-banner').hidden = !DEMO;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
