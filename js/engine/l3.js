// Layer 3: ACLs, NAT, firewall zones, tunnels, IPsec and the packet's walk from device to device.
import { get, has, kids, list } from './config.js';
import { V6, famOf, strIp, wild4, net4, same4, bcast4, isLinkLocal, hash32 } from './ip.js';
import { flood, rifOf, outPort, peer, ownMap } from './l2.js';
import { frameCheck, learns, urpf, portalGate } from './guard.js';
import { DSCP } from './dscp.js';
import { silent } from './mgmt.js';
import { tap } from './capture.js';

// ------------------------------------------------------------------ ACL
export const PORTS = { ftp: 21, 'ftp-data': 20, ssh: 22, telnet: 23, smtp: 25, domain: 53, dns: 53, bootps: 67, bootpc: 68, tftp: 69, www: 80, http: 80, pop3: 110, ntp: 123, snmp: 161, snmptrap: 162, bgp: 179, https: 443, syslog: 514, rip: 520, radius: 1812 };
export const PORT_NAME = { 21: 'ftp', 20: 'ftp-data', 23: 'telnet', 25: 'smtp', 53: 'domain', 67: 'bootps', 68: 'bootpc', 69: 'tftp', 80: 'www', 110: 'pop3', 161: 'snmp', 162: 'snmptrap', 179: 'bgp', 514: 'syslog', 520: 'rip' };
const portOk = (c, p) => !c || (c.op === 'eq' ? p === c.a : c.op === 'neq' ? p !== c.a : c.op === 'gt' ? p > c.a : c.op === 'lt' ? p < c.a : p >= c.a && p <= c.b);
export function timeActive(d, name, now = new Date()) {
  const n = d.cfg.s['timerange ' + name]; if (!n) return false;
  const dn = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][now.getDay()], m = now.getHours() * 60 + now.getMinutes();
  return Object.values(n.e).some(({ a }) => { if (!a.days) return true; const hm = t => +t.split(':')[0] * 60 + +t.split(':')[1]; return a.days.includes(dn) && m >= hm(a.from) && m < hm(a.to); });
}
export const aclNode = (d, id) => (typeof id === 'string' && id.startsWith('6:')) ? d.cfg.s['acl6 ' + id.slice(2)] || kids(d.cfg, 'acl6').find(n => n.name === id.slice(2)) || null : d.cfg.s['acl ' + id] || kids(d.cfg, 'acl').find(n => n.num === +id || n.name === id) || null;
export const aclRules = n => { const r = list(n, 'rule '); return get(n, 'match-order')?.v === 'auto' ? r : r.sort((a, b) => a.id - b.id); };
export function ruleHit(d, r, p) {
  if (r.vlan && r.vlan !== p.vlan) return false;
  if (r.l2) return !(r.smac && r.smac !== p.smac) && !(r.dmac && r.dmac !== p.dmac);
  if ((typeof p.src === 'bigint') !== !!r.v6) return false;
  if (r.proto && r.proto !== 'ip' && r.proto !== p.proto) return false;
  if (r.v6) { if (r.src !== undefined && !V6.same(p.src, r.src, r.sl) || r.dst !== undefined && !V6.same(p.dst, r.dst, r.dl)) return false; r = { ...r, src: undefined, dst: undefined }; }
  if (r.dscp !== undefined && r.dscp !== (p.dscp ?? 0)) return false;
  if (r.src !== undefined && !wild4(p.src, r.src, r.swc)) return false;
  if (r.dst !== undefined && !wild4(p.dst, r.dst, r.dwc)) return false;
  if (r.sport && !portOk(r.sport, p.sp)) return false;
  if (r.dport && !portOk(r.dport, p.dp)) return false;
  if (r.icmp !== undefined && r.icmp !== p.type) return false;
  if (r.est && !p.est) return false;
  if (r.tr && !timeActive(d, r.tr)) return false;
  return true;
}
export function acl(d, id, p) {
  const n = aclNode(d, id); if (!n) return null;
  for (const r of aclRules(n)) if (ruleHit(d, r, p)) { const h = d.rt.hits[(n.k === 'acl6' ? '6:' : '') + n.id] ??= {}; h[r.id] = (h[r.id] || 0) + 1; return r.permit ? 'permit' : 'deny'; }
  return null;
}

const more = (m, p) => { const v = +m.v, tcp = p.proto === 'tcp'; return m.t === 'ip-precedence' ? (p.dscp ?? 0) >> 3 === v : m.t === 'tcp' ? tcp && (!/syn-flag syn|syn-flag 2\b/.test(m.x || '') || !p.est) : m.t === 'rtp' ? p.proto === 'udp' && p.dp >= m.a && p.dp <= m.b : m.t === 'l2-protocol' ? /^(ip|2048|0x0800)$/i.test(m.x || '') && typeof p.src === 'number' : m.t === 'qos-group' ? p.grp === v : false; };
const tests = (d, cl, p) => list(cl, 'if-match ').map(m => (m.acl !== undefined ? acl(d, m.acl, p) : m.any ? 'permit' : m.vlan ? (p.vlan === m.vlan ? 'permit' : null) : m.proto ? (p.proto === m.proto || m.proto === 'ip' && typeof p.src === 'number' || m.proto === 'ipv6' && typeof p.src === 'bigint' ? 'permit' : null) : m.dscp ? (m.dscp.includes(p.dscp ?? 0) ? 'permit' : null) : m.cos !== undefined ? (p.cos === m.cos ? 'permit' : null) : m.smac ? (p.smac === m.smac ? 'permit' : null) : m.dmac ? (p.dmac === m.dmac ? 'permit' : null) : m.iif ? (p.iif === m.iif ? 'permit' : null) : m.t ? (more(m, p) ? 'permit' : null) : null));
// the first class of a traffic policy that a packet belongs to: { be: its behavior, cl, c, deny }
export function mqcFind(d, name, p) {
  const pol = d.cfg.s['tpolicy ' + name]; if (!pol) return null;
  for (const c of list(pol, 'classifier ')) { const cl = d.cfg.s['classifier ' + c.c], be = d.cfg.s['behavior ' + c.b]; if (!cl || !be) continue; const t = tests(d, cl, p); if (cl.op === 'and' ? t.length && t.every(Boolean) : t.some(Boolean)) return { be, cl, c: c.c, deny: t.includes('deny') || has(be, 'deny') }; } return null;
}
// MQC: classifier + behavior bound by a traffic policy; result { deny } / { nh } / null
function mqc(d, name, p, cnt) {
  const pol = d.cfg.s['tpolicy ' + name]; if (!pol) return null;
  for (const c of list(pol, 'classifier ')) {
    const cl = d.cfg.s['classifier ' + c.c], be = d.cfg.s['behavior ' + c.b]; if (!cl || !be) continue;
    const tests_ = tests(d, cl, p);
    const op = cl.op === 'and' ? tests_.length && tests_.every(Boolean) : tests_.some(Boolean); if (!op) continue;
    const no = tests_.includes('deny') || has(be, 'deny'); if (cnt) { const k = (d.rt.mq ??= {})[cnt + '|' + c.c] ??= { hit: 0, drop: 0 }; k.hit++; if (no) k.drop++; }
    if (no) return { deny: true }; const r = get(be, 'redirect ip-nexthop'), ri = get(be, 'redirect interface'), mk = get(be, 'remark dscp')?.v ?? (get(be, 'remark ip-precedence') ? get(be, 'remark ip-precedence').v << 3 : undefined);
    return { ...(r ? { nh: r.ip } : ri ? { oif: ri.if } : {}), ...(mk !== undefined ? { dscp: mk } : {}), cos: get(be, 'remark 8021p')?.v };
  }
  return null;
}
// the short forms of a switch: traffic-secure, traffic-remark, traffic-statistic on a port or in the system view
const aclOf = x => /acl (?:name )?(\S+)/.exec(x || '')?.[1];
function simple(d, n, sc, dir, pk, p) {
  for (const x of list(n, `traffic-secure ${dir} `)) if (aclOf(x.x) && acl(d, aclOf(x.x), pk) === 'deny') return 'acl ' + aclOf(x.x);
  for (const x of list(n, `traffic-statistic ${dir} `)) if (!aclOf(x.x) || acl(d, aclOf(x.x), pk)) { const k = `${sc}|${dir}|${x.x}`; (d.rt.ts ??= {})[k] = (d.rt.ts[k] || 0) + 1; }
  for (const x of list(n, `traffic-remark ${dir} `)) if (!aclOf(x.x) || acl(d, aclOf(x.x), pk) === 'permit') { const q = /\b(dscp|ip-precedence) (\S+)/.exec(x.x); if (q) p.dscp = q[1] === 'dscp' ? (/^\d+$/.test(q[2]) ? +q[2] : DSCP[q[2]] ?? p.dscp) : +q[2] << 3; } return null;
}
const redirect = (d, ns, p) => { for (const n of ns) for (const x of list(n, 'traffic-redirect inbound ')) if (!aclOf(x.x) || acl(d, aclOf(x.x), p) === 'permit') { const h = /ip-nexthop (\S+)/.exec(x.x), i = /interface (\S+)/.exec(x.x); if (h) return { nh: h[1].split('.').reduce((a, b) => a * 256 + +b, 0) }; if (i) return { oif: [...d.ifs.keys()].find(k => k.toLowerCase() === i[1].toLowerCase()) }; } return null; };
export function filtered(r, dir, p, v) {
  const d = r.dev; if (!d.cfg) return null;
  const pk = v ? { ...p, vlan: v } : p;
  for (const n of [r.node, r.parent?.node, r.inTrunk?.node]) {
    if (!n) continue;
    for (const f of [get(n, 'traffic-filter ' + dir), get(n, 'traffic-filter6 ' + dir)]) if (f && acl(d, f.acl, pk) === 'deny') return 'acl ' + String(f.acl).replace('6:', 'ipv6 ');
    const t = get(n, 'traffic-policy ' + dir), m = t && mqc(d, t.name, { ...pk, iif: r.name }, n.id + '|' + dir + '|' + t.name); if (m?.deny) return 'traffic-policy ' + t.name; if (m?.dscp !== undefined) p.dscp = m.dscp; const w = simple(d, n, n.id, dir, pk, p); if (w) return w;
  }
  if (r.l2 || r.kind !== 'vlanif') { const w = simple(d, d.cfg, 'global', dir, pk, p); if (w) return w; }
  if (v) for (const g of list(d.cfg, `traffic-filter vlan ${v} ${dir}`)) if (acl(d, g.acl, pk) === 'deny') return 'acl ' + g.acl;
  const vf = v && get(d.cfg.s['vlan ' + v], 'traffic-filter ' + dir); if (vf && acl(d, vf.acl, pk) === 'deny') return 'acl ' + vf.acl;
  const gp = get(d.cfg, `traffic-policy global ${dir}`), vp = v && get(d.cfg.s['vlan ' + v], 'traffic-policy ' + dir); for (const t of [gp, vp]) if (t) { const m = mqc(d, t.name, pk, `${t === gp ? 'global' : 'vlan ' + v}|${dir}|${t.name}`); if (m?.deny) return 'traffic-policy ' + t.name; if (m?.dscp !== undefined) p.dscp = m.dscp; }
  if (r.l2 || r.kind === 'vlanif') for (const g of list(d.cfg, `traffic-filter ${dir}`)) if (acl(d, g.acl, pk) === 'deny') return 'acl ' + g.acl;
  return null;
}

// ------------------------------------------------------------------ firewall zones (USG)
export const isFw = d => !!d.m.fw;
export const zoneOf = (d, r) => (r === 'local' ? 'local' : kids(d.cfg, 'zone').find(z => has(z, 'add interface ' + (r.parent?.kind === 'phy' && !kids(d.cfg, 'zone').some(q => has(q, 'add interface ' + r.name)) ? r.parent.name : r.name)))?.id || null);
export const zonePri = (d, z) => ({ local: 100, trust: 85, dmz: 50, untrust: 5 }[z] ?? get(d.cfg.s['zone ' + z], 'set priority')?.v ?? 0);
const inAddr = (d, list_, a) => !list_.length || list_.some(x => x.any || (x.set ? (d.cfg.s['addrset ' + x.set] ? list(d.cfg.s['addrset ' + x.set], 'address ').length > 0 && inAddr(d, list(d.cfg.s['addrset ' + x.set], 'address '), a) : false) : x.r1 !== undefined ? a >= x.r1 && a <= x.r2 : same4(x.ip, a, x.l)));
const SVC = { http: ['tcp', 80], https: ['tcp', 443], ftp: ['tcp', 21], telnet: ['tcp', 23], ssh: ['tcp', 22], dns: ['udp', 53], icmp: ['icmp'], ping: ['icmp'], tftp: ['udp', 69], ntp: ['udp', 123], snmp: ['udp', 161], ospf: ['ospf'], gre: ['gre'], esp: ['esp'], ah: ['ah'], ike: ['udp', 500], bgp: ['tcp', 179], tcp: ['tcp'], udp: ['udp'] };
const svcOk = (l, p, d, dep = 0) => !l.length || l.some(s => s.any || (d && dep < 4 && d.cfg.s['svcset ' + s.v] ? list(d.cfg.s['svcset ' + s.v], 'service ').length > 0 && svcOk(list(d.cfg.s['svcset ' + s.v], 'service '), p, d, dep + 1) : (SVC[s.v] ? SVC[s.v][0] === p.proto && (SVC[s.v][1] === undefined || SVC[s.v][1] === p.dp) : s.proto === p.proto && (!s.lo || (p.dp >= s.lo && p.dp <= s.hi)) && (!s.slo || (p.sp >= s.slo && p.sp <= s.shi)))));
// what an application of a rule means for a packet; an unknown one never matches
const APPS = { http: ['tcp', 80], https: ['tcp', 443], ftp: ['tcp', 21], telnet: ['tcp', 23], ssh: ['tcp', 22], dns: ['udp', 53], icmp: ['icmp'], ping: ['icmp'], snmp: ['udp', 161], ntp: ['udp', 123], bgp: ['tcp', 179], tftp: ['udp', 69], smtp: ['tcp', 25], pop3: ['tcp', 110] };
const appOk = (a, p) => { if (!a || a.any) return true; const m = APPS[(a.x || '').toLowerCase()]; return !!m && m[0] === p.proto && (m[1] === undefined || m[1] === p.dp); };
function blacklisted(d, p, ri) { if (typeof p.src !== 'number') return null; if (has(d.cfg, 'firewall blacklist enable')) for (const b of list(d.cfg, 'firewall blacklist item ')) if ((b.sip === undefined || b.sip === p.src) && (b.dip === undefined || b.dip === p.dst)) return 'blacklist'; if (has(d.cfg, 'firewall mac-binding enable') && ri !== 'local' && p.smac0) { const m = list(d.cfg, 'firewall mac-binding item ').find(x => x.ip === p.src); if (m && m.mac !== p.smac0) return 'mac-binding'; } return null; }
export function polMatch(d, n, zi, zo, p, ri, ro) {
  const eg = get(n, 'egress-interface')?.x, ig = get(n, 'ingress-interface')?.x, us = get(n, 'user'), vl = get(n, 'vlan-id')?.x; if (eg && ro?.name !== eg || ig && ri?.name !== ig || !appOk(get(n, 'application'), p) || us && !us.any && d.rt.portal?.[p.src] !== us.x || vl && ri?.vid !== vl && ri?.vlan !== vl) return false;
  const zs = list(n, 'source-zone '), zd = list(n, 'destination-zone ');
  const tr = get(n, 'time-range'), xs = list(n, 'source-address-exclude '), xd = list(n, 'destination-address-exclude ');
  return !has(n, 'disable') && (!tr || timeActive(d, tr.v)) && !(xs.length && inAddr(d, xs, p.src)) && !(xd.length && inAddr(d, xd, p.dst)) && (!zs.length || zs.some(x => x.v === zi || x.v === 'any')) && (!zd.length || zo === 'any' || zd.some(x => x.v === zo || x.v === 'any'))
    && inAddr(d, list(n, 'source-address '), p.src) && inAddr(d, list(n, 'destination-address '), p.dst) && svcOk(list(n, 'service '), p, d);
}
const skey = p => `${p.proto}|${p.src}|${p.dst}|${p.sp}|${p.dp}`, rkey = p => `${p.proto}|${p.dst}|${p.src}|${p.dp}|${p.sp}`;
function fwPass(net, d, ri, ro, p) {
  if (typeof p.src === 'bigint') return null;
  const now = net.now(), s = d.rt.fws;
  for (const [k, x] of s) if (x.exp < now) s.delete(k);
  if (p.np) return null;                                                       // an ICMP error that belongs to a session
  if (s.has(rkey(p))) { s.get(rkey(p)).back = (s.get(rkey(p)).back || 0) + 1; return null; }
  if (s.has(skey(p))) return null;
  if (d.hrp?.peer) { const q = d.hrp.peer.rt.fws, k = q.has(rkey(p)) ? rkey(p) : q.has(skey(p)) ? skey(p) : null; if (k) { s.set(k, { ...q.get(k), remote: true }); return null; } }
  const zi = zoneOf(d, ri), zo = zoneOf(d, ro); const bl = blacklisted(d, p, ri); if (bl) return bl;
  if (!zi || !zo) return 'nozone'; if (ri !== 'local' && ro !== 'local' && !d.rt.portal?.[p.src]) for (const n of kids(d.cfg.s['authpolicy 1'], 'authrule')) if (polMatch(d, n, zi, zo, p, ri, ro)) { if (get(n, 'action')?.v === 'auth' && !(p.proto === 'udp' && p.dp === 53)) return 'portal'; break; }
  const ok = n => { const ag = n && (get(n, 'long-link')?.x !== undefined ? get(n, 'long-link').x * 3600 : get(n, 'session aging-time')?.x), df = get(d.cfg, `firewall session aging-time service-set ${p.proto}`)?.v; s.set(skey(p), { ...p, zi, zo, rule: n?.id, exp: now + (ag ?? df ?? (p.proto === 'icmp' ? 20 : p.proto === 'tcp' ? 1200 : 120)), t: now }); return null; }, note = (n, v) => { const h = (d.rt.polhit ??= {}); h[n.id] = (h[n.id] || 0) + 1; if (has(n, 'policy logging') && !net.busy) net.log(d, 'POLICY', 6, v ? 'POLICYPERMIT' : 'POLICYDENY', `vsys=public, protocol=${p.proto}, source-ip=${strIp(p.src)}, source-port=${p.sp}, destination-ip=${strIp(p.dst)}, destination-port=${p.dp}, source-zone=${zi}, destination-zone=${zo}, rule-name=${n.id}.`); };
  if (zi === zo) return ok();
  if (ro === 'local' && ri.node) {                                            // service-manage of the interface comes first
    const svc = p.proto === 'icmp' ? 'ping' : p.dp === 23 ? 'telnet' : p.dp === 22 ? 'ssh' : p.dp === 80 ? 'http' : p.dp === 443 ? 'https' : p.dp === 161 ? 'snmp' : null;
    const m = svc && (get(ri.node, 'service-manage ' + svc) || get(ri.node, 'service-manage all'));
    if (m) return m.v === 'permit' && !has(ri.node, 'undo service-manage enable') ? ok() : 'service-manage';
  }
  if (['ospf', 'esp', 'gre', 'ah', 'vrrp'].includes(p.proto) && (ro === 'local' || ri === 'local') && d.m.os === 'usg5') return ok();
  if (d.m.os === 'usg6') {
    for (const n of kids(d.cfg.s['secpolicy 1'], 'secrule')) if (polMatch(d, n, zi, zo, p, ri, ro)) { const v = get(n, 'action')?.v === 'permit'; note(n, v); return v ? ok(n) : 'policy ' + n.id; }
    return get(d.cfg.s['secpolicy 1'], 'default action')?.v === 'permit' ? ok() : 'default deny';
  }
  const hi = zonePri(d, zi) > zonePri(d, zo), dir = hi ? 'outbound' : 'inbound', [a, b] = [zi, zo].sort();
  const iz = d.cfg.s[`izpolicy ${a} ${b} ${dir}`];
  if (iz) for (const n of kids(iz, 'izrule').sort((x, y) => +x.id - +y.id)) if (polMatch(d, n, null, null, p)) return get(n, 'action')?.v === 'permit' ? ok() : 'policy ' + n.id;
  if (has(d.cfg, 'firewall packet-filter default permit all') || has(d.cfg, `firewall packet-filter default permit ${a} ${b} ${dir}`)) return ok();
  if ((zi === 'local' || zo === 'local') && (zi === 'trust' || zo === 'trust' || zi === 'local') && !has(d.cfg, `firewall packet-filter default deny ${a} ${b} ${dir}`)) return ok();
  return 'default deny';
}

// the AR routers: zones on interfaces, "firewall interzone", packet filters
const arZone = (d, r) => get(r?.node, 'zone')?.v ?? get(r?.parent?.node, 'zone')?.v ?? null;
function arFw(net, d, ri, ro, p) {
  const zi = arZone(d, ri), zo = arZone(d, ro); if (!zi || !zo || zi === zo || typeof p.src === 'bigint') return null; const [a, b] = [zi, zo].sort(), iz = d.cfg.s[`interzone ${a} ${b}`]; if (!iz || !has(iz, 'firewall enable')) return null;
  const now = net.now(), s = d.rt.fws; for (const [k, x] of s) if (x.exp < now) s.delete(k); if (p.np || s.has(rkey(p)) || s.has(skey(p))) return null; const pr = z => get(d.cfg.s['zone ' + z], 'priority')?.v ?? 0, dir = pr(zi) > pr(zo) ? 'outbound' : 'inbound', f = get(iz, 'packet-filter ' + dir), v = f ? acl(d, f.acl, p) : null, df = get(iz, 'packet-filter default ' + dir)?.v ?? (dir === 'outbound' ? 'permit' : 'deny');
  if ((v ?? df) !== 'permit') return `interzone ${zi} ${zo}`; s.set(skey(p), { ...p, zi, zo, exp: now + (p.proto === 'icmp' ? 20 : 600), t: now }); return null;
}

// ------------------------------------------------------------------ NAT
export function natGlobals(d, r) {
  const s = new Set(); if (!r.node) return s;
  for (const x of list(r.node, 'nat server ')) if (x.g) s.add(x.g);
  for (const x of list(r.node, 'nat static ')) s.add(x.g);
  for (const x of list(d.cfg, 'nat server ')) if (x.g) s.add(x.g); if (has(r.node, 'nat static-enable')) for (const x of list(d.cfg, 'nat static-port ')) if (x.g) s.add(x.g);
  for (const o of [...list(r.node, 'nat outbound '), ...kids(d.cfg.s['natpolicy 1'], 'natrule').map(n => get(n, 'action')).filter(Boolean)]) if (o.grp !== undefined) { const g = natPool(d, o.grp); if (g) for (let a = g.a; a <= g.b && a - g.a < 256; a++) s.add(a); }
  return s;
}
export const natPool = (d, id) => { const g = get(d.cfg, 'nat address-group ' + id); if (g) return g; const n = d.cfg.s['natgroup ' + id], x = n && list(n, 'section ')[0]; return x ? { ...x, nopat: get(n, 'mode')?.v === 'no-pat global' } : null; };
const statics = (d, r) => [...list(r.node, 'nat server '), ...list(r.node, 'nat static '), ...list(d.cfg, 'nat server '), ...(has(r.node, 'nat static-enable') ? list(d.cfg, 'nat static-port ') : [])].map(x => ({ ...x, g: x.g ?? r.ip[0]?.a }));
function natOut(net, d, r, p) {
  if (!r.node || !r.ip.length || typeof p.src === 'bigint') return null;
  const now = net.now();
  d.rt.nat = d.rt.nat.filter(s => s.exp > now);
  const back = d.rt.nat.find(s => s.dnat && s.proto === p.proto && s.in === p.src && s.inp === p.sp && s.peer === p.dst && s.pp === p.dp);
  if (back) { p.src = back.out; p.sp = back.outp; return null; }
  for (const x of statics(d, r)) if (p.src === x.in && (!x.proto || (x.proto === p.proto && p.sp === x.ip))) { p.src = x.g; if (x.proto) p.sp = x.gp; return null; }
  let hit = null;
  if (isFw(d) && p.zi !== undefined) {
    for (const n of kids(d.cfg.s['natpolicy 1'], 'natrule')) if (polMatch(d, n, p.zi, p.zo, p)) { const a = get(n, 'action'); if (a?.dn !== undefined) continue; if (!a || a.no) return null; hit = a; break; }
    if (!hit) { const n = kids(d.cfg.s[`natizone ${p.zi} ${p.zo}`], 'izrule').find(q => polMatch(d, q, null, null, p)); if (n) { const a = get(n, 'action'); if (a?.v === 'source-nat') hit = { grp: get(n, 'address-group')?.v, easy: has(n, 'easy-ip') }; } }
  } else hit = list(r.node, 'nat outbound ').find(o => acl(d, o.acl, p) === 'permit');
  if (!hit) return null;
  const same = d.rt.nat.find(s => !s.dnat && s.proto === p.proto && s.in === p.src && s.inp === p.sp && s.peer === p.dst && s.pp === p.dp && s.r === r.name);
  if (same) { same.exp = now + life(p, d); p.src = same.out; p.sp = same.outp; return null; }
  let out = r.ip[0].a, outp = 10240 + (d.rt.natn = (d.rt.natn || 0) + 1) % 50000;
  if (hit.grp !== undefined) {
    const g = natPool(d, hit.grp); if (!g) return 'natgroup';
    const nopat = hit.nopat || g.nopat;
    if (nopat) {
      const has1 = d.rt.nat.find(s => s.nopat && s.in === p.src), used = new Set(d.rt.nat.filter(s => s.nopat).map(s => s.out));
      out = has1?.out; for (let a = g.a; out === undefined && a <= g.b; a++) if (!used.has(a)) out = a;
      if (out === undefined) return 'natfull'; outp = p.sp;
    } else { const ng = d.cfg.s['natgroup ' + hit.grp], ex = list(ng, 'exclude-ip ').map(x => x.x.split(' ').map(q => q.split('.').reduce((a, b) => a * 256 + +b, 0))), bad = a => ex.some(e => a >= e[0] && a <= (e[1] ?? e[0])); const L = []; for (let a = g.a; a <= g.b && L.length < 4096; a++) if (!bad(a)) L.push(a); if (!L.length) return 'natfull'; out = L[hash32(String(p.src)) % L.length]; }
    d.rt.nat.push({ proto: p.proto, in: p.src, inp: p.sp, out, outp, peer: p.dst, pp: p.dp, r: r.name, exp: now + life(p, d), nopat });
  } else {
    if (hit.if) { const l = d.ifs.get(hit.if); if (l?.ip.length) out = l.ip[0].a; }
    d.rt.nat.push({ proto: p.proto, in: p.src, inp: p.sp, out, outp, peer: p.dst, pp: p.dp, r: r.name, exp: now + life(p, d) });
  }
  p.src = out; p.sp = outp;
  return null;
}
// how long a session lives: the default of the protocol or "... aging-time"
export const life = (p, d) => { const k = p.proto === 'icmp' ? 'icmp' : p.proto === 'udp' ? 'udp' : 'tcp', x = d && (get(d.cfg, `firewall-nat session ${k} aging-time`) || get(d.cfg, `nat session ${k} aging-time`)); return x ? x.v : p.proto === 'icmp' ? 20 : p.proto === 'udp' ? 120 : 600; };
function natIn(net, d, r, p) {
  if (!r.node || typeof p.src === 'bigint') return;
  const s = d.rt.nat.find(x => !x.dnat && x.exp > net.now() && x.proto === (p.np ?? p.proto) && x.out === p.dst && x.outp === p.dp && (x.nopat || p.np || /endpoint-independent/.test(get(d.cfg, 'nat filter-mode')?.x || '') || (x.peer === p.src && (x.pp === p.sp || /^endpoint-dependent/.test(get(d.cfg, 'nat filter-mode')?.x || '')))));
  if (s) { p.dst = s.in; p.dp = s.inp; return; }
  if (isFw(d)) { const zi = zoneOf(d, r); for (const n of kids(d.cfg.s['natpolicy 1'], 'natrule')) { const a = get(n, 'action'); if (a?.dn !== undefined && polMatch(d, n, zi, 'any', p, r, null)) { d.rt.nat.push({ dnat: true, proto: p.proto, in: a.dn, inp: a.dp ?? p.dp, out: p.dst, outp: p.dp, peer: p.src, pp: p.sp, r: r.name, exp: net.now() + life(p, d) }); p.dst = a.dn; if (a.dp) p.dp = a.dp; return; } } }
  for (const x of statics(d, r)) if (p.dst === x.g && (!x.proto || (x.proto === p.proto && p.dp === x.gp))) { p.dst = x.in; if (x.proto) p.dp = x.ip; return; }
}

// ------------------------------------------------------------------ tunnels
export const mgre = r => r.kind === 'tunnel' && !!r.node && !!get(r.node, 'tunnel-protocol')?.multi;
export const autoTun = r => ['6to4', 'isatap'].includes(get(r.node, 'tunnel-protocol')?.v) || mgre(r);
// automatic tunnels find the far end in the IPv6 address: 2002:a.b.c.d::/48 or ...:0:5efe:a.b.c.d
const inside = (pr, a) => (typeof a !== 'bigint' ? undefined : pr === '6to4' ? (a >> 112n === 0x2002n ? Number((a >> 80n) & 0xffffffffn) : undefined) : ((a >> 32n) & 0xffffffffn) === 0x5efen || ((a >> 32n) & 0xffffffffn) === 0x02005efen ? Number(a & 0xffffffffn) : undefined);
export function tunnelEnds(d, r, to) {
  const s = get(r.node, 'source'), t = get(r.node, 'destination'), pr = get(r.node, 'tunnel-protocol')?.v, au = ['6to4', 'isatap'].includes(pr) || mgre(r);
  if (!s || (!t && !au) || !pr || pr === 'none' || pr === 'mpls te') return null;
  let src = s.ip; if (s.if) { const i = d.ifs.get(s.if); src = i?.up ? (pr === 'ipv4-ipv6' ? i.ip6.find(x => !x.ll)?.a : i.ip[0]?.a) : undefined; }
  return src === undefined ? null : { src, dst: mgre(r) ? nhrp(d, r, to) : au ? inside(pr, to) : t.ip, pr, key: get(r.node, 'gre key')?.v ?? null };
}
// NHRP: static entries, spokes registered at this hub, and for a spoke the addresses its hub knows
const nets = { n: null }; export const setNet = n => { nets.n = n; };
const srcIp = (d, r) => { const s = get(r.node, 'source'); if (!s) return undefined; if (s.if) { const i = d.ifs.get(s.if); return i?.up ? i.ip[0]?.a : undefined; } return s.ip; };
const regs = (d, r) => { const me = srcIp(d, r), out = []; if (me === undefined || !nets.n) return out; for (const o of nets.n.devices) if (o !== d && o.cfg && o.ifs && nets.n.running(o)) for (const q of o.ifs.values()) if (mgre(q) && q.admin && list(q.node, 'nhrp entry ').some(e => e.nbma === me && e.reg && r.ip.some(x => x.a === e.ip)) && (get(q.node, 'nhrp authentication')?.x ?? '') === (get(r.node, 'nhrp authentication')?.x ?? '')) { const a = srcIp(o, q); if (a !== undefined && lookup(o, me)) out.push({ ip: q.ip[0]?.a, nbma: a, o, q }); } return out; };
export function nhrp(d, r, to, dep = 0) {
  if (typeof to !== 'number') return undefined; const e = list(r.node, 'nhrp entry ').find(x => x.ip === to); if (e) return e.nbma; const g = regs(d, r).find(x => x.ip === to); if (g) return g.nbma; if (dep) return undefined;
  for (const h of list(r.node, 'nhrp entry ')) { const o = nets.n?.owner(h.nbma), q = o?.ifs && [...o.ifs.values()].find(x => mgre(x) && x.ip.some(y => y.a === h.ip)); if (q) { const a = nhrp(o, q, to, 1); if (a !== undefined) return a; } } return undefined;
}
// everybody the routing protocols hear on a tunnel
export function tunnelPeers(net, d, r) {
  setNet(net); if (!mgre(r)) { const t = tunnelPeer(net, d, r); return t ? [t] : []; } const out = regs(d, r).map(x => ({ d: x.o, r: x.q })); for (const e of list(r.node, 'nhrp entry ')) { const o = net.owner(e.nbma), q = o?.ifs && [...o.ifs.values()].find(x => mgre(x) && x.ip.some(y => y.a === e.ip)); if (q && regs(o, q).some(x => x.o === d)) out.push({ d: o, r: q }); } return out.filter(x => x.r.up);
}
export function tunnelPeer(net, d, r, to) {
  setNet(net);
  const e = tunnelEnds(d, r, to); if (!e || e.dst === undefined) return null;
  for (const o of net.devices) if (o.cfg && net.running(o)) for (const q of o.ifs.values()) {
    if (q.kind !== 'tunnel' || !q.admin || o === d) continue;
    const f = tunnelEnds(o, q); if (f && f.src === e.dst && (f.dst === e.src || f.dst === undefined) && f.pr === e.pr && f.key === e.key) return profOk(d, r, o, q) ? { d: o, r: q } : null;
  }
  return null;
}
// what two IPsec sides must have in common
const propKey = (x, id) => { const q = x.cfg.s['ipsecprop ' + id]; return q ? [get(q, 'transform')?.v || 'esp', get(q, 'esp authentication-algorithm')?.v || 'def', get(q, 'esp encryption-algorithm')?.v || 'def', get(q, 'encapsulation-mode')?.v || 'tunnel'].join() : null; };
const ikeKey = (x, pn) => { const q = x.cfg.s['ikeprop ' + get(pn, 'ike-proposal')?.v]; return q ? ['encryption-algorithm', 'authentication-algorithm', 'dh'].map(k => get(q, k)?.v || 'def').join() : 'def'; };
const rsa = (x, pn) => !!get(x.cfg.s['ikeprop ' + get(pn, 'ike-proposal')?.v], 'authentication-method')?.['rsa-signature'], realm = (x, pn) => x.cfg.s['pki realm ' + (get(pn, 'pki realm')?.x ?? '')];
export const certOk = (x, pn) => { const r = realm(x, pn), e = r && x.cfg.s['pki entity ' + get(r, 'entity')?.x]; return r && get(r, 'ca id') && e && list(e, 'common-name').length ? get(r, 'ca id').x : null; };
// the reason why two IKE peers do not agree, or null
function ikeWhy(d, a, o, b) { if (rsa(d, a) !== rsa(o, b)) return 'ike-proposal'; if (rsa(d, a)) { const x = certOk(d, a); if (!x || x !== certOk(o, b)) return 'ike-cert'; } else if (!get(a, 'pre-shared-key') || get(a, 'pre-shared-key').v !== get(b, 'pre-shared-key')?.v) return 'ike-key'; if (ikeKey(d, a) !== ikeKey(o, b)) return 'ike-proposal'; const m = n => (get(n, 'exchange-mode')?.aggressive ? 'a' : 'm'); return m(a) !== m(b) ? 'ike-mode' : null; }
// IPsec profiles on two tunnel interfaces: none on both sides, or the same algorithms and keys
export function profOk(d, r, o, q) { const p = (x, y) => { const n = get(y.node, 'ipsec profile')?.x; return n === undefined ? null : x.cfg.s['ipsecprof ' + n] || 0; }, a = p(d, r), b = p(o, q); if (a === null && b === null) return true; if (!a || !b) return false; const ia = d.cfg.s['ikepeer ' + get(a, 'ike-peer')?.x], ib = o.cfg.s['ikepeer ' + get(b, 'ike-peer')?.x]; return !!ia && !!ib && !ikeWhy(d, ia, o, ib) && propKey(d, get(a, 'proposal')?.x) !== null && propKey(d, get(a, 'proposal')?.x) === propKey(o, get(b, 'proposal')?.x) && (get(a, 'pfs')?.x ?? '') === (get(b, 'pfs')?.x ?? ''); }
// a side with a policy template answers only: it remembers who has come
function tplPeer(net, d, p) { for (const x of Object.values(d.rt.tsa || {})) { const o = net.byId(x.q), n = o?.cfg?.s['ipsecpol ' + x.n], a = n && get(n, 'security acl'); if (a && net.running(o) && acl(o, a.v, { ...p, src: p.dst, dst: p.src, sp: p.dp, dp: p.sp }) === 'permit') return { d: o, r: o.ifs.get(x.r), n, local: x.local, remote: x.remote }; } return null; }
// the IPsec peer whose policy mirrors this entry; "why" explains a mismatch
export function ipsecPeer(net, d, r, n) {
  const mode = n.mode, ike = mode === 'isakmp' ? d.cfg.s['ikepeer ' + get(n, 'ike-peer')?.v] : null;
  const remote = mode === 'isakmp' ? get(ike, 'remote-address')?.ip : get(n, 'tunnel remote')?.ip;
  const local = (mode === 'manual' ? get(n, 'tunnel local')?.ip : get(ike, 'local-address')?.ip) ?? r.ip[0]?.a;
  if (remote === undefined || local === undefined) return { why: 'ipsec-remote' };
  const o = net.owner(remote); if (!o || !o.cfg) return { why: 'ipsec-peer' };
  const prop = propKey;
  let why = 'ipsec-peer';
  for (const q of o.ifs.values()) {
    const pol = q.node && get(q.node, 'ipsec policy')?.name; if (!pol) continue;
    for (const m0 of kids(o.cfg, 'ipsecpol').filter(x => x.pol === pol)) for (const m of m0.tpl ? kids(o.cfg, 'ipsectpl').filter(x => x.tpl === m0.tpl).map(x => Object.assign(x, { mode: 'isakmp' })) : [m0]) {
      if (m.mode !== mode) { why = 'ipsec-mode'; continue; }
      const oi = mode === 'isakmp' ? o.cfg.s['ikepeer ' + get(m, 'ike-peer')?.v] : null;
      const or = mode === 'isakmp' ? get(oi, 'remote-address')?.ip ?? (m0.tpl ? local : undefined) : get(m, 'tunnel remote')?.ip;
      if (or !== local) { why = 'ipsec-remote'; continue; }
      const pa = prop(d, get(n, 'proposal')?.v), pb = prop(o, get(m, 'proposal')?.v);
      if (!pa || pa !== pb) { why = 'ipsec-proposal'; continue; }
      if (mode === 'manual') {
        const g = (x, k) => JSON.stringify(get(x, k)?.v ?? null);
        if (g(n, 'sa spi outbound') !== g(m, 'sa spi inbound') || g(n, 'sa spi inbound') !== g(m, 'sa spi outbound') || g(n, 'sa spi outbound') === 'null') { why = 'ipsec-spi'; continue; }
        if (g(n, 'sa string-key outbound') !== g(m, 'sa string-key inbound') || g(n, 'sa string-key inbound') !== g(m, 'sa string-key outbound')) { why = 'ipsec-key'; continue; }
      } else {
        const w = ikeWhy(d, ike, o, oi); if (w) { why = w; continue; } if ((get(n, 'pfs')?.x ?? '') !== (get(m, 'pfs')?.x ?? '')) { why = 'ipsec-pfs'; continue; }
      }
      return { d: o, r: q, n: m, tpl: !!m0.tpl, local, remote };
    }
  }
  return { why };
}

// ------------------------------------------------------------------ lookup
export function lookup(d, dst, p, vpn) {
  const F = famOf(dst), t = (vpn ? d.vrf?.get(vpn)?.fib : d.fib)?.[F.v] || [];
  for (const r of t) if (F.same(dst, r.d, r.l)) return r.nh.length > 1 && p ? { ...r, pick: r.nh[hash32(`${p.src}|${p.dst}|${p.proto}|${p.sp}|${p.dp}`) % r.nh.length] } : { ...r, pick: r.nh[0] };
  return null;
}
const pub = a => typeof a === 'number' && !(same4(a, 0x0a000000, 8) || same4(a, 0xac100000, 12) || same4(a, 0xc0a80000, 16) || same4(a, 0x7f000000, 8) || same4(a, 0xa9fe0000, 16) || a >= 0xe0000000 || a < 0x01000000);
export const isPublic = pub;
export function owns(d, dst, r = null, vpn = r?.vpn) {
  if (vpn ? d.vown?.get(vpn)?.has(dst) : d.own?.has(dst)) return true;
  if (d.kind === 'cloud' && d.host.internet && pub(dst) && !(d.rt.direct || []).some(x => same4(x.a, dst, x.l))) return true;
  void ownMap; return typeof dst === 'bigint' && isLinkLocal(dst) && r ? r.ip6.some(x => x.a === dst) || !!r.vip6?.has(dst) : false;
}
function answers(net, r, ip, from) {
  if (typeof ip === 'bigint') return r.ip6.some(x => x.a === ip) || r.vip6?.has(ip);
  if (r.ip.some(x => x.a === ip) || r.vips?.has(ip) || r.natg?.has(ip)) return true;
  if (r.node && (has(r.node, 'arp-proxy enable') || has(r.node, 'arp-proxy inter-sub-vlan-proxy enable') || has(r.node, 'arp-proxy inner-sub-vlan-proxy enable'))) {
    const t = lookup(r.dev, ip, undefined, r.vpn); if (t && t.pick && (t.pick.rif !== r || !has(r.node, 'arp-proxy enable')) && from.dev !== r.dev) return true;
  }
  return false;
}
export const P2P = r => ['serial', 'dialer', 'vt', 'tunnel'].includes(r.kind);

// Frame Relay back to back: the next hop needs a circuit, by hand (fr map ip) or found by Inverse ARP
const dlcis = r => [...list(r.node, 'fr dlci ').map(x => x.x), ...list(r.node, 'fr map ip ').map(x => x.y)], frMap = (r, q, nh) => { const m = list(r.node, 'fr map ip ').find(x => x.x === nh); if (m) return dlcis(q).includes(m.y); return !has(r.node, 'undo fr inarp') && !has(q.node, 'undo fr inarp') && q.ip.some(x => x.a === nh) && list(r.node, 'fr dlci ').some(x => dlcis(q).includes(x.x)); };
// the neighbour that takes the packet on the segment of r
function hopTo(net, r, nh) {
  if (r.kind === 'dialer' || r.kind === 'vt' && r.dev.rt.ppp[r.name]) { const g = r.dev.rt.ppp[r.name]; const o = g && net.byId(g.dev)?.ifs.get(g.if); return o ? { rif: o, port: null, step: null } : { why: 'pppoe' }; }
  if (r.kind === 'vt') { const g = (r.dev.rt.vts[r.name] || []).find(x => x.ip === nh) || (r.dev.rt.vts[r.name] || [])[0]; const o = g && net.byId(g.dev)?.ifs.get(g.if); return o ? { rif: o, port: null, step: null } : { why: 'pppoe' }; }
  const f = flood(net, r);
  if (r.kind === 'serial') { const o = f.recv[0]; if (o && get(r.node, 'link-protocol')?.v === 'fr' && !frMap(r, o.rif, nh)) return { why: 'frmap', nh }; return o ? o : { why: 'down', miss: f.miss }; }
  const o = f.recv.find(x => answers(net, x.rif, nh, r));
  return o || { why: 'arp', miss: f.miss, nh };
}
const steps = s => { const a = []; for (; s; s = s.prev) a.unshift(s); return a; };

const filter2 = (r, dir, p, sm, dm, v) => { const q = { ...p, smac: sm, dmac: dm }, w = filtered(r, dir, q, v); if (q.dscp !== p.dscp) p.dscp = q.dscp; return w; };
// frames teach the switches the MAC addresses; port security and layer-2 filters act on the way
function passL2(net, r, h, p, trail) {
  const sm = r.mac, dm = h.rif.mac, now = net.now();
  const op = r.kind === 'sub' || r.kind === 'trunk' || r.port ? outPort(r) : null;
  const st = steps(h.step);
  if (op && !r.sta) trail.push({ from: r.dev, port: op, v: r.vid || undefined });
  if (r.sta) trail.push({ from: r.dev, to: r.sta.ap, air: true });
  if (r.kind === 'vlanif' && st[0]) { /* starts inside the switch */ }
  for (const s of st) {
    const d = s.dev; if (s.pw) { trail.push(...s.pw); continue; } if (s.bd) { const now2 = net.now(); if (s.inP) (d.rt.bdmac ??= {})[sm + '|' + s.v] = { mac: sm, v: s.v, r: s.inP.name, t: now2 }; if (s.tun) { trail.push(...s.tun.trail); (s.tun.d.rt.bdmac ??= {})[sm + '|' + s.tun.bd] = { mac: sm, v: s.tun.bd, r: strIp(get(d.cfg.s['if Nve1'], 'source')?.ip ?? 0), t: now2 }; } else if (s.outP) trail.push({ from: d, port: s.outP }); continue; }
    if (d.kind === 'switch' || d.kind === 'ac') {
      const ri = s.inP && rifOf(s.inP), ro = s.outP && rifOf(s.outP);
      if (ri?.l2) {
        const w = filter2(ri, 'inbound', p, sm, dm, s.v); if (w) return { why: 'filter', by: w, dev: d, port: s.inP.name };
        const fc = frameCheck(net, d, ri, sm, s.v, { ...p, dmac: dm }); if (fc) return { why: fc, dev: d, port: s.inP.name }; const sec = portSecurity(net, d, ri, sm, s.v); if (sec) return { why: 'portsec', dev: d, port: s.inP.name };
        learn(d, sm, s.v, ri, now);
      }
      if (ro?.l2) {
        const w = filter2(ro, 'outbound', p, sm, dm, s.v); if (w) return { why: 'filter', by: w, dev: d, port: s.outP.name };
        learn(d, dm, s.v, ro, now);
      }
    }
    if (s.air && !s.outP) trail.push({ from: s.capwap || d, to: h.rif.dev, air: true }); else if (s.outP) trail.push({ from: d, port: s.outP, v: s.v });
  }
  // the switch that owns the receiving Vlanif learns the sender too
  if (h.rif.kind === 'vlanif' && h.port) {
    const ri = rifOf(h.port);
    if (ri?.l2) {
      const w = filter2(ri, 'inbound', p, sm, dm, h.v); if (w) return { why: 'filter', by: w, dev: h.rif.dev, port: h.port.name };
      const fc = frameCheck(net, h.rif.dev, ri, sm, h.v, p); if (fc) return { why: fc, dev: h.rif.dev, port: h.port.name }; if (portSecurity(net, h.rif.dev, ri, sm, h.v)) return { why: 'portsec', dev: h.rif.dev, port: h.port.name };
      learn(h.rif.dev, sm, h.v, ri, now);
    }
  }
  if (r.kind === 'vlanif') { const f = st[0]; if (f && f.dev === r.dev && f.outP) { const ro = rifOf(f.outP); if (ro) learn(r.dev, dm, f.v, ro, now); } }
  return null;
}
function learn(d, mac, v, r, now) {
  if (!mac || !r) return;
  if (r.l2 && d.kind === 'switch' && !learns(d, r, v)) return; const k = mac + '|' + v, o = d.rt.mac[k];
  if (o && o.sec) return;
  if (get(d.cfg, `mac-address static ${mac} ${v}`)) return;
  d.rt.mac[k] = { mac, v, r: r.name, t: now };
}
function portSecurity(net, d, r, mac, v) {
  if (!has(r.node, 'port-security enable')) return false;
  const mine = Object.values(d.rt.mac).filter(x => x.sec && x.r === r.name);
  if (mine.some(x => x.mac === mac)) return false;
  const mx = get(r.node, 'port-security max-mac-num')?.v ?? 1;
  if (mine.length < mx) { d.rt.mac[mac + '|' + v] = { mac, v, r: r.name, t: net.now(), sec: has(r.node, 'port-security mac-address sticky') ? 'sticky' : 'security' }; return false; }
  const act = get(r.node, 'port-security protect-action')?.v || 'restrict';
  if (act !== 'protect') net.log(d, 'L2IFPPI', 4, 'PORTSEC_ACTION_ALARM', `Port security alarm. (IfIndex=${r.idx}, Interface=${r.name}, MAC=${mac})`);
  if (act === 'shutdown') { d.rt.err[r.name] = 'port-security'; net.touch(); }
  return true;
}
function arpSet(d, r, ip, mac, now, port) { if (d.rt.arp) d.rt.arp[r.name + '|' + ip] = { ip, mac, r: r.name, t: now, port: port?.short }; }

// ------------------------------------------------------------------ the walk of one packet
// p: { src?, dst, proto, sp, dp, ttl, type }. Result: { ok, dev, p, hops, trail, why }
// the counters of the ports: only real traffic is counted, not the probes of the protocols
function count(net, trail, size = 98) { for (const t of trail) if (t.port?.link) { const a = t.port, b = peer(a); for (const [q, k] of [[a, 'out'], [b, 'in']]) { const c = q.ct ??= { in: 0, out: 0, inb: 0, outb: 0 }; c[k]++; c[k + 'b'] += size; } tap(net, a, b, t); } }
// policy-based routing of a firewall: the first rule that fits
const fwPbr = (d, ri, p) => { if (!isFw(d)) return null; for (const n of kids(d.cfg.s['pbrpolicy 1'], 'pbrrule')) if (polMatch(d, n, zoneOf(d, ri), 'any', p, ri, null)) { const a = get(n, 'action'); return !a || a.no ? null : a.nh !== undefined ? { nh: a.nh } : { oif: a.if }; } return null; };
const pbrOf = (d, name, p) => { if (!name) return null; for (const n of kids(d.cfg, 'pbr').filter(x => x.name === name).sort((a, b) => a.node - b.node)) { const m = list(n, 'if-match acl ')[0]; if (m && acl(d, m.acl, p) !== 'permit') continue; if (!n.permit) return null; const h = get(n, 'apply ip-address next-hop'), i = get(n, 'apply output-interface'); const q = get(n, 'apply ip-precedence')?.v, dn = get(n, 'apply ip-address default next-hop')?.ip, di = get(n, 'apply default output-interface')?.if; if (q !== undefined) p.dscp = q << 3; if (h) return { nh: h.ip }; if (i) return { oif: i.if }; if (dn !== undefined || di) { const t = lookup(d, p.dst, p); if (!t || !t.l) return dn !== undefined ? { nh: dn } : { oif: di }; } return null; } return null; };
export function send(net, dev, p0, o = {}) { const r = walk(net, dev, p0, o); if (!o.depth && !net.busy) count(net, r.trail, 98); return r; }
function walk(net, dev, p0, o) {
  const p = { ttl: 255, sp: 0, dp: 0, ...p0 }, hops = [], trail = [];
  let d = dev, ri = null, left = 40, local = true;
  const end = (why, x = {}) => ({ ok: false, why, dev: d, p, hops, trail, ...x });
  if (!net.running(d)) return end('off');
  for (;;) {
    if (!left--) return end('loop'); const vpn = ri ? ri.vpn || null : o.vpn || null;
    if (ri) {
      if (d.cfg) { const w = filtered(ri, 'inbound', p); if (w) return end('filter', { by: w, port: ri.name }); if (ri.node) { const u = urpf(d, ri, p) || portalGate(d, ri, p); if (u) { const c = d.rt.drops ??= {}; c[u + ' ' + ri.name] = (c[u + ' ' + ri.name] || 0) + 1; return end(u, { port: ri.name }); } } natIn(net, d, ri, p); }
      if (owns(d, p.dst, ri)) {
        if (isFw(d)) { const w = fwPass(net, d, ri, 'local', p); if (w) return end(w === 'portal' ? w : 'fw', { by: w }); }
        const bad = localBlocked(d, p); if (bad) return end(bad);
        return { ok: true, dev: d, p, hops, trail, in: ri };
      }
      if (d.kind === 'host' || d.kind === 'ap' || d.kind === 'cloud') return end('notmine');
      if (--p.ttl <= 0) return end('ttl', { in: ri });
    } else if (owns(d, p.dst, null, vpn)) { if (p.src === undefined) p.src = p.dst; return { ok: true, dev: d, p, hops, trail, in: null, self: true }; }
    // route
    let rt = null;
    const inN = ri ? [ri.node, ri.parent?.node, p.inode].filter(Boolean) : null, pbr = ri && d.cfg ? inN.map(n => get(n, 'traffic-policy inbound')).filter(Boolean).map(t => mqc(d, t.name, p)).find(x => x?.nh || x?.oif) || redirect(d, [...inN, d.cfg], p) || fwPbr(d, ri, p) || pbrOf(d, get(ri.node, 'ip policy-based-route')?.n, p) : d.cfg && !ri ? pbrOf(d, get(d.cfg, 'ip local policy-based-route')?.n, p) : null;
    if (pbr?.oif) { const q = d.ifs.get(pbr.oif); if (q?.up) rt = { pick: { ip: null, rif: q } }; } else if (pbr) { const via = lookup(d, pbr.nh, p, vpn); if (via?.proto === 'direct') rt = { pick: { ip: pbr.nh, rif: via.pick.rif } }; }
    if (!rt && o.via && local) rt = { pick: { ip: null, rif: o.via } };
    if (!rt) rt = lookup(d, p.dst, p, vpn);
    if (!rt || !rt.pick) return end('noroute');
    const ro = rt.pick.rif; if (!ro) return end('noroute');
    if (ro.kind === 'null') return end('null0');
    // a route of a VPN instance learned from another PE: the packet crosses the backbone inside a label switched path
    if (rt.pick.lsp !== undefined) {
      if ((o.depth || 0) > 3) return end('loop'); if (p.src === undefined) { p.src = srcOf(d, 4, vpn)?.a; if (p.src === undefined) return end('nosrc'); }
      const x = net.vpnPath(d, rt); if (x.why) return end(x.why, { dev: x.dev || d, inner: x.inner }); trail.push(...x.trail); d = x.dev; ri = { dev: d, name: 'MPLS', kind: 'mpls', node: null, vpn: x.vpn, ip: [srcOf(d, 4, x.vpn)].filter(Boolean), ip6: [] }; local = false; hops.push({ dev: d, rif: ri, ip: ri.ip[0]?.a }); continue;
    }
    const nh = rt.pick.ip ?? p.dst;
    if (p.src === undefined) {
      if (typeof p.dst === 'bigint') p.src = (isLinkLocal(p.dst) ? ro.ip6.find(x => x.ll) : ro.ip6.find(x => !x.ll && famOf(p.dst).same(x.a, p.dst, x.l)) || ro.ip6.find(x => !x.ll) || srcOf(d, 6, vpn) || ro.ip6[0])?.a;
      else p.src = (ro.ip.find(x => same4(x.a, nh, x.l)) || ro.ip[0])?.a ?? unnumbered(d, ro) ?? srcOf(d, 4, vpn)?.a;
      if (p.src === undefined) return end('nosrc');
    }
    if (typeof p.dst === 'number' && ro.ip.some(x => x.l < 31 && !P2P(ro) && (p.dst === bcast4(x.a, x.l) || (p.dst === net4(x.a, x.l) && x.l < 31)))) { const h = ri && ro.node && (has(ro.node, 'ip forward-broadcast') || has(d.cfg, 'ip forward-broadcast')) ? flood(net, ro).recv.find(x => x.rif.dev.kind === 'host' && x.rif.ip.length) : null; if (!h) return end('bcast'); p.dst = h.rif.ip[0].a; continue; }
    if (isFw(d)) { p.zi = ri ? zoneOf(d, ri) : 'local'; p.zo = zoneOf(d, ro); const w = fwPass(net, d, ri || 'local', ro, p); if (w) return end(w === 'portal' ? w : 'fw', { by: w }); }
    if (ri && d.m.os === 'ar') { const w = arFw(net, d, ri, ro, p); if (w) return end(w === 'portal' ? w : 'fw', { by: w }); }
    if (!local) { const w = filtered(ro, 'outbound', p); if (w) return end('filter', { by: w, port: ro.name }); }
    if (d.cfg) { const w = natOut(net, d, ro, p); if (w) return end(w); }
    // IPsec policy on the way out
    const pol = ro.node && get(ro.node, 'ipsec policy')?.name;
    if (pol && !['esp', 'udp500'].includes(p.proto) && typeof p.src === 'number') {
      let done = false;
      for (const n of kids(d.cfg, 'ipsecpol').filter(x => x.pol === pol).sort((a, b) => a.seq - b.seq)) {
        const a = get(n, 'security acl'); if (!n.tpl && (!a || acl(d, a.v, p) !== 'permit')) continue;
        const q = n.tpl ? tplPeer(net, d, p) : ipsecPeer(net, d, ro, n); if (!q) continue; if (q.why) return end(q.why);
        const x = send(net, d, { src: q.local, dst: q.remote, proto: 'esp', ttl: 255 }, { depth: (o.depth || 0) + 1 });
        if (!x.ok || x.dev !== q.d) return end('ipsec-path', { inner: x.why });
        const m = aclNode(q.d, get(q.n, 'security acl')?.v);
        if (!(q.tpl && !get(q.n, 'security acl')) && !n.tpl && (!m || acl(q.d, get(q.n, 'security acl').v, { ...p, src: p.dst, dst: p.src, sp: p.dp, dp: p.sp }) !== 'permit')) return end('ipsec-acl', { dev: q.d }); if (q.tpl) (q.d.rt.tsa ??= {})[d.id + n.id] = { q: d.id, n: n.id, local: q.remote, remote: q.local, r: ro.name };
        net.ipsecUp(d, n, q); trail.push(...x.trail); hops.push({ dev: q.d, rif: q.r, ip: q.remote });
        d = q.d; ri = { ...q.r, node: null, parent: null }; done = true; break;
      }
      if (done) { local = false; continue; }
    }
    if (ro.kind === 'tunnel') {
      if ((o.depth || 0) > 3) return end('loop');
      if (get(ro.node, 'tunnel-protocol')?.v === 'mpls te') {
        const x = send(net, d, { src: get(d.cfg, 'mpls lsr-id')?.ip, dst: get(ro.node, 'destination')?.ip, proto: 'mpls', ttl: 255 }, { depth: (o.depth || 0) + 1 }); if (!x.ok) return end('tunnel-path', { inner: x.why });
        trail.push(...x.trail); d = x.dev; ri = { dev: d, name: 'MPLS TE', kind: 'mpls', node: null, vpn: null, ip: x.in?.ip || [], ip6: x.in?.ip6 || [] }; local = false; hops.push({ dev: d, rif: ri, ip: ri.ip[0]?.a }); continue;
      }
      const to = rt.pick.ip ?? p.dst, e = tunnelEnds(d, ro, to), q = tunnelPeer(net, d, ro, to); if (!e || e.dst === undefined) return end('tunnel'); if (['ipv6-ipv4', '6to4', 'isatap'].includes(e.pr) !== (typeof p.dst === 'bigint') && e.pr !== 'gre' && e.pr !== 'ipsec') return end('tunnel');
      const x = send(net, d, { src: e.src, dst: e.dst, proto: 'gre', ttl: 255 }, { depth: (o.depth || 0) + 1 });
      if (!x.ok) return end('tunnel-path', { inner: x.why });
      if (!q || q.d !== x.dev) return end('tunnel-peer');
      trail.push(...x.trail); d = q.d; ri = q.r; local = false; hops.push({ dev: d, rif: ri, ip: ri.ip[0]?.a ?? (typeof p.dst === 'bigint' ? ri.ip6[0]?.a : undefined) });
      continue;
    }
    const h = hopTo(net, ro, nh); if (h.why) return end(h.why, { miss: h.miss, nh, port: ro.name });
    const k0 = trail.length, w = passL2(net, ro, h, p, trail); { const q = { src: p.src, dst: p.dst, proto: p.proto, sp: p.sp, dp: p.dp, type: p.type, ttl: p.ttl, dscp: p.dscp, est: p.est, np: p.np }, sm = ro.mac, dm = h.rif.mac; for (let i = k0; i < trail.length; i++) if (!trail[i].q) Object.assign(trail[i], { q, sm, dm }); } if (w) return { ...end(w.why, w), dev: w.dev };
    if (typeof nh === 'number' && !P2P(ro)) {
      const now = net.now(); arpSet(d, ro, nh, h.rif.vips?.has(nh) ? vmac(h.rif, nh) : h.rif.mac, now, h.port && ro.port);
      const mine = ro.ip.find(x => same4(x.a, nh, x.l)) || ro.ip[0]; if (mine) arpSet(h.rif.dev, h.rif, mine.a, ro.mac, now, h.port);
    } else if (typeof nh === 'bigint' && !P2P(ro)) { const now = net.now(); (d.rt.nd ??= {})[ro.name + '|' + nh] = { ip: nh, mac: h.rif.mac, r: ro.name, t: now, v: h.v }; const m = ro.ip6.find(x => (x.ll ? isLinkLocal(nh) : famOf(nh).same(x.a, nh, x.l))) || ro.ip6[0]; if (m) (h.rif.dev.rt.nd ??= {})[h.rif.name + '|' + m.a] = { ip: m.a, mac: ro.mac, r: h.rif.name, t: now, v: h.v }; }
    d = h.rif.dev; ri = h.rif; local = false; p.smac0 = ro.mac; p.inode = h.rif.kind === 'vlanif' && h.port ? rifOf(h.port)?.node : null;
    hops.push({ dev: d, rif: ri, ip: typeof nh === 'number' ? ri.ip[0]?.a : ri.ip6.find(x => !x.ll)?.a ?? ri.ip6[0]?.a });
  }
}
const vmac = (r, ip) => { const g = list(r.node, 'vrrp vrid ').find(x => x.vips.includes(ip)); return '0000-5e00-01' + (g ? g.vid.toString(16).padStart(2, '0') : '01'); };
export const srcOf = (d, v, vpn = null) => { for (const r of d.ifs.values()) { if ((r.vpn || null) !== vpn) continue; const x = v === 4 ? r.up && r.ip[0] : r.up && r.ip6.find(q => !q.ll); if (x) return x; } return null; };
const unnumbered = (d, r) => { const u = r.node && get(r.node, 'ip address unnumbered'); return u ? d.ifs.get(u.if)?.ip[0]?.a : undefined; };
function localBlocked(d, p) {
  if (!d.cfg || p.proto !== 'tcp' || p.est) return null;
  if (p.dp === 23 || p.dp === 22) { const a = get(d.cfg.s['uivty 1'], 'acl inbound'); if (a && acl(d, a.acl, p) !== 'permit') return 'vtyacl'; }
  return null;
}

// request and answer
let ident = 1;
export const newId = () => (ident = ident % 60000 + 1);
export function ttlOf(d) { return d.kind === 'host' ? 128 : d.kind === 'cloud' ? 128 : 255; }
export function roundTrip(net, dev, p, o = {}) {
  const a = send(net, dev, p, o);
  if (!a.ok) return { ...a, dir: 'out' };
  const q = { src: a.p.dst, dst: a.p.src, proto: a.p.proto, sp: a.p.dp, dp: a.p.sp, type: a.p.proto === 'icmp' ? 0 : undefined, est: true, ttl: ttlOf(a.dev) };
  if (a.p.proto === 'icmp' && a.p.type === 8 && silent(a.dev, 'echo-reply', a.in)) return { ...a, ok: false, why: 'noecho', dir: 'back', out: a }; if (a.self) return { ok: true, dev: a.dev, p: q, ttl: 255, out: a, trail: [], back: a, src: a.p.src };
  const b = send(net, a.dev, q, { vpn: a.in?.vpn });
  if (!b.ok || b.dev !== dev) return { ...b, ok: false, dir: 'back', out: a, why: b.why || 'wrongdev' };
  return { ok: true, dev: a.dev, out: a, back: b, ttl: b.p.ttl, trail: a.trail, src: a.p.src };
}
export const ping = (net, dev, dst, o = {}) => roundTrip(net, dev, { src: o.src, dst, proto: 'icmp', type: 8, sp: newId(), dp: 0, ttl: o.ttl ?? ttlOf(dev), dscp: o.dscp }, o);
export const connect = (net, dev, dst, port, o = {}) => roundTrip(net, dev, { src: o.src, dst, proto: o.proto || 'tcp', sp: 49152 + newId() % 16000, dp: port, ttl: ttlOf(dev) }, o);

// tracert: [{ ip | null, ok, end }]
export function trace(net, dev, dst, max = 30, o = {}) {
  const out = []; let dead = 0;
  for (let k = 1; k <= max; k++) {
    const ic = dev.kind === 'host', a = send(net, dev, { src: o.src, dst, proto: ic ? 'icmp' : 'udp', type: ic ? 8 : undefined, sp: 40000 + newId() % 9000, dp: ic ? 0 : 33434 + k, ttl: k }, { vpn: o.vpn });
    if (a.ok && silent(a.dev, ic ? 'echo-reply' : 'port-unreachable', a.in) || a.why === 'ttl' && silent(a.dev, 'ttl-exceeded', a.in)) { out.push({ ip: null, why: 'silent' }); if (a.ok) dead = 3; if (++dead >= 3 && a.ok || k === max) break; continue; }
    if (a.ok) { const b = send(net, a.dev, { src: a.p.dst, dst: a.p.src, proto: 'icmp', type: ic ? 0 : 3, sp: ic ? 0 : a.p.dp, dp: a.p.sp, np: ic ? undefined : 'udp', ttl: 255, est: true }, { vpn: a.in?.vpn }); out.push({ ip: b.ok && b.dev === dev || natBack(b, dev) ? dst : null, end: true }); break; }
    if (a.why === 'ttl') {
      const src = typeof dst === 'bigint' ? (a.in.ip6.find(x => !x.ll) || a.in.ip6[0])?.a : a.in.ip[0]?.a;
      const b = src === undefined ? { ok: false } : send(net, a.dev, { src, dst: a.p.src, proto: 'icmp', type: 11, sp: 0, dp: a.p.sp, np: a.p.proto, ttl: 255, est: true }, { vpn: a.in?.vpn });
      out.push({ ip: b.ok && b.dev === dev || natBack(b, dev) ? src : null }); dead = b.ok ? 0 : dead + 1;
    } else { out.push({ ip: null, why: a.why }); dead++; if (dead >= 3 || k === max) break; }
  }
  return out;
}
const natBack = (b, dev) => b.why === 'notmine' && b.dev === dev;
export const strWhy = r => r.why + (r.by ? ' ' + r.by : '') + '@' + (r.dev?.name || '') + (r.port ? ':' + r.port : '') + (r.nh !== undefined ? ' nh ' + strIp(r.nh) : '') + (r.dir ? ' ' + r.dir : '');
export { peer };
