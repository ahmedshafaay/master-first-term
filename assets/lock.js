/* Mr / Ahmed Shafaay - Master's First Term : client-side password lock.
   Runs in the browser and in node (build/verify). No network except the two ciphertext files. */
(function (global) {
  'use strict';

  var WRAP_INFO = 'mft/wrap/v1';
  var VERIFY_TEXT = 'mft-verify-ok';
  var SESSION_KEY = 'mft.session.v1';
  var SESSION_TTL_MS = 24 * 60 * 60 * 1000;
  var IV_BYTES = 12;

  var enc = new TextEncoder();
  var dec = new TextDecoder();

  function subtle() {
    if (!global.crypto || !global.crypto.subtle) throw new Error('no-crypto');
    return global.crypto.subtle;
  }

  function b64decode(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function b64encode(bytes) {
    var u = new Uint8Array(bytes), s = '';
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s);
  }

  /* Typed passwords are normalised the same way every time: NFKC, Arabic/Persian
     digits to ASCII, zero-width chars dropped, whitespace dropped, lower case. */
  function norm(pw) {
    return String(pw == null ? '' : pw)
      .normalize('NFKC')
      .replace(/[\u0660-\u0669]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x06F0 + 48); })
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  /* One expensive PBKDF2 run per login attempt (the person is unknown until it matches). */
  async function deriveBase(password, salt, iterations) {
    var km = await subtle().importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    var bits = await subtle().deriveBits({ name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' }, km, 256);
    return new Uint8Array(bits);
  }

  /* Per-person wrap key: HKDF over the PBKDF2 output with that person's own salt. */
  async function personKey(baseBits, personSalt) {
    var km = await subtle().importKey('raw', baseBits, 'HKDF', false, ['deriveBits']);
    var bits = await subtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: personSalt, info: enc.encode(WRAP_INFO) }, km, 256);
    return subtle().importKey('raw', new Uint8Array(bits), 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  async function gcmDecrypt(aesKey, iv, ct) {
    var pt = await subtle().decrypt({ name: 'AES-GCM', iv: iv }, aesKey, ct);
    return new Uint8Array(pt);
  }

  /* Try one typed password against every person record. Returns {id, key} or null. */
  async function findPerson(keys, password) {
    var pw = norm(password);
    if (!pw) return null;
    var base = await deriveBase(pw, b64decode(keys.kdf.salt), keys.kdf.iterations);
    var people = keys.people || [];
    for (var i = 0; i < people.length; i++) {
      var p = people[i];
      var key = await personKey(base, b64decode(p.personSalt));
      var ok = false;
      try {
        var probe = await gcmDecrypt(key, b64decode(p.checkIv), b64decode(p.check));
        ok = dec.decode(probe) === VERIFY_TEXT;
      } catch (e) { ok = false; }
      if (!ok) continue;
      var unwrapped = await gcmDecrypt(key, b64decode(p.wrapIv), b64decode(p.wrapped));
      return { id: p.id, key: unwrapped };
    }
    return null;
  }

  /* bundle.enc = 12-byte IV || AES-GCM ciphertext of {"v":1,"files":{name:text}} */
  async function decryptBundle(keyBytes, buf) {
    var bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    var iv = bytes.subarray(0, IV_BYTES), ct = bytes.subarray(IV_BYTES);
    var k = await subtle().importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
    var pt = await gcmDecrypt(k, iv, ct);
    var env = JSON.parse(dec.decode(pt));
    if (!env || !env.files) throw new Error('bad-bundle');
    return env.files;
  }

  function toData(files) {
    var out = {};
    Object.keys(files).forEach(function (name) { out[name] = JSON.parse(files[name]); });
    return out;
  }

  async function getJson(url) {
    var r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('http ' + r.status + ' ' + url);
    return r.json();
  }
  async function getBytes(url) {
    var r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('http ' + r.status + ' ' + url);
    return new Uint8Array(await r.arrayBuffer());
  }

  /* Full login: derive once, find the person, unwrap K, decrypt the bundle. */
  async function login(keysUrl, bundleUrl, password) {
    var keys = await getJson(keysUrl);
    var found = await findPerson(keys, password);
    if (!found) return { ok: false };
    var files = await decryptBundle(found.key, await getBytes(bundleUrl));
    return { ok: true, id: found.id, key: found.key, files: files, data: toData(files) };
  }

  function readSession() {
    try {
      var raw = global.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.k || !s.exp) return null;
      if (Date.now() > s.exp) { global.localStorage.removeItem(SESSION_KEY); return null; }
      return { key: b64decode(s.k), exp: s.exp };
    } catch (e) { return null; }
  }
  function writeSession(keyBytes) {
    var s = { k: b64encode(keyBytes), exp: Date.now() + SESSION_TTL_MS };
    try { global.localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }
  function clearSession() {
    try { global.localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  /* app.html boot: reuse today's session, else throw 'locked'. */
  async function boot(bundleUrl) {
    var s = readSession();
    if (!s) throw new Error('locked');
    try {
      return toData(await decryptBundle(s.key, await getBytes(bundleUrl)));
    } catch (e) {
      clearSession();
      throw new Error('locked');
    }
  }

  global.MFT = {
    norm: norm, findPerson: findPerson, decryptBundle: decryptBundle, toData: toData,
    login: login, boot: boot, readSession: readSession, writeSession: writeSession,
    clearSession: clearSession, SESSION_KEY: SESSION_KEY, SESSION_TTL_MS: SESSION_TTL_MS
  };
})(typeof window !== 'undefined' ? window : globalThis);
