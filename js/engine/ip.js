// IPv4 addresses are unsigned 32-bit numbers, IPv6 addresses are BigInt.

export function parse4(s) {
  if (typeof s !== 'string') return null;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (!m) return null;
  let r = 0;
  for (let i = 1; i < 5; i++) { const b = +m[i]; if (b > 255) return null; r = r * 256 + b; }
  return r >>> 0;
}
export const ip4 = s => { const r = parse4(s); if (r === null) throw new Error('bad IPv4 ' + s); return r; };
export const str4 = a => `${a >>> 24}.${(a >>> 16) & 255}.${(a >>> 8) & 255}.${a & 255}`;
export const mask4 = l => (l <= 0 ? 0 : l >= 32 ? 0xffffffff : (0xffffffff << (32 - l)) >>> 0);
export const net4 = (a, l) => (a & mask4(l)) >>> 0;
export const same4 = (a, b, l) => net4(a, l) === net4(b, l);
export const wild4 = (a, net, wc) => ((a & ~wc) >>> 0) === ((net & ~wc) >>> 0);
export const bcast4 = (a, l) => (net4(a, l) | ~mask4(l)) >>> 0;

// "24" or "255.255.255.0" -> 24
export function parseMask(s) {
  if (/^\d{1,2}$/.test(s)) { const n = +s; return n <= 32 ? n : null; }
  const m = parse4(s);
  if (m === null) return null;
  return maskLen(m);
}
export function maskLen(m) {
  let l = 0, zero = false;
  for (let i = 31; i >= 0; i--) {
    if ((m >>> i) & 1) { if (zero) return null; l++; } else zero = true;
  }
  return l;
}
export const classful = a => (a < 0x80000000 ? 8 : a < 0xc0000000 ? 16 : a < 0xe0000000 ? 24 : 32);

// ---- IPv6
export function parse6(s) {
  if (typeof s !== 'string' || !/^[0-9a-fA-F:.]+$/.test(s) || !s.includes(':')) return null;
  let tail = null;
  const v4 = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (v4) { const a = parse4(v4[2]); if (a === null) return null; s = v4[1] + (a >>> 16).toString(16) + ':' + (a & 0xffff).toString(16); }
  const dbl = s.split('::');
  if (dbl.length > 2) return null;
  const grp = t => (t === '' ? [] : t.split(':'));
  let head = grp(dbl[0]);
  if (dbl.length === 2) { tail = grp(dbl[1]); const n = 8 - head.length - tail.length; if (n < 0) return null; head = [...head, ...Array(n).fill('0'), ...tail]; }
  if (head.length !== 8) return null;
  let r = 0n;
  for (const g of head) { if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null; r = (r << 16n) | BigInt(parseInt(g, 16)); }
  return r;
}
export function str6(a) {
  const g = [];
  for (let i = 7; i >= 0; i--) g.push(Number((a >> BigInt(i * 16)) & 0xffffn));
  let bs = -1, bl = 1;
  for (let i = 0; i < 8;) {
    if (g[i]) { i++; continue; }
    let j = i; while (j < 8 && !g[j]) j++;
    if (j - i > bl) { bs = i; bl = j - i; }
    i = j;
  }
  const h = x => x.toString(16).toUpperCase();
  if (bs < 0) return g.map(h).join(':');
  return g.slice(0, bs).map(h).join(':') + '::' + g.slice(bs + bl).map(h).join(':');
}
const ALL6 = (1n << 128n) - 1n;
export const mask6 = l => (l <= 0 ? 0n : (ALL6 << BigInt(128 - l)) & ALL6);
export const net6 = (a, l) => a & mask6(l);
export const same6 = (a, b, l) => net6(a, l) === net6(b, l);
export const isLinkLocal = a => (a >> 118n) === 0x3fan;                    // FE80::/10
export const isMcast6 = a => (a >> 120n) === 0xffn;

// one interface for both families: V.of(address)
export const V4 = { v: 4, bits: 32, str: str4, net: net4, same: same4, mask: mask4 };
export const V6 = { v: 6, bits: 128, str: str6, net: net6, same: same6, mask: mask6 };
export const famOf = a => (typeof a === 'bigint' ? V6 : V4);
export const strIp = a => (typeof a === 'bigint' ? str6(a) : str4(a));

// ---- MAC addresses: 48-bit numbers as "xxxx-xxxx-xxxx"
export function parseMac(s) {
  const h = String(s || '').replace(/[-:.\s]/g, '').toLowerCase();
  return /^[0-9a-f]{12}$/.test(h) ? `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8)}` : null;
}
export function macAdd(mac, n) {
  const v = BigInt('0x' + mac.replace(/-/g, '')) + BigInt(n);
  return parseMac(v.toString(16).padStart(12, '0').slice(-12));
}
export const macNum = mac => parseInt(mac.replace(/-/g, ''), 16);
export function eui64(prefix, mac) {
  const h = mac.replace(/-/g, '');
  const id = BigInt('0x' + h.slice(0, 6) + 'fffe' + h.slice(6)) ^ (2n << 56n);
  return (prefix & mask6(64)) | id;
}
export const linkLocalOf = mac => eui64(0xfe80n << 112n, mac);

// "10 20 to 30" <-> sorted list
export function rangesText(list, to = ' to ') {
  const l = [...list].sort((a, b) => a - b), r = [];
  for (let i = 0; i < l.length;) {
    let j = i; while (j + 1 < l.length && l[j + 1] === l[j] + 1) j++;
    if (j === i) r.push(String(l[i]));
    else if (j === i + 1 && to === ' to ') r.push(String(l[i]), String(l[j]));
    else r.push(l[i] + to + l[j]);
    i = j + 1;
  }
  return r.join(' ');
}
export const hash32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
