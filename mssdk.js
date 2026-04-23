const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-.";
const PREFIX_LEN = 4;
const DELTA = 0x9E3779B9;
const PREFIX_CHARSET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function b64Decode(encoded) {
  const t = new Uint8Array(128).fill(0xFF);
  for (let i = 0; i < ALPHABET.length; i++) t[ALPHABET.charCodeAt(i)] = i;
  const out = [];
  let i = 0;
  while (i < encoded.length) {
    const a = t[encoded.charCodeAt(i++)];
    const b = i < encoded.length ? t[encoded.charCodeAt(i++)] : 0;
    const c = i < encoded.length ? t[encoded.charCodeAt(i++)] : 0xFF;
    const d = i < encoded.length ? t[encoded.charCodeAt(i++)] : 0xFF;
    if (a === 0xFF || b === 0xFF) break;
    out.push((a << 2) | (b >> 4));
    if (c !== 0xFF) out.push(((b & 0x0F) << 4) | (c >> 2));
    if (d !== 0xFF) out.push(((c & 0x03) << 6) | d);
  }
  return Buffer.from(out);
}

function b64Encode(input) {
  let out = "";
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "latin1");
  for (let i = 0; i < buf.length; i += 3) {
    const a = buf[i];
    const b = i + 1 < buf.length ? buf[i + 1] : 0;
    const c = i + 2 < buf.length ? buf[i + 2] : 0;
    const tri = (a << 16) | (b << 8) | c;
    out += ALPHABET[(tri >> 18) & 0x3F];
    out += ALPHABET[(tri >> 12) & 0x3F];
    out += i + 1 < buf.length ? ALPHABET[(tri >> 6) & 0x3F] : "=";
    out += i + 2 < buf.length ? ALPHABET[tri & 0x3F] : "=";
  }
  return out;
}

function u32(n) { return n >>> 0; }

function mx(sum, y, z, p, e, k) {
  return u32((((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^ ((sum ^ y) + (k[(3 & p) ^ e] ^ z)));
}

function str2longs(str, incLen) {
  const len = str.length;
  let n = len >> 2;
  if (len & 3) n++;
  const r = new Array(incLen ? n + 1 : n);
  for (let i = 0; i < n; i++) r[i] = 0;
  if (incLen) r[n] = len;
  for (let i = 0; i < len; i++) r[i >> 2] |= str.charCodeAt(i) << ((i & 3) << 3);
  return r;
}

function longs2str(longs, incLen) {
  const n = longs.length;
  let total = n << 2;
  if (incLen) {
    const last = longs[n - 1];
    if (last < (total -= 4) - 3 || last > total) return null;
    total = last;
  }
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push(String.fromCharCode(longs[i] & 0xFF, (longs[i] >>> 8) & 0xFF, (longs[i] >>> 16) & 0xFF, (longs[i] >>> 24) & 0xFF));
  }
  return incLen ? parts.join("").substring(0, total) : parts.join("");
}

function xxteaEncrypt(data, key) {
  const n = data.length, last = n - 1;
  let z = data[last], y, sum = 0, e;
  for (let r = 0 | Math.floor(6 + 52 / n); r > 0; r--) {
    sum = u32(sum + DELTA);
    e = (sum >>> 2) & 3;
    for (let p = 0; p < last; p++) { y = data[p + 1]; z = data[p] = u32(data[p] + mx(sum, y, z, p, e, key)); }
    y = data[0];
    z = data[last] = u32(data[last] + mx(sum, y, z, last, e, key));
  }
  return data;
}

function xxteaDecrypt(data, key) {
  const n = data.length, last = n - 1;
  let z, y = data[0];
  let sum = u32(Math.floor(6 + 52 / n) * DELTA);
  while (sum !== 0) {
    const e = (sum >>> 2) & 3;
    for (let p = last; p > 0; p--) { z = data[p - 1]; y = data[p] = u32(data[p] - mx(sum, y, z, p, e, key)); }
    z = data[last];
    y = data[0] = u32(data[0] - mx(sum, y, z, 0, e, key));
    sum = u32(sum - DELTA);
  }
  return data;
}

function utf8Encode(str) {
  if (/^[\x00-\x7f]*$/.test(str)) return str;
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(str.charAt(i));
    else if (c < 0x800) out.push(String.fromCharCode(0xC0 | (c >> 6), 0x80 | (c & 0x3F)));
    else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
      const c2 = str.charCodeAt(i + 1);
      if (c2 >= 0xDC00 && c2 <= 0xDFFF) {
        const cp = 0x10000 + (((c & 0x3FF) << 10) | (c2 & 0x3FF));
        out.push(String.fromCharCode(0xF0 | ((cp >> 18) & 0x3F), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F)));
        i++;
        continue;
      }
    } else {
      out.push(String.fromCharCode(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F)));
    }
  }
  return out.join("");
}

function padKey(k) { while (k.length < 4) k.push(0); return k; }

function _encrypt(data, key) {
  if (data == null || data.length === 0) return data;
  return longs2str(xxteaEncrypt(str2longs(utf8Encode(data), true), padKey(str2longs(utf8Encode(key), false))), false);
}

function _decrypt(data, key) {
  if (data == null || data.length === 0) return data;
  return longs2str(xxteaDecrypt(str2longs(data, false), padKey(str2longs(utf8Encode(key), false))), true);
}

function randomPrefix() {
  let p = "";
  for (let i = 0; i < PREFIX_LEN; i++) p += PREFIX_CHARSET[Math.floor(Math.random() * PREFIX_CHARSET.length)];
  return p;
}

function encrypt(json, prefix) {
  const str = typeof json === "string" ? json : JSON.stringify(json);
  prefix = prefix || randomPrefix();
  return prefix + b64Encode(_encrypt(str, prefix));
}

function decrypt(header) {
  header = header.trim();
  const prefix = header.slice(0, PREFIX_LEN);
  const payload = header.slice(PREFIX_LEN).replace(/=+$/, "");
  const decoded = b64Decode(payload);
  const bin = Array.from(decoded).map(b => String.fromCharCode(b)).join("");
  const plain = _decrypt(bin, prefix);
  if (plain === null) return null;
  try { return JSON.parse(plain); } catch { return null; }
}

module.exports = { encrypt, decrypt };
