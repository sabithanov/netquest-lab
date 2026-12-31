// Port mirroring and packet capture: what passes a watched port is copied to a list, or to the computer behind the observing port.
import { get, has, list } from './config.js';
import { peer, rifOf, egress } from './l2.js';
import { acl, mqcFind } from './l3.js';
import { parse4 } from './ip.js';
import { flowSeen } from './mgmt.js';

const MAX = 600, put = (a, x) => { a.push(x); if (a.length > MAX) a.splice(0, a.length - MAX); };
export const observer = (d, n) => { const o = get(d.cfg, 'observe-port ' + (n ?? 1)); return o ? d.ports.find(p => p.name === o.x) : null; };
function copies(d, port, dir, q) {                                                  // the numbers of the observing ports for this packet
  const o = new Set(), w = dir === 'in' ? 'inbound' : 'outbound'; for (const n of new Set([d.cfg.s['if ' + port.name], rifOf(port)?.node].filter(Boolean))) {
    for (const x of list(n, 'port-mirroring ')) if (x[w] || x.both) o.add(x.n ?? 1); for (const [c, sc] of [[n, 0], [d.cfg, 1]]) { void sc; for (const x of list(c, `traffic-mirror ${w} `)) { const a = /acl (?:name )?(\S+)/.exec(x.x), t = /observe-port (\d+)/.exec(x.x); if (!a || acl(d, a[1], q) === 'permit') o.add(+(t?.[1] ?? 1)); } }
    const t = get(n, 'traffic-policy ' + w), m = t && mqcFind(d, t.name, q), b = m && get(m.be, 'mirroring'); if (b) o.add(b.v ?? 1);
  } return o;
}
export function tap(net, a, b, t) {
  if (!t.q) return; const ra = a.dev.cfg && rifOf(a), tag = ra?.l2 ? (t.v ? (egress(ra, t.v, []) || [])[0] : undefined) : t.v; flowSeen(a.dev, a, 'outbound', t.q, 1, 98, tag); flowSeen(b.dev, b, 'inbound', t.q, 1, 98, tag); for (const [port, dir] of [[a, 'out'], [b, 'in']]) { const d = port.dev; if (port.cap) put(port.cap, { t: net.now(), dir, q: t.q, sm: t.sm, dm: t.dm, v: tag }); if (!d.cfg || d.kind === 'ap' || !Object.keys(d.cfg.e).some(k => k.startsWith('observe-port'))) continue; for (const n of copies(d, port, dir, t.q)) { const p = observer(d, n), h = p?.link && p.up ? peer(p)?.dev : null; if (h?.kind === 'host') put(h.rt.cap ??= [], { t: net.now(), dir, q: t.q, sm: t.sm, dm: t.dm, v: tag, at: `${d.name} ${port.short}` }); } }
}

// ------------------------------------------------------------------ the list in a file that Wireshark opens (.pcap)
export function pcap(l) {
  const out = [], u8 = [], w16 = v => u8.push((v >> 8) & 255, v & 255), w32 = v => u8.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255), mac = m => { for (const x of (m || '0000-0000-0000').replace(/-/g, '').match(/../g)) u8.push(parseInt(x, 16)); }, le = (v, n) => { const o = []; for (let i = 0; i < n; i++) { o.push(v & 255); v = Math.floor(v / 256); } return o; };
  out.push(0xd4, 0xc3, 0xb2, 0xa1, 2, 0, 4, 0, ...le(0, 4), ...le(0, 4), ...le(65535, 4), ...le(1, 4)); const sum = (b, i, n) => { let s = 0; for (let k = 0; k < n; k += 2) s += (b[i + k] << 8) + (b[i + k + 1] ?? 0); while (s > 65535) s = (s & 65535) + (s >>> 16); return ~s & 65535; };
  const PN = { icmp: 1, tcp: 6, udp: 17, gre: 47, esp: 50, ah: 51, ospf: 89, vrrp: 112 }; for (const x of l) {
    const q = x.q; if (typeof q.src !== 'number' && typeof q.src !== 'bigint') continue; u8.length = 0; mac(x.dm); mac(x.sm); if (x.v && x.v !== 1) { w16(0x8100); w16(x.v); } const v6 = typeof q.src === 'bigint', tcp = q.proto === 'tcp', icmp = q.proto === 'icmp', body = tcp ? 20 : icmp ? 40 : 8 + 32, ex = PN[q.proto] ?? 17; w16(v6 ? 0x86dd : 0x0800); const ip = u8.length;
    if (v6) { w32(0x60000000); w16(body); u8.push(icmp ? 58 : ex, q.ttl ?? 64); for (const a of [q.src, q.dst]) for (let i = 15; i >= 0; i--) u8.push(Number((a >> BigInt(i * 8)) & 255n)); } else { u8.push(0x45, (q.dscp ?? 0) << 2); w16(20 + body); w16(l.indexOf(x) & 65535); w16(0); u8.push(q.ttl ?? 64, ex); w16(0); w32(q.src); w32(q.dst); const c = sum(u8, ip, 20); u8[ip + 10] = c >> 8; u8[ip + 11] = c & 255; }
    const h = u8.length; if (icmp) { u8.push(v6 ? (q.type === 8 ? 128 : q.type === 0 ? 129 : 1) : q.type ?? 8, 0); w16(0); w16((q.type === 0 ? q.dp : q.sp) || 1); w16(1); for (let i = 0; i < 32; i++) u8.push(97 + (i % 23)); const c = sum(u8, h, body); u8[h + 2] = c >> 8; u8[h + 3] = c & 255; } else if (tcp) { w16(q.sp || 0); w16(q.dp || 0); w32(1); w32(q.est ? 2 : 0); u8.push(0x50, q.est ? 0x12 : 0x02); w16(8192); w16(0); w16(0); } else { w16(q.sp || 0); w16(q.dp || 0); w16(body); w16(0); for (let i = 0; i < 32; i++) u8.push(0); }
    const s = Math.floor(x.t), us = Math.floor((x.t % 1) * 1e6); out.push(...le(s, 4), ...le(us, 4), ...le(u8.length, 4), ...le(u8.length, 4), ...u8);
  } return Uint8Array.from(out);
}
export const infoOf = q => { const P = { 21: 'FTP', 22: 'SSH', 23: 'TELNET', 49: 'TACACS+', 53: 'DNS', 67: 'DHCP', 80: 'HTTP', 123: 'NTP', 161: 'SNMP', 162: 'SNMP trap', 179: 'BGP', 443: 'HTTPS', 514: 'Syslog', 1812: 'RADIUS' }, app = P[q.dp] || P[q.sp]; return q.proto === 'icmp' ? { p: 'ICMP', i: { 0: 'Echo (ping) reply', 8: 'Echo (ping) request', 11: 'Time-to-live exceeded', 3: 'Destination unreachable' }[q.type] || 'ICMP' } : { p: app && (q.proto === 'tcp' || q.proto === 'udp') ? app : String(q.proto || 'ip').toUpperCase(), i: q.sp !== undefined && (q.proto === 'tcp' || q.proto === 'udp') ? `${q.sp} → ${q.dp}${q.proto === 'tcp' ? (q.est ? ' [SYN, ACK]' : ' [SYN]') : ''}` : '' }; }; void has; void parse4;
