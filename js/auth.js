/* Accounts for CertTrack. There is no server, so this works like a password-protected diary:
   each person's progress is encrypted with a key made from their password (PBKDF2 -> AES-GCM).
   Without the password the saved data cannot be read, and the password itself is never stored.
   A wrong password fails the AES-GCM integrity check, which is how sign-in is checked.
   Shared by the app and the tests (Node 20+ has the same Web Crypto API). */
const Auth = (() => {
  const subtle = globalThis.crypto.subtle;
  const ITERATIONS = 600000;          // OWASP Password Storage Cheat Sheet: PBKDF2-HMAC-SHA256, 600,000
  const MAX_TRIES = 5, LOCK_MS = 60000; // same 5-try limit as the CollegeTickets verify step
  const enc = new TextEncoder(), dec = new TextDecoder();

  const toB64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const random = n => globalThis.crypto.getRandomValues(new Uint8Array(n));

  const cleanEmail = e => String(e || '').trim().toLowerCase();
  const validEmail = e => /^[^\s@]{1,64}@[^\s@]+\.[a-z]{2,}$/i.test(cleanEmail(e)) && cleanEmail(e).length <= 254;

  /* NIST SP 800-63B-4: at least 15 characters when the password is the only factor, allow at least 64,
     no "must contain a symbol" rules, any characters (spaces and emoji too). */
  function passwordProblem(pw, email) {
    if ([...pw].length < 15) return 'Use at least 15 characters. A few random words works well.';
    if ([...pw].length > 128) return 'Use 128 characters or fewer.';
    if (cleanEmail(pw) === cleanEmail(email)) return 'Do not use your email as your password.';
    if (/^(.)\1+$/.test(pw)) return 'That password is too easy to guess.';
    return null;
  }

  async function deriveKey(password, salt, iterations = ITERATIONS) {
    const base = await subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    // extractable so the open tab can keep the key in sessionStorage (cleared when the tab closes)
    return subtle.deriveKey({ name:'PBKDF2', hash:'SHA-256', salt, iterations }, base,
      { name:'AES-GCM', length:256 }, true, ['encrypt', 'decrypt']);
  }
  async function seal(key, obj) {
    const iv = random(12);
    const data = await subtle.encrypt({ name:'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: toB64(iv), data: toB64(data) };
  }
  async function unseal(key, box) {
    const plain = await subtle.decrypt({ name:'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data));
    return JSON.parse(dec.decode(plain));
  }
  const exportKey = async key => toB64(await subtle.exportKey('raw', key));
  const importKey = raw => subtle.importKey('raw', fromB64(raw), 'AES-GCM', true, ['encrypt', 'decrypt']);

  /* Create an account record (salt, iteration count, encrypted state) and its key. */
  async function create(password, state, iterations = ITERATIONS) {
    const salt = random(16);
    const key = await deriveKey(password, salt, iterations);
    return { key, record: { salt: toB64(salt), iter: iterations, ...(await seal(key, state)), fails: 0, lockUntil: 0 } };
  }
  /* Returns { key, state } or null for a wrong password. */
  async function open(record, password) {
    try {
      const key = await deriveKey(password, fromB64(record.salt), record.iter);
      return { key, state: await unseal(key, record) };
    } catch { return null; }
  }
  /* Slows down guessing in the app. Someone with the device can still copy the data and guess
     offline, which is why the 600,000-iteration key and the 15-character minimum matter more. */
  function afterFail(record, now) {
    const fails = (record.fails || 0) + 1;
    return fails >= MAX_TRIES ? { ...record, fails: 0, lockUntil: now + LOCK_MS } : { ...record, fails };
  }
  const lockedFor = (record, now) => Math.max(0, (record.lockUntil || 0) - now);

  return { ITERATIONS, cleanEmail, validEmail, passwordProblem, create, open, seal, unseal,
    exportKey, importKey, afterFail, lockedFor };
})();
if (typeof module !== 'undefined') module.exports = Auth;
