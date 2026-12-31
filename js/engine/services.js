// DHCP, PPP / PPPoE, VRRP, WLAN (AC + fit AP), DNS / HTTP / FTP between hosts.
import { isTe, tePath } from './mpls.js';
import { get, has, kids, list } from './config.js';
import { same4, net4, bcast4, mask4, str4, parse4, parseMac, eui64, net6 } from './ip.js';
import { flood, vlanifUp, ownMap } from './l2.js';
import { bindings, aaaCheck, macName, nacOf } from './guard.js';
import { send, connect, lookup, natGlobals, tunnelEnds, isPublic, autoTun } from './l3.js';

// ------------------------------------------------------------------ DHCP
const poolFor = (d, a, vpn) => kids(d.cfg, 'pool').find(p => { const n = get(p, 'network'); return n && same4(n.ip, a, n.l) && !has(p, 'lock') && (get(p, 'vpn-instance')?.x ?? null) === (vpn ?? null); });
// what a pool tells besides the address: shown by "ipconfig /all" of the PC
const extras = n => { const o = {}; for (const [k, l] of [['nbns-list', 'nbns'], ['next-server', 'next'], ['bootfile', 'boot'], ['sname', 'sname'], ['dns-suffix', 'suffix'], ['sip-server', 'sip'], ['domain-name', 'domain']]) { const e = n?.e[k]; if (e) o[l] = [e.t].flat()[0].slice(k.length + 1); } for (const x of list(n, 'option ')) o['option ' + x.n] = [n.e[x.key].t].flat()[0].replace(/^option \d+ /, ''); return o; };
export function poolState(d, p) {
  const n = get(p, 'network'); if (!n) return { total: 0, used: [], ex: [] };
  const lo = net4(n.ip, n.l) + 1, hi = bcast4(n.ip, n.l) - 1, gw = get(p, 'gateway-list')?.l || [];
  const ex = list(p, 'excluded-ip-address '), sec = list(p, 'section '), res = list(p, 'reserved ip-address '), isEx = a => ex.some(x => a >= x.a && a <= (x.b ?? x.a)) || res.some(x => a >= x.a && a <= (x.b ?? x.a)) || sec.length > 0 && !sec.some(x => a >= x.a && a <= (x.b ?? x.a));
  const le = d.rt.leases.filter(x => x.pool === p.id);
  return { n, lo, hi, gw, isEx, le, total: Math.max(0, hi - lo + 1), exN: ex.reduce((s, x) => s + ((x.b ?? x.a) - x.a + 1), 0) };
}
function lease(net, d, key, mac, o) {
  const t = net.now(); d.rt.leases = d.rt.leases.filter(x => x.exp > t);
  const old = d.rt.leases.find(x => x.pool === key && x.mac === mac); if (old) { old.exp = t + o.secs; return old.ip; }
  const b = o.binds?.find(x => x.mac === mac);
  let ip = b?.ip;
  if (ip === undefined) {
    const used = new Set(d.rt.leases.filter(x => x.pool === key).map(x => x.ip)); for (const x of o.binds || []) used.add(x.ip);
    const live = net.hostIps();
    for (let a = o.hi; a >= o.lo; a--) if (!o.skip(a) && !used.has(a) && !live.has(a)) { ip = a; break; }         // Huawei gives the highest free address first
  }
  if (ip === undefined) return null;
  d.rt.leases.push({ pool: key, mac, ip, t, exp: t + o.secs });
  return ip;
}
const days = (n, k) => { const e = get(n, k); return e ? (e.unlimited ? 3650 : e.d + (e.h || 0) / 24 + (e.m || 0) / 1440) * 86400 : 86400; };
function serve(net, d, rif, mac, giaddr) {
  const mode = rif && get(rif.node, 'dhcp select')?.v;
  const st = (d.rt.dhcps ??= { discover: 0, request: 0, offer: 0, ack: 0, release: 0 }); st.discover++;
  if (giaddr === undefined && mode === 'interface') {
    const a = rif.ip[0]; if (!a) return null; const ex = list(rif.node, 'dhcp server excluded-ip-address ');
    const ip = lease(net, d, rif.name, mac, { lo: net4(a.a, a.l) + 1, hi: bcast4(a.a, a.l) - 1, skip: x => x === a.a || rif.vips?.has(x) || ex.some(e => x >= e.a && x <= (e.b ?? e.a)), binds: list(rif.node, 'dhcp server static-bind '), secs: days(rif.node, 'dhcp server lease') });
    if (ip === null) return { full: true };
    st.offer++; st.request++; st.ack++;
    return { ip, l: a.l, gw: a.a, dns: get(rif.node, 'dhcp server dns-list')?.l || [], domain: get(rif.node, 'dhcp server domain-name')?.v, server: a.a, dev: d.id };
  }
  if (mode !== 'global') return null;
  const p = poolFor(d, giaddr ?? rif.ip[0]?.a ?? 0, giaddr === undefined ? rif.vpn : null); if (!p) return { nopool: true };
  const s = poolState(d, p), own = d.own || new Map();
  const ip = lease(net, d, p.id, mac, { lo: s.lo, hi: s.hi, skip: x => s.gw.includes(x) || s.isEx(x) || own.has(x), binds: list(p, 'static-bind '), secs: days(p, 'lease') });
  if (ip === null) return { full: true };
  st.offer++; st.request++; st.ack++;
  const o43 = get(p, 'option 43');
  return { ip, l: s.n.l, gw: s.gw[0] ?? 0, dns: get(p, 'dns-list')?.l || (has(p, 'import all') ? Object.values(d.rt.dhcpc).flatMap(x => x.dns || []) : []), domain: get(p, 'domain-name')?.v, more: extras(p), server: rif.ip[0]?.a, dev: d.id, ac: o43?.ip, pool: p.id };
}
// one DISCOVER from an interface: { ok, lease } or { why }
export function dhcp(net, rif) {
  if (!rif || !rif.up) return { why: 'down' };
  const f = flood(net, rif); let why = f.recv.length ? 'noserver' : 'nobody';
  for (const h of f.recv) {
    const d = h.rif.dev; if (!d.cfg || !h.rif.node || !h.rif.up) continue;
    const m = get(h.rif.node, 'dhcp select')?.v; if (!m) continue;
    if (!has(d.cfg, 'dhcp enable')) { why = 'dhcpoff'; continue; }
    if (snooped(d, h) || stepsBlocked(h.step)) { why = 'snooping'; continue; } if (tooMany(net, h.rif.kind === 'vlanif' && h.port ? { dev: d, inP: h.port, v: h.v, prev: h.step } : h.step, rif.mac)) { why = 'snoopmax'; continue; }
    if (m === 'relay') {
      const srv = [...list(h.rif.node, 'dhcp relay server-ip '), ...(get(h.rif.node, 'dhcp relay server-select') ? list(d.cfg.s['dhcpgroup ' + get(h.rif.node, 'dhcp relay server-select').g], 'dhcp-server ') : [])]; if (!srv.length) { why = 'norelay'; continue; }
      const gi = h.rif.ip[0]?.a; if (!gi) continue;
      for (const s of srv) {
        const a = send(net, d, { src: gi, dst: s.ip, proto: 'udp', sp: 67, dp: 67 }); if (!a.ok || !a.dev.cfg) { why = 'relaypath'; continue; }
        if (!has(a.dev.cfg, 'dhcp enable')) { why = 'dhcpoff'; continue; }
        const inIf = a.in && get(a.in.node, 'dhcp select') ? a.in : null; if (!inIf || get(inIf.node, 'dhcp select').v !== 'global') { why = 'noselect'; continue; }
        const b = send(net, a.dev, { src: s.ip, dst: gi, proto: 'udp', sp: 67, dp: 67, est: true }); if (!b.ok || b.dev !== d) { why = 'relayback'; continue; }
        (d.rt.relay ??= { rx: 0, tx: 0 }).rx++; d.rt.relay.tx++;
        const l = serve(net, a.dev, inIf, rif.mac, gi); if (l && l.ip) return { ok: true, lease: { ...l, t: net.now(), via: d.id } }; why = l?.full ? 'full' : 'nopool';
      }
      continue;
    }
    const l = serve(net, d, h.rif, rif.mac); if (l && l.ip) return { ok: true, lease: { ...l, t: net.now() } }; why = l?.full ? 'full' : l?.nopool ? 'nopool' : why;
  }
  return { why, miss: f.miss };
}
const snoopOn = (d, v) => has(d.cfg, 'dhcp snooping enable') && (list(d.cfg, 'dhcp snooping enable vlan ').some(x => x.l.includes(v)) || has(d.cfg.s['vlan ' + v], 'dhcp snooping enable'));
function snooped() { return false; }
// "dhcp snooping max-user-number": a port, a VLAN or the switch may have only so many clients
function tooMany(net, step, mac) { for (let s = step; s; s = s.prev) { const d = s.dev; if (!d.cfg || !s.inP || !has(d.cfg, 'dhcp snooping enable')) continue; const l = bindings(net, d).filter(b => b.kind === 'dynamic' && b.mac !== mac), k = 'dhcp snooping max-user-number'; for (const [n, c] of [[d.cfg.s['if ' + s.inP.name], l.filter(b => b.if === s.inP.name)], [d.cfg.s['vlan ' + s.v], l.filter(b => b.v === s.v)], [d.cfg, l]]) { const m = get(n, k)?.x; if (m && c.length >= +m) return true; } } return false; }
// DHCP snooping: a server behind an untrusted port of a snooping switch is not heard
function stepsBlocked(step) {
  for (let s = step; s; s = s.prev) {
    const d = s.dev; if (d.kind !== 'switch' || !s.outP) continue; const n = d.cfg.s['if ' + s.outP.name]; const tr = get(n, 'eth-trunk'); const m = tr ? d.cfg.s['if Eth-Trunk' + tr.id] : n;
    const on = has(d.cfg, 'dhcp snooping enable') && (snoopOn(d, s.v) || has(m, 'dhcp snooping enable') || (s.inP && has(d.cfg.s['if ' + s.inP.name], 'dhcp snooping enable')));
    if (on && !has(m, 'dhcp snooping trusted') && !list(d.cfg.s['vlan ' + s.v], 'dhcp snooping trusted interface').some(x => x.x === (s.outP?.name))) return true;
  }
  return false;
}
// clients ask again whenever the network changed and they have no valid lease
export function dhcpClients(net) {
  let ch = false;
  for (const d of net.devices) {
    if (!net.running(d)) continue;
    for (const r of d.ifs.values()) {
      const want = d.kind === 'host' ? d.host.dhcp && d.host.auto !== false : d.kind === 'ap' ? true : r.dhcp;
      if (!want || !r.port && r.kind !== 'vlanif') continue;
      const cur = d.rt.dhcpc[r.name];
      if (cur && !r.up && d.kind !== 'host') { delete d.rt.dhcpc[r.name]; ch = true; continue; }
      if (cur || !r.up) continue;
      const a = dhcp(net, r); d.rt.dhcpWhy = a.why; if (a.ok) { d.rt.dhcpc[r.name] = a.lease; ch = true; }
    }
  }
  return ch;
}

// ------------------------------------------------------------------ PPP on serial links, PPPoE
const userOk = (d, u, p, svc) => { const x = get(d.cfg.s['aaa 1'], 'local-user ' + u); return !!x && x.pass === p && (!x.svc || x.svc.includes(svc)) && !x.block; };
export function auth(server, node, cd, cn) {                                            // the side with "ppp authentication-mode" checks the other
  const m = get(node, 'ppp authentication-mode'); if (!m) return null;
  const pap = get(cn, 'ppp pap local-user'), cu = get(cn, 'ppp chap user'), cp = get(cn, 'ppp chap password');
  const ok = m.v.some(v => (v === 'pap' ? pap && userOk(server, pap.u, pap.p, 'ppp') : cu && cp && userOk(server, cu.u, cp.p, 'ppp')));
  return ok ? null : 'ppp-auth';
}
export const encap = r => get(r.node, 'link-protocol')?.v || 'ppp';
export function pppLinks(net) {
  for (const d of net.devices) if (d.ifs) { d.rt.vts = {}; for (const r of d.ifs.values()) { delete r.peerIp; r.lp = null; } }
  for (const l of net.links) {
    if (l.a.t !== 'Serial' || !l.a.up) continue;
    const x = l.a.dev.ifs.get(l.a.name), y = l.b.dev.ifs.get(l.b.name); if (!x || !y || !x.node || !y.node) continue;
    let bad = encap(x) !== encap(y) ? 'encap' : null;
    if (!bad && encap(x) === 'fr') { const t = r => Object.keys(get(r.node, 'fr interface-type') || { dte: 1 }).find(k => ['dce', 'dte', 'nni'].includes(k)), a = t(x), b = t(y); if (!(a === 'dce' && b === 'dte' || a === 'dte' && b === 'dce' || a === 'nni' && b === 'nni')) bad = 'frtype'; } if (!bad && encap(x) === 'ppp') bad = auth(x.dev, x.node, y.dev, y.node) || auth(y.dev, y.node, x.dev, x.node);
    for (const [a, b] of [[x, y], [y, x]]) {
      a.lp = bad; a.up = !bad; if (bad || encap(a) !== 'ppp') continue;
      if (has(a.node, 'ip address ppp-negotiate')) { const g = giveAddr(b); a.ip = g ? [{ a: g, l: 32, dyn: true }] : []; a.dev.rt.ppp[a.name] = g ? { ip: g } : undefined; }
    }
    if (!bad && encap(x) === 'ppp') for (const [a, b] of [[x, y], [y, x]]) if (b.ip.length) a.peerIp = b.ip[0].a;
  }
}
export function giveAddr(b, mac) {
  const r = get(b.node, 'remote address'); if (!r) return null; if (r.ip !== undefined) return r.ip;
  const p = b.dev.cfg.s['pool ' + r.pool]; if (!p) return null; const s = poolState(b.dev, p); if (!s.n) return null;
  const k = 'ppp' + (mac || b.name), old = b.dev.rt.leases.find(x => x.pool === p.id && x.mac === k); if (old) return old.ip;
  const used = new Set(b.dev.rt.leases.filter(x => x.pool === p.id).map(x => x.ip));
  for (let a = s.hi; a >= s.lo; a--) if (!s.gw.includes(a) && !s.isEx(a) && !used.has(a) && !b.dev.own?.has(a)) { b.dev.rt.leases.push({ pool: p.id, mac: k, ip: a, t: 0, exp: Infinity }); return a; }
  return null;
}
export function pppoe(net) {
  for (const d of net.devices) if (d.ifs) { d.rt.vts = {}; d.rt.leases = d.rt.leases.filter(x => x.exp !== Infinity); for (const r of d.ifs.values()) if (r.kind === 'vt') r.up = false; }
  for (const d of net.devices) if (d.cfg && net.running(d)) for (const r of d.ifs.values()) {
    if (r.kind !== 'dialer') continue;
    r.up = false; r.why = 'nobundle'; d.rt.ppp[r.name] = undefined; const b = get(r.node, 'dialer bundle'); if (!b || !r.admin) continue;
    const phy = [...d.ifs.values()].find(x => x.up && get(x.node, 'pppoe-client dial-bundle')?.n === b.n); if (!phy) { r.why = 'nophy'; continue; }
    r.why = 'noserver';
    for (const h of flood(net, phy).recv) {
      const s = h.rif.dev, e = h.rif.node && get(h.rif.node, 'pppoe-server bind'); if (!e) continue; const vt = s.ifs.get('Virtual-Template' + e.vt); if (!vt || !vt.admin) { r.why = 'novt'; continue; }
      const bad = auth(s, vt.node, d, r.node) || (has(r.node, 'ppp authentication-mode') ? auth(d, r.node, s, vt.node) : null); if (bad) { r.why = bad; continue; }
      let ip = get(r.node, 'ip address')?.ip; if (has(r.node, 'ip address ppp-negotiate')) { ip = giveAddr(vt, phy.mac); if (!ip) { r.why = 'noaddr'; continue; } }
      if (ip === undefined) { r.why = 'noaddr'; continue; }
      const dns = get(vt.node, 'ppp ipcp dns')?.l;
      r.up = true; r.why = null; r.ip = [{ a: ip, l: 32, dyn: true }]; d.rt.ppp[r.name] = { dev: s.id, if: vt.name, ip, gw: vt.ip[0]?.a, dns, phy: phy.name, smac: h.rif.mac };
      if (vt.ip.length) r.peerIp = vt.ip[0].a; vt.up = true; (s.rt.vts[vt.name] ??= []).push({ dev: d.id, if: r.name, ip, mac: phy.mac, phy: h.rif.name });
      break;
    }
  }
}

// ------------------------------------------------------------------ interface state, VRRP
export function l3Up(net) {
  for (const d of net.devices) {
    if (!d.ifs) continue;
    const run = net.running(d);
    for (const r of d.ifs.values()) {
      if (r.kind === 'vbdif') { const B = d.bd?.get(r.bd); r.up = run && r.admin && !!B && (B.subs.some(x => x.up && x.enc) || B.vteps.length > 0); }
      if (r.kind === 'vlanif') r.up = run && r.admin && d.vl.has(r.vlan) && vlanifUp(d, r.vlan);
      if (r.kind === 'tunnel') {
        const te = isTe(r), e = te ? { src: undefined, dst: get(r.node, 'destination')?.ip, pr: 'mpls te' } : tunnelEnds(d, r); let ok = run && r.admin && !!e && !!d.fib; if (te && ok) ok = !!tePath(net, d, r);
        if (ok && !te && !autoTun(r)) { const t = lookup(d, e.dst); ok = !!t && t.pick.rif?.kind !== 'null' && t.pick.rif !== r; }
        r.up = ok; r.end = e;
      }
      r.vips = null; r.vip6 = null;
    }
  }
}
export function owners(net) {
  for (const d of net.devices) {
    d.own = new Map(); d.vown = new Map(); if (!d.ifs || !net.running(d)) continue;
    for (const r of d.ifs.values()) {
      if (!r.up || r.l2) continue;
      const own = ownMap(d, r.vpn); for (const x of r.ip) own.set(x.a, r); for (const x of r.ip6) if (!x.ll) own.set(x.a, r);
      r.natg = r.node ? natGlobals(d, r) : null;
    }
    d.rt.direct = [...d.ifs.values()].filter(r => r.up).flatMap(r => r.ip);
  }
}
export function trackDown(net, d, t) {
  if (t.if) { const r = d.ifs.get(t.if); return !r || !(r.l2 || !r.ip.length ? r.up : r.up); }
  if (t.nqa) return !net.nqaUp(d, t.nqa); if (t.ipl) return !net.ipLinkUp(d, t.ipl); if (t.bfd) return !net.bfdUp(d, t.bfd);
  return false;
}
export function vrrp(net) {
  const G = [];
  for (const d of net.devices) if (d.cfg && d.ifs && net.running(d)) for (const r of d.ifs.values()) if (r.node) for (const g of list(r.node, 'vrrp vrid ')) {
    let pri = g.pri ?? 100; for (const t of g.track || []) if (trackDown(net, d, t)) pri = t.inc ? pri + t.inc : Math.max(1, pri - (t.red ?? 10));
    const owner = r.ip.some(x => g.vips.includes(x.a)); if (g.hrp && d.hrp) pri = d.hrp.st === 'active' ? 254 : 1; G.push({ d, r, g, pri: owner ? 255 : pri, st: r.up && r.ip.length && g.vips.length ? 'Backup' : 'Initialize' });
  }
  for (const x of G) {
    if (x.st === 'Initialize') continue; let master = x;
    for (const h of flood(net, x.r).recv) for (const y of G) if (y.r === h.rif && y.st !== 'Initialize' && y.g.vid === x.g.vid && y.d !== x.d && JSON.stringify(y.g.auth ?? null) === JSON.stringify(x.g.auth ?? null) && y.g.vips.some(v => x.g.vips.includes(v)))
      if (y.pri > master.pri || (y.pri === master.pri && y.r.ip[0].a > master.r.ip[0].a)) master = y;
    x.master = master; if (master === x) x.now = 'Master';
  }
  for (const d of net.devices) d.vrrp = [];
  const S = []; for (const d of net.devices) { d.vrrp6 = []; if (d.cfg && d.ifs && net.running(d)) for (const r of d.ifs.values()) if (r.node) for (const g of list(r.node, 'vrrp6 vrid ')) { let pri = g.pri ?? 100; for (const t of g.track || []) if (trackDown(net, d, t)) pri = Math.max(1, pri - (t.red ?? 10)); S.push({ d, r, g, pri, st: r.up && r.ip6.length && g.ll !== undefined ? 'Backup' : 'Initialize' }); } }
  for (const x of S) { x.d.vrrp6.push(x); if (x.st === 'Initialize') continue; let m = x; for (const h of flood(net, x.r).recv) for (const y of S) if (y.r === h.rif && y.st !== 'Initialize' && y.g.vid === x.g.vid && y.d !== x.d && y.g.ll === x.g.ll && (y.pri > m.pri || (y.pri === m.pri && y.r.ip6[0].a > m.r.ip6[0].a))) m = y; if (m === x) x.now = true; }
  for (const x of S) if (x.now) { x.st = 'Master'; x.r.vip6 = new Set([...(x.r.vip6 || []), x.g.ll, ...x.g.vips]); for (const v of x.g.vips) ownMap(x.d, x.r.vpn).set(v, x.r); }
  for (const x of G) { if (x.now) x.st = 'Master'; x.d.vrrp.push(x); if (x.st === 'Master') { x.r.vips = new Set([...(x.r.vips || []), ...x.g.vips]); for (const v of x.g.vips) ownMap(x.d, x.r.vpn).set(v, x.r); } }
}

// ------------------------------------------------------------------ WLAN: the controller, its access points, the stations
const prof = (w, k, id) => w && id !== undefined ? w.s[`${k} ${id}`] : null;
export const wlanOf = d => (d.cfg ? d.cfg.s['wlan 1'] : null);
export function apEntry(ac, ap) {
  const w = wlanOf(ac); if (!w) return null; const no = get(w, 'ap auth-mode')?.v === 'no-auth';
  return kids(w, 'apid').find(n => parseMac(n.mac || '') === ap.mac || (n.sn && n.sn === ap.sn)) || (no ? 'noauth' : null);
}
const poolVlan = (ac, p) => (p ? get(ac.cfg.s['vlanpool ' + p], 'vlan')?.l?.[0] : undefined), WEP = c => { const i = get(c, 'wep default-key')?.x ?? 0; return get(c, 'wep key ' + i)?.k ?? null; };
// the traffic profile of a VAP: isolation of its users and their speed
const traf = (w, p) => { const n = w.s['wprof traffic-profile ' + get(p, 'traffic-profile')?.x], q = (a, b) => { const t = Object.values(n?.e || {}).map(e => [e.t].flat()[0]).map(x => new RegExp(`^rate-limit ${a} ${b} (\\d+)`).exec(x)).find(Boolean); return t ? +t[1] : undefined; }; return n ? { iso: Object.keys(n.e).some(k => k.startsWith('user-isolate')), up: q('client', 'up') ?? q('vap', 'up'), down: q('client', 'down') ?? q('vap', 'down') } : {}; };
const rng = (ra, ns) => { const e = ns.map(n => n && get(n.s?.['radio ' + ra], 'eirp')?.v).find(x => x !== undefined); return e === undefined ? 1 : Math.min(1.3, Math.max(.35, 10 ** ((e - 28) / 35))); };
export function vapsOf(ac, entry) {                                             // [{ ssid, vlan, mode, sec, key, radio, wid, hide }]
  const w = wlanOf(ac), g = prof(w, 'apgroup', (entry !== 'noauth' && get(entry, 'ap-group')?.v) || 'default'), out = [];
  const src = [...list(g, 'vap-profile '), ...(entry !== 'noauth' ? list(entry, 'vap-profile ') : [])];
  for (const v of src) {
    const p = prof(w, 'vapprof', v.name); if (!p) continue;
    const s = prof(w, 'ssidprof', get(p, 'ssid-profile')?.v ?? 'default'), c = prof(w, 'secprof', get(p, 'security-profile')?.v ?? 'default'), k = get(c, 'security');
    for (const ra of v.radio === 'all' ? [0, 1] : [v.radio]) out.push({ ssid: get(s, 'ssid')?.v ?? 'HUAWEI-WLAN', vlan: get(p, 'service-vlan')?.v ?? poolVlan(ac, get(p, 'service-vlan')?.p) ?? 1, mode: get(p, 'forward-mode')?.v === 'tunnel' ? 'tunnel' : 'direct', pool: get(p, 'service-vlan')?.p, sec: k?.sec || 'open', key: k?.sec === 'wep' ? WEP(c) : k?.key ?? null, max: get(s, 'max-sta-number')?.v, tr: traf(w, p), rf: rng(ra, [entry !== 'noauth' ? entry : null, g]), radio: ra, wid: v.wid, hide: has(s, 'ssid-hide enable'), prof: v.name });
  }
  return out;
}
const nacVap = (ac, p) => (p && get(p, 'authentication-profile') ? nacOf(ac, { e: { 'authentication-profile': { a: { v: get(p, 'authentication-profile').x } } }, s: {} }) : null);
export const RANGE = 260;                                                        // how far an access point reaches on the canvas
export function wlan(net) {
  const aps = net.devices.filter(d => d.kind === 'ap'), acs = net.devices.filter(d => d.kind === 'ac' && net.running(d) && d.cfg);
  for (const a of acs) { a.apst = new Map(); a.tunnelStas = []; }
  for (const ap of aps) {
    ap.stas = []; ap.vaps = []; ap.ac = null; ap.state = 'off'; if (!net.running(ap)) continue;
    if (ap.simple?.ssid) { ap.state = 'auto'; for (const r of [0, 1]) ap.vaps.push({ ssid: ap.simple.ssid, key: ap.simple.key || null, sec: ap.simple.key ? 'wpa-wpa2' : 'open', vlan: 1, mode: 'direct', radio: r, wid: 1 }); continue; }
    const nic = ap.ifs.get(ap.ports[0].name), l = ap.rt.dhcpc[nic.name]; ap.state = nic.up ? 'idle' : 'nolink'; if (!nic.up) continue;
    if (!l) { ap.state = 'noip'; continue; }
    let ac = null;
    const ifs = a => { const s = get(a.cfg, 'capwap source'); if (!s) return []; const r = s.ip !== undefined ? a.own.get(s.ip) : a.ifs.get(s.if); return r && r.up ? r.ip.map(x => x.a) : []; };
    if (l.ac !== undefined) for (const a of acs) if (ifs(a).includes(l.ac)) { const t = send(net, ap, { dst: l.ac, proto: 'udp', sp: 5246, dp: 5246 }); if (t.ok && t.dev === a) { const b = send(net, a, { src: l.ac, dst: t.p.src, proto: 'udp', sp: 5246, dp: 5246, est: true }); if (b.ok && b.dev === ap) ac = a; } }
    if (!ac) for (const h of flood(net, nic).recv) if (acs.includes(h.rif.dev) && h.rif.ip.some(x => ifs(h.rif.dev).includes(x.a))) { ac = h.rif.dev; break; }
    if (!ac) { ap.state = 'noac'; continue; }
    const wl0 = wlanOf(ac), bk = has(wl0, 'ap blacklist mac ' + ap.mac), wh = list(wl0, 'ap whitelist').some(x => x.m === ap.mac || x.sn === ap.sn), e = bk ? null : apEntry(ac, ap) || (wh ? 'noauth' : null); if (!e) { ap.state = 'unauth'; ac.apst.set(ap.id, { ap, st: 'unauth' }); continue; }
    ap.state = 'normal'; ap.ac = ac; ap.entry = e; ac.apst.set(ap.id, { ap, st: 'nor', ip: l.ip, e }); const off = [ac.cfg.s['wlan 1']?.s['apgroup ' + ((e !== 'noauth' && get(e, 'ap-group')?.v) || 'default')], e !== 'noauth' ? e : null].flatMap(n => (n ? kids(n, 'radio') : [])).filter(n => has(n, 'radio disable') || get(n, 'work-mode')?.monitor).map(n => +n.id); ap.vaps = vapsOf(ac, e).filter(v => !off.includes(v.radio));
  }
  for (const d of net.devices) if (d.kind === 'host' && d.m.wireless) {
    const nic = d.ifs.get('WLAN0'); const before = nic.sta; nic.sta = null; nic.up = false; d.assoc = null; if (!net.running(d) || !d.host.ssid) { d.wifi = d.host.ssid ? 'off' : 'none'; continue; }
    const near = aps.filter(a => a.vaps.length && dist(a, d) <= RANGE * 1.3).sort((a, b) => dist(a, d) - dist(b, d)); let st = 'nossid';
    for (const a of near) {
      if (d.host.ap && d.host.ap !== a.id) continue;
      const v = a.vaps.find(x => x.ssid === d.host.ssid && (d.host.radio === undefined || x.radio === d.host.radio) && dist(a, d) <= RANGE * (x.rf ?? 1)); if (!v) continue;
      const nx = a.ac && nacVap(a.ac, a.ac.cfg.s['wlan 1']?.s['vapprof ' + v.prof]), D1 = d.host.dot1x; if (v.key === '\u0003dot1x' || nx?.dot1x) { const q = nx?.dot1x && D1?.on && D1.u ? aaaCheck(net, a.ac, D1.u, D1.p || '', '8021x', nx.dom) : null; if (!q?.ok) { st = 'dot1x'; continue; } } else if (v.sec !== 'open' && v.key !== (d.host.key || '')) { st = 'key'; continue; } if (nx?.mac && !nx.dot1x) { const u = macName(nic.mac, nx.mac.fmt), q = aaaCheck(net, a.ac, u, u, '8021x', nx.dom); if (!q.ok) { st = 'macauth'; continue; } } if (v.max && a.stas.filter(z => z.v.prof === v.prof && z.radio === v.radio).length >= v.max) { st = 'full'; continue; }
      const w = a.ac && a.ac.cfg.s['wlan 1'], vp = w?.s['vapprof ' + v.prof], bl = vp && w.s['blackl ' + get(vp, 'sta-blacklist-profile')?.v], wl2 = vp && w.s['whitel ' + get(vp, 'sta-whitelist-profile')?.v]; if ((bl && has(bl, 'sta-mac ' + nic.mac)) || (wl2 && !has(wl2, 'sta-mac ' + nic.mac))) { st = 'black'; continue; }
      const pn = v.pool && a.ac?.cfg.s['vlanpool ' + v.pool], pl = pn && get(pn, 'vlan')?.l || [], pv = pl.length > 1 && get(pn, 'assignment') ? pl[(get(pn, 'assignment').even ? aps.reduce((q, z) => q + z.stas.length, 0) : parseInt(nic.mac.slice(-2), 16)) % pl.length] : v.vlan; const s = { dev: d, nic, ap: a, vlan: pv, mode: v.mode, ac: a.ac, ssid: v.ssid, radio: v.radio, v }; nic.sta = s; nic.up = true; d.assoc = s; a.stas.push(s); if (v.mode === 'tunnel' && a.ac) (a.ac.tunnelStas ??= []).push(s); st = 'ok'; break;
    }
    d.wifi = st; void before;
  }
}
const dist = (a, b) => Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
export const inRange = (net, d) => net.devices.filter(a => a.kind === 'ap' && a.vaps?.length && dist(a, d) <= RANGE * 1.3).flatMap(a => a.vaps.filter(v => !v.hide && dist(a, d) <= RANGE * (v.rf ?? 1)).map(v => ({ ...v, ap: a, dbm: -Math.round(30 + dist(a, d) / 6) })));

// ------------------------------------------------------------------ IPv6 router advertisements for hosts
// who answers DHCPv6 on an interface: a pool of this device, or a server behind the relay
function srv6(net, o) { if (!o.node || !o.up || !o.dev.cfg) return null; const pn = get(o.node, 'dhcpv6 server')?.n; if (pn) return has(o.dev.cfg, 'dhcp enable') && o.dev.cfg.s['pool6 ' + pn] ? { dev: o.dev, pn, pool: o.dev.cfg.s['pool6 ' + pn] } : null; for (const e of list(o.node, 'dhcpv6 relay destination ')) { if (!o.dev.fib) continue; const t = send(net, o.dev, { dst: e.ip, proto: 'udp', sp: 546, dp: 547 }); if (!t.ok || !t.dev.cfg || !has(t.dev.cfg, 'dhcp enable')) continue; const me = o.ip6.find(x => !x.ll), pool = me && kids(t.dev.cfg, 'pool6').find(n => { const p = get(n, 'address prefix')?.p; return p && net6(me.a, p.l) === net6(p.a, p.l); }); if (pool) return { dev: t.dev, pn: pool.id, pool }; } return null; }
export function ra(net) {
  for (const d of net.devices) if (d.ifs && (d.kind === 'host' || d.cfg)) for (const r of d.ifs.values()) {
    if (!(d.kind === 'host' ? d.host.auto6 : has(r.node, 'ipv6 address auto global')) || !r.up) continue;
    d.rt.ra = null;
    for (const h of flood(net, r).recv) { const o = h.rif; if (!o.node || !o.up || !has(o.node, 'undo ipv6 nd ra halt')) continue; const g = o.ip6.find(x => !x.ll); if (g) { d.rt.ra = { a: net6(g.a, 64), gw: o.ip6.find(x => x.ll).a }; break; } }
    // DHCPv6: an address from the pool of a server on the same segment
    if (d.kind === 'host') { let L = null; for (const h of flood(net, r).recv) { const o = h.rif, S6 = srv6(net, o), pn = S6?.pn, pool = S6?.pool, p = get(pool, 'address prefix')?.p; if (!p || !o.ip6.some(x => !x.ll && net6(x.a, p.l) === net6(p.a, p.l))) continue; const l6 = S6.dev.rt.l6 ??= []; let e = l6.find(x => x.mac === r.mac && x.pool === pn); if (!e) { const ex = list(pool, 'excluded-address '), bad = a => o.dev.own.has(a) || S6.dev.own.has(a) || l6.some(x => x.a === a) || ex.some(x => a >= x.a && a <= x.b); let a = net6(p.a, p.l) + 1n; while (bad(a)) a++; l6.push(e = { mac: r.mac, pool: pn, a }); } L = { a: e.a, l: p.l, dns: list(pool, 'dns-server ')[0]?.ip }; break; } d.rt.d6 = L; r.ip6 = r.ip6.filter(x => !x.d6); if (L) { r.ip6.push({ a: L.a, l: L.l, d6: true }); } }
    r.ip6 = r.ip6.filter(x => !x.ra); if (d.rt.ra && !(d.kind === 'host' && d.rt.d6)) r.ip6.push({ a: eui64(d.rt.ra.a, r.mac), l: 64, ra: true });
  }
}

// ------------------------------------------------------------------ names and servers
export const WORLD = { 'google.com': '142.250.181.238', 'www.google.com': '142.250.181.238', 'dns.google': '8.8.8.8', 'one.one.one.one': '1.1.1.1', 'huawei.com': '121.37.49.12', 'www.huawei.com': '121.37.49.12', 'example.kz': '91.185.10.34', 'www.example.kz': '91.185.10.34', 'github.com': '140.82.121.4', 'pool.ntp.org': '80.241.0.72' };
export function resolve(net, d, name, dep = 0) {
  const a = parse4(name); if (a !== null) return { ip: a }; if (!dep && !name.includes('.')) { const sx = d.cfg ? list(d.cfg, 'dns domain').map(x => x.x) : [d.rt.dhcpc?.[d.ports[0].name]?.domain]; for (const x of sx) if (x) { const r = resolve(net, d, `${name}.${x}`, 1); if (r.ip !== undefined) return r; } }
  const servers = d.kind === 'host' ? (d.host.dhcp ? d.rt.dhcpc[d.ports[0].name]?.dns || [] : [d.host.dns, d.host.dns2].filter(Boolean)) : list(d.cfg, 'dns server ').map(x => x.ip);
  if (d.cfg) { const h = get(d.cfg, 'ip host ' + name); if (h) return { ip: h.ip }; if (!dep && !has(d.cfg, 'dns resolve')) return { why: 'dnsoff' }; }
  if (!servers.length) return { why: 'nodns' };
  let why = 'dnspath';
  for (const s of servers) {
    const t = connect(net, d, s, 53, { proto: 'udp' }); if (!t.ok) continue;
    const o = t.dev; if (o.kind === 'cloud' && isPublic(s)) { const w = WORLD[name.toLowerCase()]; if (w) return { ip: parse4(w), server: s }; why = 'noname'; continue; }
    if (o.cfg && dep < 4 && (has(o.cfg, 'dns proxy enable') || has(o.cfg, 'dns relay enable'))) { const h = get(o.cfg, 'ip host ' + name), px = has(o.cfg, 'dns proxy enable'), r = h && px ? { ip: h.ip } : list(o.cfg, 'dns server ').length ? resolve(net, o, name, dep + 1) : { why: 'dnspath' }; if (r.ip !== undefined) return { ip: r.ip, server: s, dev: o }; const sp = get(o.cfg, 'dns spoofing')?.ip; if (sp !== undefined && ['dnspath', 'nodns'].includes(r.why)) return { ip: sp, server: s, dev: o }; why = r.why || why; continue; }
    const z = o.host?.svc?.dns; if (!z?.on) { why = 'dnsstopped'; continue; }
    const r = z.rec.find(x => x.n.toLowerCase() === name.toLowerCase()); if (r) return { ip: r.ip, server: s, dev: o };
    why = 'noname';
  }
  return { why };
}
export function http(net, d, url) {
  const m = /^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/i.exec(url.trim()); if (!m) return { why: 'url' };
  const n = resolve(net, d, m[1]); if (n.why) return { why: n.why, host: m[1] };
  const port = +(m[2] || 80), t = connect(net, d, n.ip, port); if (!t.ok) return { why: 'path', at: t, ip: n.ip };
  for (const h of t.out?.hops || []) { const fd = h.dev; if (!fd.m.fw) continue; const ss = [...fd.rt.fws.values()].find(x => x.dp === port && x.proto === 'tcp' && x.rule), r = ss && fd.cfg.s['secpolicy 1']?.s['secrule ' + ss.rule], pn = r && get(r, 'profile url-filter')?.x, U = pn && kids(fd.cfg, 'urlprof').find(x => x.id === pn); if (U) { const full = (m[1] + (m[3] || '/')).toLowerCase(), hit = k => list(U, `add ${k} `).some(x => { const q = x.v.toLowerCase(); return q.startsWith('*') ? full.includes(q.replace(/\*/g, '')) : full.startsWith(q.replace(/\*$/, '')) || m[1].toLowerCase() === q; }); if (!hit('whitelist') && (hit('blacklist') || get(U, 'default action')?.block)) { net.log(fd, 'URL', 4, 'FILTER', `The URL filtering policy was matched. (Url=${full}, ProfileName=${pn}, Action=Block)`); return { ok: true, status: '403', server: fd.name, ip: n.ip, dev: fd, via: t, blocked: true, body: `<html><body><h1>Blocked</h1><p>${fd.name}: the page is forbidden by the URL filter "${pn}".</p></body></html>` }; } } }
  const s = t.dev; let body = null, server = 'ENSP HttpServer';
  if (s.kind === 'cloud' && s.host.internet && isPublic(n.ip)) { body = `<html><body><h1>${m[1]}</h1><p>The internet of the lab answers for every public address.</p></body></html>`; server = 'NetQuest-Internet'; }
  else if (s.host?.svc?.http?.on && (s.host.svc.http.port || 80) === port) body = s.host.svc.http.page;
  else if (s.cfg && has(s.cfg, 'http server enable')) body = '<html><body><h1>' + s.name + '</h1></body></html>';
  if (body === null) return { why: 'refused', ip: n.ip, dev: s };
  return { ok: true, status: '200 OK', body, server, ip: n.ip, dev: s, via: t };
}
export const maskStr = l => str4(mask4(l));
