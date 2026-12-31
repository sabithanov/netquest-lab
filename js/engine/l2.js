// Layer 1 and 2: run-time interfaces, Eth-Trunk / LACP, VLAN tagging, spanning tree, flooding.
import { get, has, kids, list } from './config.js';
import { SPEED } from './catalog.js';
import { parse4, linkLocalOf, eui64, macAdd } from './ip.js';
import { vlanBySource, voiceVlan, nacGate } from './guard.js';
import { acIn, carry, vsiIn } from './l2vpn.js';

// the addresses a device owns: in the public table, or in the table of a VPN instance
export const ownMap = (d, v) => (v ? (d.vown ??= new Map()).get(v) || d.vown.set(v, new Map()).get(v) : d.own);
const ifNum = n => /(\d[\d/.:]*)$/.exec(n)?.[1] || '';
export const shortName = n => n.replace('XGigabitEthernet', 'XGE').replace('GigabitEthernet', 'GE').replace(/^Ethernet/, 'Eth').replace('LoopBack', 'Loop').replace(/^Tunnel/, 'Tun');

// ------------------------------------------------------------------ run-time interfaces
export function buildIfs(net) {
  for (const p of net.ports()) p.up = false;
  for (const l of net.links) {
    const ok = net.running(l.a.dev) && net.running(l.b.dev) && adminUp(l.a) && adminUp(l.b) && !l.bad;
    l.a.up = l.b.up = ok;
  }
  for (const d of net.devices) {
    d.ifs = new Map(); d.bports = []; d.stas = d.stas || [];
    if (d.kind === 'host' || d.kind === 'cloud' || d.kind === 'ap') hostIfs(net, d);
    else if (d.kind !== 'hub') cliIfs(net, d);
  }
  for (const d of net.devices) if (d.cfg) trunks(d, net); for (const d of net.devices) if (d.cfg) for (const r of d.ifs.values()) { const m = get(r.node, 'mac-address')?.x; if (m && !r.l2) r.mac = m; }
  for (const d of net.devices) if (d.cfg) for (const r of d.ifs.values()) { const v = get(r.node, 'ip binding vpn-instance')?.v; r.vpn = v && d.cfg.s['vpn ' + v] ? v : null; }
  for (const d of net.devices) if (d.cfg) { d.vl = new Set([1, ...(get(d.cfg, 'vlan batch')?.l || [])]); superVlans(d); }
}
export function adminUp(p) {
  const d = p.dev;
  if (!d.cfg || d.kind === 'ap') return true;
  if (d.rt.err[p.name] || d.mon?.has(p.name)) return false;
  return !has(d.cfg.s['if ' + p.name], 'shutdown');
}
const peer = p => (p.link ? (p.link.a === p ? p.link.b : p.link.a) : null);
export { peer };

function hostIfs(net, d) {
  d.ports.forEach((p, i) => {
    if (d.kind === 'ap' && i > 0) return;
    const h = d.kind === 'cloud' ? d.host.if?.[p.name] || (i === 0 ? d.host : {}) : d.host;
    const r = { dev: d, name: p.name, short: p.short, kind: 'nic', port: p, l2: false, mac: d.kind === 'cloud' ? macAdd(d.mac, i) : d.mac, admin: true, ip: [], ip6: [], up: p.up };
    const lease = d.rt.dhcpc[p.name];
    if (h.dhcp) { if (lease) r.ip.push({ a: lease.ip, l: lease.l }); } else if (h.ip) r.ip.push({ a: h.ip, l: h.l || 24 });
    for (const x of h.more || []) r.ip.push(x);
    r.ip6.push({ a: linkLocalOf(r.mac), l: 64, ll: true });
    if (h.ip6) r.ip6.push({ a: h.ip6, l: h.l6 || 64 });
    if (h.auto6 && d.rt.d6) r.ip6.push({ a: d.rt.d6.a, l: d.rt.d6.l, d6: true }); else if (h.auto6 && d.rt.ra) r.ip6.push({ a: eui64(d.rt.ra.a, r.mac), l: 64, ra: true });
    d.ifs.set(p.name, r);
  });
}

function addrs(d, r, n) {
  const e = get(n, 'ip address');
  const dh = d.rt.dhcpc[r.name];
  if (has(n, 'ip address dhcp-alloc')) { if (dh) r.ip.push({ a: dh.ip, l: dh.l, dyn: true }); r.dhcp = true; }
  else if (has(n, 'ip address ppp-negotiate') || r.kind === 'dialer' && !e) { const g = d.rt.ppp[r.name]; if (g?.ip) r.ip.push({ a: g.ip, l: 32, dyn: true }); }
  else if (e) { r.ip.push({ a: e.ip, l: e.l }); for (const s of list(n, 'ip address sub ')) r.ip.push({ a: s.ip, l: s.l, sub: true }); }
  if (has(n, 'ipv6 enable') && has(d.cfg, 'ipv6')) {
    r.v6 = true;
    const ll = list(n, 'ipv6 address ').find(x => x.ll);
    r.ip6.push({ a: ll ? ll.ip : linkLocalOf(r.mac), l: r.kind === 'loop' ? 128 : 64, ll: true });
    for (const x of list(n, 'ipv6 address ')) if (!x.ll && !x.auto) r.ip6.push({ a: x.eui ? eui64(x.ip, r.mac) : x.ip, l: x.l });
    if (!r.ip6.some(x => !x.ll) && !ll && !has(n, 'ipv6 address auto link-local') && !has(n, 'ipv6 address auto global')) r.ip6.length = 0;
    if (has(n, 'ipv6 address auto global') && d.rt.ra) r.ip6.push({ a: eui64(d.rt.ra.a, r.mac), l: 64, ra: true });
  }
}

function cliIfs(net, d) {
  const run = net.running(d), root = d.cfg;
  d.ports.forEach((p, i) => {
    const n = root.s['if ' + p.name], l2 = has(n, 'undo portswitch') ? false : has(n, 'portswitch') ? true : p.l2;
    const r = {
      dev: d, name: p.name, short: p.short, kind: p.t === 'MEth' ? 'meth' : p.t === 'Serial' ? 'serial' : 'phy', port: p, node: n, l2, mac: macAdd(d.mac, d.kind === 'router' ? i : 0), admin: !has(n, 'shutdown') && !d.rt.err[p.name],
      ip: [], ip6: [], up: p.up, idx: i + 1, speed: SPEED[p.t], tr: get(n, 'eth-trunk')?.id,
    };
    if (l2) d.bports.push(r); else addrs(d, r, n);
    d.ifs.set(p.name, r);
  });
  for (const n of kids(root, 'if')) {
    if (d.ifs.has(n.id)) continue;
    const id = n.id, admin = !has(n, 'shutdown'), base = { dev: d, name: id, short: shortName(id), node: n, l2: false, admin, ip: [], ip6: [], up: run && admin, mac: d.mac };
    let r;
    if (n.l2sub) { const e = get(n, 'encapsulation'), par = d.ifs.get(id.slice(0, id.indexOf('.'))) || { up: false }; r = { ...base, kind: 'l2sub', l2: true, parent: par, up: par.up && admin, port: par.port, enc: e || null, bd: get(n, 'bridge-domain')?.v }; }
    else if (id.startsWith('Vbdif')) r = { ...base, kind: 'vbdif', bd: +ifNum(id), up: false, speed: 1000 };
    else if (id.startsWith('Nve')) r = { ...base, kind: 'nve', l2: true, up: run && admin && !!get(n, 'source') };
    else if (id.includes('.')) {
      const par = d.ifs.get(id.slice(0, id.indexOf('.'))) || { up: false, mac: d.mac };
      const q = get(n, 'qinq termination'), v = get(n, 'dot1q termination vid') || get(n, 'vlan-type dot1q');
      r = { ...base, kind: 'sub', parent: par, up: par.up && admin, mac: par.mac, port: par.port, vid: v ? v.v : null, qinq: q || null, needBc: has(n, 'dot1q termination vid') || !!q };
      r.bc = !r.needBc || has(n, 'arp broadcast enable') || d.m.os !== 'ar' || !!d.m.simple;   // the AR in eNSP needs it, a known trap
    } else if (id.startsWith('Vlanif')) r = { ...base, kind: 'vlanif', vlan: +ifNum(id), up: false };
    else if (id.startsWith('Eth-Trunk')) {
      const l2 = d.kind === 'router' ? has(n, 'portswitch') : !has(n, 'undo portswitch');
      r = { ...base, kind: 'trunk', id: +ifNum(id), l2, up: false, idx: 1000 + +ifNum(id), mem: [], sel: [], lacp: get(n, 'mode')?.v === 'lacp', mac: macAdd(d.mac, d.kind === 'router' ? 200 + +ifNum(id) : 0) };
      if (l2) d.bports.push(r);
    } else if (id.startsWith('LoopBack')) r = { ...base, kind: 'loop' };
    else if (id.startsWith('Tunnel')) r = { ...base, kind: 'tunnel', up: false };
    else if (id.startsWith('Dialer')) r = { ...base, kind: 'dialer', up: false };
    else if (id.startsWith('Virtual-Template')) r = { ...base, kind: 'vt', up: false };
    else if (id.startsWith('NULL')) r = { ...base, kind: 'null' };
    else r = { ...base, kind: 'other', up: false };
    if (!r.l2) addrs(d, r, n);
    d.ifs.set(id, r);
  }
  if (d.dead || !run) for (const r of d.ifs.values()) r.up = false;
}

// ------------------------------------------------------------------ Eth-Trunk
function trunks(d, net) {
  for (const t of d.ifs.values()) if (t.kind === 'trunk') {
    t.mem = [...d.ifs.values()].filter(r => r.kind === 'phy' && r.tr === t.id);
    const sysPri = x => get(x.cfg, 'lacp priority')?.v ?? 32768;
    let sel = t.admin && !d.rt.err[t.name] && !d.mon?.has(t.name) ? t.mem.filter(m => m.up) : [];
    if (t.lacp) {
      sel = sel.filter(m => { const q = peer(m.port), e = get(q.dev.cfg?.s['if ' + q.name], 'eth-trunk'); return e && get(q.dev.cfg.s['if Eth-Trunk' + e.id], 'mode')?.v === 'lacp' && !has(q.dev.cfg.s['if Eth-Trunk' + e.id], 'shutdown'); });
      const tid = m => { const q = peer(m.port); return pairId(net, q, get(q.dev.cfg.s['if ' + q.name], 'eth-trunk').id); };
      if (sel.length) { const main = tid(sel[0]); sel = sel.filter(m => tid(m) === main); if (/#e/.test(main)) { const pr = m => { const q = peer(m.port).dev, id = main.split('#e')[1]; return [get(q.cfg.s['gen e-trunk ' + id], 'priority')?.x ?? 100, q.mac]; }, best = sel.reduce((a, b) => (pr(b)[0] < pr(a)[0] || pr(b)[0] === pr(a)[0] && pr(b)[1] < pr(a)[1] ? b : a)); sel = sel.filter(m => peer(m.port).dev === peer(best.port).dev); } }
      // the side with the lower system priority (then the lower MAC) decides which links are active
      const mx = Math.min(get(t.node, 'max active-linknumber')?.v ?? 8, sel.length ? (peerTrunkMax(sel[0])) : 8);
      if (sel.length > mx) {
        const q = peer(sel[0].port).dev, mine = sysPri(d) < sysPri(q) || (sysPri(d) === sysPri(q) && d.mac < q.mac);
        const pri = m => { const p = mine ? m.port : peer(m.port); return [get(p.dev.cfg.s['if ' + p.name], 'lacp priority')?.v ?? 32768, p.i]; };
        sel = [...sel].sort((a, b) => pri(a)[0] - pri(b)[0] || pri(a)[1] - pri(b)[1]).slice(0, mx).sort((a, b) => a.idx - b.idx);
      }
    }
    if (sel.length < (get(t.node, 'least active-linknumber')?.v ?? 1)) sel = [];
    t.sel = sel; t.up = sel.length > 0; t.speed = sel.reduce((s, m) => s + m.speed, 0);
    for (const m of t.mem) m.inTrunk = t;
    for (const s of d.ifs.values()) if (s.kind === 'sub' && s.parent === t) { s.up = t.up && s.admin; s.mac = t.mac; }
  }
  d.bports = d.bports.filter(r => !r.inTrunk);
}
function peerTrunkMax(m) { const q = peer(m.port), e = get(q.dev.cfg.s['if ' + q.name], 'eth-trunk'); return get(q.dev.cfg.s['if Eth-Trunk' + e.id], 'max active-linknumber')?.v ?? 8; }

// the layer-2 / layer-3 interface a frame arriving at a socket belongs to
export function rifOf(port) {
  const r = port.dev.ifs?.get(port.name); if (!r) return null;
  if (r.inTrunk) return r.inTrunk.sel.includes(r) ? r.inTrunk : null;
  return r;
}
export const outPort = r => (r.kind === 'trunk' ? r.sel[0]?.port : r.kind === 'sub' || r.kind === 'l2sub' ? outPort(r.parent) : r.port);

// ------------------------------------------------------------------ VLAN
function superVlans(d) {
  d.superOf = new Map();
  for (const n of kids(d.cfg, 'vlan')) if (has(n, 'aggregate-vlan')) for (const v of get(n, 'access-vlan')?.l || []) d.superOf.set(v, +n.id);
  d.mux = null;
  for (const n of kids(d.cfg, 'vlan')) if (has(n, 'mux-vlan')) d.mux = { p: +n.id, sep: new Set(get(n, 'subordinate separate')?.l || []), grp: new Set(get(n, 'subordinate group')?.l || []) };
}
// LNP: "auto" and "desirable" ports look at the other side, two "auto" ports stay access
const lnp = (r, v) => { const p = r.kind === 'trunk' ? r.sel?.[0]?.port ?? r.mem?.[0]?.port : r.port, q = p && peer(p), n = q?.dev.cfg?.s['if ' + (get(q.dev.cfg.s['if ' + q.name], 'eth-trunk') ? 'Eth-Trunk' + get(q.dev.cfg.s['if ' + q.name], 'eth-trunk').id : q.name)], o = get(n, 'port link-type')?.v; return o === 'trunk' || o === 'desirable' || o === 'auto' && v === 'desirable' ? 'trunk' : 'access'; };
export const linkType = r => { const v = get(r.node, 'port link-type')?.v; return v === 'auto' || v === 'desirable' ? (has(r.dev.cfg, 'lnp disable') ? 'access' : lnp(r, v)) : v || (r.dev.m.os === 'ce' ? 'access' : 'hybrid'); };
export function pvidOf(r) {
  const t = linkType(r);
  if (t === 'access' || t === 'dot1q-tunnel') return get(r.node, 'port default vlan')?.v ?? 1;
  return get(r.node, t === 'trunk' ? 'port trunk pvid' : 'port hybrid pvid')?.v ?? 1;
}
export const trunkAllow = r => { const s = new Set(get(r.node, 'port trunk allow-pass')?.l || []); if (!has(r.node, 'undo port trunk allow-pass vlan 1')) s.add(1); return s; };
export const hybridSets = r => { const u = new Set(get(r.node, 'port hybrid untagged')?.l || []), t = new Set(get(r.node, 'port hybrid tagged')?.l || []); if (!has(r.node, 'undo port hybrid vlan 1') && !t.has(1)) u.add(1); return { u, t }; };
const vcfg = r => (r.vc ??= (() => {
  const t = linkType(r), o = { t, pv: pvidOf(r), map: list(r.node, 'port vlan-mapping '), stack: list(r.node, 'port vlan-stacking ') };
  if (t === 'trunk') o.allow = trunkAllow(r); if (t === 'hybrid') Object.assign(o, hybridSets(r));
  return o;
})());
export function carries(r, v) {
  const c = vcfg(r);
  return c.t === 'trunk' ? c.allow.has(v) : c.t === 'hybrid' ? c.u.has(v) || c.t2?.has(v) || hybridSets(r).t.has(v) : c.pv === v;
}
// tags on the wire -> [VLAN, inner tags], or a reason
export function ingress(r, tags, mac, src) {
  const c = vcfg(r); if (has(r.node, tags.length ? 'port discard tagged-packet' : 'port discard untagged-packet')) return { why: 'discard' };
  if (mac && !tags.length) { const g = nacGate(r, mac); if (g) return g.why ? g : { v: g.v, inner: [] }; const x = voiceVlan(r, { mac }); if (x) return { v: x, inner: [] }; const y = src && vlanBySource(r, src); if (y) return { v: y, inner: [] }; } else if (mac && nacGate(r, mac)?.why) return { why: 'nac' }; if (!tags.length && mac && has(r.node, 'mac-vlan enable') && linkType(r) === 'hybrid') for (const n of kids(r.dev.cfg, 'vlan')) if (has(n, 'mac-vlan mac-address ' + mac)) { const h = hybridSets(r), v = +n.id; return h.u.has(v) || h.t.has(v) ? { v, inner: [] } : { why: 'allow', v }; }
  if (c.t === 'dot1q-tunnel') return { v: c.pv, inner: tags };
  let v = tags.length ? tags[0] : c.pv, inner = tags.slice(1);
  if (tags.length) for (const s of c.stack) if (s.l.includes(tags[0])) return { v: s.to, inner: tags };
  if (tags.length) for (const m of c.map) if (m.from.includes(tags[0])) v = m.to;
  if (c.t === 'access') return !tags.length || v === c.pv ? { v: c.pv, inner } : { why: 'tag' };
  if (c.t === 'trunk') return c.allow.has(v) ? { v, inner } : { why: 'allow', v };
  const h = hybridSets(r);
  return h.u.has(v) || h.t.has(v) ? { v, inner } : { why: 'allow', v };
}
export function egress(r, v, inner) {
  const c = vcfg(r);
  if (c.t === 'dot1q-tunnel') return c.pv === v ? inner : null;
  const e = r.dev.cfg && get(r.node, 'voice-vlan enable'); if (e && e.v === v && get(r.node, 'voice-vlan mode')?.v !== 'manual' && c.t !== 'trunk') return inner; const g = r.dev.nacOn?.get(r.name)?.c; if (g && (g.guest === v || g.bad === v)) return inner;
  if (c.stack.length && inner.length && c.stack.some(s => s.to === v)) return inner;
  let w = v; for (const m of c.map) if (m.to === v) w = m.from[0];
  if (c.t === 'access') return c.pv === v ? inner : null;
  if (c.t === 'trunk') return c.allow.has(v) ? (v === c.pv && w === v ? inner : [w, ...inner]) : null;
  const h = hybridSets(r);
  return h.u.has(v) ? inner : h.t.has(v) ? [w, ...inner] : null;
}
const isolated = (a, b) => { if (!a) return false; const x = list(a.node, 'port-isolate enable'), y = list(b.node, 'port-isolate enable'); return x.some(i => y.some(j => i.g === j.g)); };
function muxOk(d, inR, v, r) {
  if (!d.mux || !has(r.node, 'port mux-vlan enable')) return null;
  const y = pvidOf(r), m = d.mux, x = v;
  const mem = z => z === m.p || m.sep.has(z) || m.grp.has(z); if (!mem(x) || !mem(y)) return null;
  if (x === m.p || y === m.p) return true;
  return m.grp.has(x) && x === y;
}

// ------------------------------------------------------------------ spanning tree (STP / RSTP / MSTP), converged state
export const cmpBid = (a, b) => a.p - b.p || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0);
export const bidOf = (d, inst) => {
  const r = get(d.cfg, inst ? `stp instance ${inst} root` : 'stp root'), p = get(d.cfg, inst ? `stp instance ${inst} priority` : 'stp priority');
  return { p: p ? p.v : r ? (r.v === 'primary' ? 0 : 4096) : 32768, m: d.mac };
};
export const stpOn = d => (d.kind === 'switch' || d.kind === 'ac') && !!d.cfg && !has(d.cfg, 'stp disable');
export const stpMode = d => get(d.cfg, 'stp mode')?.v || 'mstp';
export function regionOf(d) {
  const n = d.cfg.s['region 1'];
  if (stpMode(d) !== 'mstp') return { key: 'x' + d.id, name: d.mac.replace(/-/g, ''), rev: 0, map: {} };
  const a = n?.act; if (!a) return { key: 'd' + d.id, name: d.mac.replace(/-/g, ''), rev: 0, map: {} };
  return { key: `${a.name}|${a.rev}|${JSON.stringify(a.map)}`, name: a.name || d.mac.replace(/-/g, ''), rev: a.rev, map: a.map };
}
export function instOf(d, v) { for (const [i, l] of Object.entries(d.region?.map || {})) if (l.includes(v)) return +i; return 0; }
export function portCost(r, inst) {
  const n = r.node, c = get(n, inst ? `stp instance ${inst} cost` : 'stp cost'); if (c) return c.v;
  const std = get(r.dev.cfg, 'stp pathcost-standard')?.v || 'dot1t', sp = r.speed || 1000;
  if (std === 'legacy') return sp >= 10000 ? 2 : sp >= 2000 ? 18 : sp >= 1000 ? 20 : 199;
  if (std === 'dot1d-1998') return sp >= 10000 ? 2 : sp >= 2000 ? 3 : sp >= 1000 ? 4 : 19;
  return Math.max(1, Math.round(20000000 / sp));
}
const portPri = (r, inst) => get(r.node, inst ? `stp instance ${inst} port priority` : 'stp port priority')?.v ?? 128;
const cmpPid = (a, b, inst) => portPri(a, inst) - portPri(b, inst) || a.idx - b.idx;
const stpPort = r => r.up && !has(r.node, 'stp disable') && !has(r.node, 'stp bpdu-filter enable');
export const edged = r => get(r.node, 'stp edged-port')?.v === 'enable' || get(r.node, 'stp edged-port')?.v !== 'disable' && has(r.dev.cfg, 'stp edged-port default');
// the timers of the tree are those of the root bridge
export const stpTimes = d => { const g = (k, v) => get(d.cfg, 'stp timer ' + k)?.v !== undefined ? get(d.cfg, 'stp timer ' + k).v / 100 : v; return { h: g('hello', 2), m: g('max-age', 20), f: g('forward-delay', 15), hop: get(d.cfg, 'stp max-hops')?.v ?? 20 }; };
// two switches of one M-LAG or E-Trunk look like one partner
const pairId = (net, q, id) => { const n = q.dev.cfg.s['if Eth-Trunk' + id], m = get(n, 'dfs-group'), e = get(n, 'e-trunk'); if (!m && !e) return q.dev.id + '#' + id; const key = m ? 'dfs-group ' + m.g : 'e-trunk ' + e.v, tag = m ? 'm' + m.m : 'e' + e.v, my = q.dev.cfg.s['gen ' + key]; if (!my) return q.dev.id + '#' + id; const o = net.devices.find(x => x !== q.dev && x.cfg && net.running(x) && x.cfg.s['gen ' + key] && kids(x.cfg, 'if').some(z => m ? get(z, 'dfs-group')?.m === m.m && get(z, 'dfs-group').g === m.g : get(z, 'e-trunk')?.v === e.v) && facing(q.dev.cfg.s['gen ' + key], x.cfg.s['gen ' + key], m)); return o ? [q.dev.id, o.id].sort().join() + '#' + tag : q.dev.id + '#' + id; };
const facing = (a, b, m) => { const s = k => n => get(n, k); if (m) return get(a, 'source ip')?.x !== undefined && get(b, 'source ip')?.x !== undefined; const p = s('peer-address'); return !!p(a) && !!p(b) && p(a).x === p(b).y && p(a).y === p(b).x; };

// the other bridge ports on the same wire (a hub joins many)
function segment(r) {
  const out = [], seen = new Set();
  const hop = p => {
    const q = peer(p); if (!q || !p.up || seen.has(q)) return; seen.add(q);
    if (q.dev.kind === 'hub') { for (const x of q.dev.ports) if (x !== q && x.up) hop(x); return; }
    const o = rifOf(q); if (o && o !== r && o.l2 && stpOn(o.dev) && stpPort(o) && !out.includes(o)) out.push(o);
  };
  for (const p of r.kind === 'trunk' ? r.sel.map(m => m.port) : [r.port]) hop(p);
  return out;
}

export function spanningTree(net) {
  const br = net.devices.filter(d => net.running(d) && stpOn(d));
  for (const d of net.devices) { d.stp = {}; if (d.cfg) d.region = regionOf(d); }
  const seg = new Map();
  for (const d of br) for (const r of d.bports) if (stpPort(r)) seg.set(r, segment(r));
  // a BPDU on an edge port of a switch with BPDU protection shuts the port down
  let err = false;
  for (const [r, s] of seg) if (s.length && has(r.dev.cfg, 'stp bpdu-protection') && edged(r) && r.port) { r.dev.rt.err[r.name] = 'bpdu-protection'; err = true; }
  if (err) return true;
  const insts = new Set([0]); for (const d of br) for (const i of Object.keys(d.region.map)) insts.add(+i);
  for (const inst of insts) {
    const set = br.filter(d => inst === 0 || d.region.map[inst]);
    const same = (a, b) => inst === 0 || a.region.key === b.region.key;
    const left = new Set(set);
    const guard = r => has(r.node, 'stp root-protection');
    while (left.size) {
      const comp = [], q = [left.values().next().value]; left.delete(q[0]);
      while (q.length) { const d = q.shift(); comp.push(d); for (const r of d.bports) for (const o of seg.get(r) || []) if (left.has(o.dev) && same(d, o.dev)) { left.delete(o.dev); q.push(o.dev); } }
      const bid = new Map(comp.map(d => [d, bidOf(d, inst)]));
      const root = comp.reduce((a, b) => (cmpBid(bid.get(a), bid.get(b)) <= 0 ? a : b));
      const cost = new Map([[root, 0]]), rp = new Map(); let ch = true;
      while (ch) {
        ch = false;
        for (const d of comp) for (const r of d.bports) for (const o of seg.get(r) || []) {
          if (d === root || o.dev === d || !same(d, o.dev) || !cost.has(o.dev) || guard(r)) continue;
          const c = cost.get(o.dev) + portCost(r, inst);
          if (!cost.has(d) || c < cost.get(d)) { cost.set(d, c); ch = true; }
        }
      }
      for (const d of comp) if (d !== root) {
        let best = null;
        for (const r of d.bports) for (const o of seg.get(r) || []) {
          if (o.dev === d || !same(d, o.dev) || !cost.has(o.dev) || guard(r)) continue;
          const c = { c: cost.get(o.dev) + portCost(r, inst), o, r };
          const k = !best ? -1 : c.c - best.c || cmpBid(bid.get(o.dev), bid.get(best.o.dev)) || cmpPid(o, best.o, inst) || cmpPid(r, best.r, inst);
          if (k < 0) best = c;
        }
        if (best) rp.set(d, best);
      }
      for (const d of comp) {
        const ports = new Map(), me = cost.get(d) ?? 0;
        for (const r of d.bports) {
          if (!stpPort(r)) continue;
          let role = 'DESI', st = 'FORWARDING', des = { d, r };
          if (rp.get(d)?.r === r) { role = 'ROOT'; des = { d: rp.get(d).o.dev, r: rp.get(d).o }; }
          else for (const o of seg.get(r) || []) {
            if (!same(d, o.dev)) { const c0 = d.stp[0]?.ports.get(r.name); if (c0) { role = c0.role === 'ROOT' ? 'MAST' : c0.role; st = c0.st; } continue; }
            const oc = cost.get(o.dev) ?? 0;
            const k = o.dev === d ? cmpPid(r, o, inst) : me - oc || cmpBid(bid.get(d), bid.get(o.dev)) || cmpPid(r, o, inst);
            if (k > 0) { role = o.dev === d ? 'BACK' : 'ALTE'; st = 'DISCARDING'; des = { d: o.dev, r: o }; if (guard(r)) { role = 'DESI'; st = 'DISCARDING'; } }
          }
          ports.set(r.name, { role, st, cost: portCost(r, inst), pri: portPri(r, inst), des });
        }
        d.stp[inst] = { root, rbid: bid.get(root), bid: bid.get(d), cost: me, rp: rp.get(d)?.r || null, ports };
      }
    }
  }
  return false;
}
export function forwarding(d, r, v) {
  const b = d.blk?.get(r.name); if (b && b.some(x => (x.vl ? x.vl.has(v) : !x.inst || x.inst.has(instOf(d, v))))) return false;
  if (!stpOn(d) || has(r.node, 'stp disable') || has(r.node, 'stp bpdu-filter enable')) return true;
  const s = d.stp[instOf(d, v)] || d.stp[0], p = s?.ports.get(r.name);
  return !p || p.st === 'FORWARDING';
}
export const vlanifUp = (d, v) => {
  const vs = [v, ...[...d.superOf].filter(([, s]) => s === v).map(([x]) => x)];
  if (d.bports.some(r => r.up && vs.some(x => d.vl.has(x) && carries(r, x) && forwarding(d, r, x)))) return true;
  return d.kind === 'ac' && (d.tunnelStas || []).some(s => s.vlan === v);
};

// ------------------------------------------------------------------ flooding: who hears a broadcast sent out of an interface
// result: recv = [{ rif, port, step }], step = linked list of the switches passed { prev, dev, inP, outP, v }; miss = why others did not
export function flood(net, src) {
  let c = net.fcache.get(src); if (c) return c;
  const recv = [], miss = [], seen = new Set();
  const no = (dev, why, port, v) => { if (miss.length < 60) miss.push({ dev, why, port: port?.name, v }); };
  function enter(port, tags, step) {
    if (!port || !port.up) return;
    const d = port.dev;
    if (d.kind === 'hub') {
      const key = 'h' + d.id + '|' + tags; if (seen.has(key)) return; seen.add(key);
      for (const p of d.ports) if (p !== port && p.up) enter(peer(p), tags, { prev: step, dev: d, inP: port, outP: p, v: 0 });
      return;
    }
    if (d.kind === 'ap') { apIn(d, port, tags, step); return; }
    const r = rifOf(port);
    if (!r) { no(d, 'member', port); return; }
    if (d.bd) for (const s of d.ifs.values()) if (s.kind === 'l2sub' && s.parent === r && s.up && s.enc && s.bd !== undefined && (s.enc.t === 'default' || (s.enc.t === 'untag' ? !tags.length : tags[0] === s.enc.v))) { bridgeBd(d, s.bd, s.enc.t === 'dot1q' ? tags.slice(1) : tags, s, port, step); return; }
    const ac = d.acs && acIn(d, r, tags); if (ac) { const w = carry(ac, tags, step, port, acOut, seen); if (w) no(d, 'pw', port); return; }
    if (r.l2) { const g = ingress(r, tags, src.mac, src); if (g.why) no(d, g.why, port, g.v ?? tags[0]); else bridge(d, g.v, g.inner, r, port, step); return; }
    if (!tags.length) { recv.push({ rif: r, port, step }); return; }
    for (const s of d.ifs.values()) {
      if (s.kind !== 'sub' || s.parent !== r || !s.up) continue;
      const hit = s.qinq ? tags.length === 2 && tags[0] === s.qinq.pe && s.qinq.ce.includes(tags[1]) : tags.length === 1 && s.vid === tags[0];
      if (!hit) continue;
      if (!s.bc) { no(d, 'arpbc', { name: s.name }); return; }
      recv.push({ rif: s, port, step }); return;
    }
    no(d, 'nosub', port, tags[0]);
  }
  // a frame that comes out of a circuit of a layer-2 VPN
  function acOut(a, inner, step) { if (a.r.kind === 'vlanif') { bridge(a.d, a.r.vlan, inner, null, null, step); return; } const p = outPort(a.r); if (p) enter(peer(p), a.vid ? [a.vid, ...inner] : inner, { prev: step, dev: a.d, inP: null, outP: p, v: 0 }); }
  // a bridge domain: its layer-2 subinterfaces, its Vbdif, and the other ends of the VXLAN tunnels
  function bridgeBd(d, id, inner, inSub, inPort, step, tun, fromV) {
    const B = d.bd?.get(id); if (!B) { no(d, 'novlan', inPort, id); return; } const key = 'bd' + d.id + '|' + id + '|' + inner; if (seen.has(key)) return; seen.add(key);
    const v = d.ifs.get('Vbdif' + id); if (v && v.up && v !== src && !inner.length) recv.push({ rif: v, port: inPort, step, v: id });
    const bv = get(B.n, 'l2 binding vlan')?.x; if (bv && !fromV) bridge(d, bv, inner, null, null, { prev: step, dev: d, inP: inPort, outP: null, v: id, bd: true }, true);
    for (const s of B.subs) { if (s === inSub || !s.up || !s.enc) continue; const p = outPort(s); enter(peer(p), s.enc.t === 'dot1q' ? [s.enc.v, ...inner] : inner, { prev: step, dev: d, inP: inPort, outP: p, v: id, bd: true }); }
    if (!tun) for (const q of B.vteps) bridgeBd(q.d, q.bd, inner, null, null, { prev: step, dev: d, inP: inPort, outP: null, v: id, bd: true, tun: q }, true);
  }
  function apIn(d, port, tags, step) {
    const v = tags[0] || 0, key = 'a' + d.id + '|' + tags; if (seen.has(key)) return; seen.add(key);
    if (!tags.length) { const n = d.ifs.get(d.ports[0].name); if (n && n !== src) recv.push({ rif: n, port, step }); }
    for (const s of d.stas) if (s.mode !== 'tunnel' && s.nic !== src && (s.vlan === v || (s.vlan === 1 && !v))) recv.push({ rif: s.nic, port: s.nic.port, step: { prev: step, dev: d, inP: port, outP: null, v, air: true } });
    for (const p of d.ports) if (p !== port && p.up) enter(peer(p), tags, { prev: step, dev: d, inP: port, outP: p, v });
  }
  function bridge(d, v, inner, inR, inPort, step, fromBd) {
    if (!d.vl.has(v)) { no(d, 'novlan', inPort, v); return; }
    if (inR && !forwarding(d, inR, v)) { no(d, d.blk?.has(inR.name) ? 'ring' : 'stp', inPort, v); return; }
    const key = d.id + '|' + v + '|' + inner; if (seen.has(key)) return; seen.add(key);
    const vif = d.ifs.get('Vlanif' + (d.superOf.get(v) ?? v));
    if (vif && vif !== src && !inner.length && !d.acs?.some(a => a.r === vif)) recv.push({ rif: vif, port: inPort, step, v }); if (d.bd && !fromBd) for (const B of d.bd.values()) if (get(B.n, 'l2 binding vlan')?.x === v) bridgeBd(d, B.id, inner, null, inPort, step, false, true); const va = vif && d.acs?.find(a => a.r === vif); if (va && inR) { if (va.vsi) vsiIn(d, va.vsi, va, inner, step, inPort, acOut, seen, false); else carry(va, inner, step, inPort, acOut, seen); }
    if (d.kind === 'ac') for (const s of d.tunnelStas || []) if (s.vlan === v && s.nic !== src && !(src.sta && s.v?.tr?.iso && s.v.prof === src.sta.v?.prof)) recv.push({ rif: s.nic, port: s.nic.port, step: { prev: step, dev: d, inP: inPort, outP: null, v, air: true, capwap: s.ap } });
    for (const r of d.bports) {
      if (r === inR || !r.up || isolated(inR, r)) continue;
      const m = muxOk(d, inR, v, r); if (m === false) continue;
      const tags = m ? inner : egress(r, v, inner); if (!tags) continue;
      if (!forwarding(d, r, v)) { no(d, 'stp', r, v); continue; }
      const p = outPort(r); enter(peer(p), tags, { prev: step, dev: d, inP: inPort, outP: p, v });
    }
  }
  const d = src.dev;
  if (src.kind === 'vlanif') {
    const subs = [...d.superOf].filter(([, s]) => s === src.vlan).map(([x]) => x);
    for (const v of subs.length ? subs : [src.vlan]) bridge(d, v, [], null, null, null);
  } else if (src.kind === 'vbdif') bridgeBd(d, src.bd, [], null, null, null);
  else if (src.sta) {
    const s = src.sta;
    if (s.mode === 'tunnel') bridge(s.ac, s.vlan, [], null, null, { prev: null, dev: s.ap, inP: src.port, outP: null, v: s.vlan, air: true });
    else {
      const tags = s.vlan > 1 ? [s.vlan] : [], st = p => ({ prev: null, dev: s.ap, inP: src.port, outP: p, v: s.vlan, air: true });
      for (const o of s.ap.stas) if (o.nic !== src && o.vlan === s.vlan && o.mode !== 'tunnel' && !(o.v?.tr?.iso && o.v.prof === s.v?.prof)) recv.push({ rif: o.nic, port: o.nic.port, step: st(null) });
      seen.add('a' + s.ap.id + '|' + tags);
      if (!tags.length) { const n = s.ap.ifs.get(s.ap.ports[0].name); if (n) recv.push({ rif: n, port: n.port, step: st(null) }); }
      for (const p of s.ap.ports) if (p.up) enter(peer(p), tags, st(p));
    }
  } else if (src.up) {
    const tags = src.kind === 'sub' ? (src.qinq ? [src.qinq.pe, src.qinq.ce[0]] : src.vid ? [src.vid] : []) : [];
    if (src.kind === 'sub' && !src.vid && !src.qinq) no(d, 'novid', { name: src.name });
    else if (src.kind === 'sub' && !src.bc) no(d, 'arpbc', { name: src.name });
    else { const p = outPort(src); if (p) { if (!p.link) no(d, 'nocable', p); enter(peer(p), tags, null); } }
  }
  c = { recv, miss }; net.fcache.set(src, c);
  return c;
}

// a loop of forwarding switch ports in one VLAN floods for ever (STP off): the topology view warns about it
export function loops(net) {
  const bad = new Set(), sw = net.devices.filter(d => net.running(d) && d.kind === 'switch');
  const vl = new Set(); for (const d of sw) for (const v of d.vl) vl.add(v);
  if (!sw.some(d => !stpOn(d) || d.bports.some(r => has(r.node, 'stp disable') || has(r.node, 'stp bpdu-filter enable')))) return [];
  for (const v of vl) {
    const up = new Map(sw.map(d => [d, d])), find = x => { while (up.get(x) !== x) x = up.get(x); return x; }, used = new Set();
    for (const l of net.links) {
      if (!l.a.up || !up.has(l.a.dev) || !up.has(l.b.dev)) continue;
      const pass = p => { const r = rifOf(p); return r && r.l2 && p.dev.vl.has(v) && carries(r, v) && forwarding(p.dev, r, v) ? r : null; };
      const a = pass(l.a), b = pass(l.b); if (!a || !b) continue;
      const k = [l.a.dev.id + a.name, l.b.dev.id + b.name].sort().join('~'); if (used.has(k)) continue; used.add(k);
      const x = find(l.a.dev), y = find(l.b.dev); if (x === y) bad.add(l); else up.set(x, y);
    }
  }
  return [...bad];
}
export const parseIpOr0 = s => parse4(s) || 0;
