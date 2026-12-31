// Routing tables: direct, static, OSPF / OSPFv3, IS-IS, RIP / RIPng, BGP, route policies. Everything is the converged state.
import { get, has, kids, list } from './config.js';
import { net4, net6, same4, mask4, bcast4, famOf, V4, V6, isLinkLocal, classful, str4 } from './ip.js';
import { flood } from './l2.js';
import { lookup, acl, tunnelPeers, mgre, P2P, send } from './l3.js';
import { ldpSessions } from './mpls.js';

const PREF = { direct: 0, ospf: 10, isis: 15, static: 60, rip: 100, ospfase: 150, ospfnssa: 150, bgp: 255 };
export const rkey = r => r.d + '/' + r.l;

// ------------------------------------------------------------------ filters and route policies
export function prefixList(d, name, dst, len) {
  if (typeof dst === 'bigint') { const m = list(d.cfg, `ip ipv6-prefix ${name} `).sort((a, b) => a.i - b.i); if (!m.length) return 'permit'; for (const x of m) if ((x.l === 0 || V6.same(dst, x.d, x.l)) && len >= (x.ge ?? x.l) && len <= (x.le ?? (x.ge ? 128 : x.l))) return x.permit ? 'permit' : 'deny'; return 'deny'; }
  const l = list(d.cfg, `ip ip-prefix ${name} `); if (!l.length) return 'permit';
  for (const x of l.sort((a, b) => a.i - b.i)) {
    const lo = x.ge ?? x.l, hi = x.le ?? (x.ge ? 32 : x.l);
    if (typeof dst === 'number' && (x.l === 0 || same4(dst, x.d, x.l)) && len >= lo && len <= hi) return x.permit ? 'permit' : 'deny';
  }
  return 'deny';
}
const aclRoute = (d, id, dst) => acl(d, id, { src: dst, dst, proto: 'ip' }) === 'permit';
const pathStr = p => (p || []).join(' ');
const asRe = s => new RegExp(s.replace(/_/g, '(^|$|[ ,(){}])'));
const asPathOk = (d, id, path) => { for (const x of list(d.cfg, `ip as-path-filter ${id} `)) { try { if (asRe(x.re).test(pathStr(path))) return x.permit; } catch { /* a wrong expression matches nothing */ } } return false; };
const commOk = (d, id, comm) => { for (const x of list(d.cfg, `ip community-filter ${id} `)) if (x.c.every(c => (comm || []).includes(c))) return x.permit; return false; };
export function policy(d, name, r) {
  const nodes = kids(d.cfg, 'routepol').filter(n => n.name === name).sort((a, b) => a.node - b.node), r0 = r; if (!nodes.length) return r;
  let jump = null, base = r; for (const n of nodes) { if (jump !== null && n.node < jump) continue; jump = null; r = base;
    const by = {}; for (const m of list(n, 'if-match ')) (by[m.t] ??= []).push(m);
    const ok = Object.entries(by).every(([t, l]) => l.some(m => t === 'acl' ? aclRoute(d, m.v, r.d) : t === 'ip-prefix' ? typeof r.d === 'number' && prefixList(d, m.v, r.d, r.l) === 'permit' : t === 'ipv6-prefix' ? typeof r.d === 'bigint' && prefixList(d, m.v, r.d, r.l) === 'permit' : t === 'extcommunity-filter' ? (() => { for (const x of list(d.cfg, `ip extcommunity-filter ${m.v} `)) if (x.rt.every(c => (r.rts || []).includes(c))) return x.permit; return false; })() : t === 'cost' ? r.cost === m.v : t === 'tag' ? r.tag === m.v
      : t === 'as-path-filter' ? asPathOk(d, m.v, r.path) : t === 'community-filter' ? commOk(d, m.v, r.comm) : t === 'interface' ? r.nh?.[0]?.rif?.name === m.v : t === 'next-hop' ? r.nha !== undefined && (m.acl ? aclRoute(d, m.acl, r.nha) : prefixList(d, m.v, r.nha, 32) === 'permit')
        : t === 'route-type' ? (m.v === 'external-type1' ? r.etype === 1 : m.v === 'external-type2' ? r.etype === 2 : r.proto === 'ospf') : t === 'route-source' ? r.peer !== undefined && (m.acl ? aclRoute(d, m.acl, r.peer) : prefixList(d, m.v, r.peer, 32) === 'permit') : t === 'next-hop6' ? r.nha !== undefined && prefixList(d, m.v, r.nha, 128) === 'permit' : t === 'rd-filter' ? (() => { for (const x of list(d.cfg, `ip rd-filter ${m.v} `)) if (x.x === '*' || x.x === r.rd) return !!x.permit; return false; })() : false));
    if (!ok) continue;
    if (!n.permit) return null;
    const o = { ...r };
    for (const a of list(n, 'apply ')) { if (!a.t) continue;
      if (a.t === 'cost') o.cost = o.med = a.op === '+' ? (o.cost || 0) + a.v : a.op === '-' ? Math.max(0, (o.cost || 0) - a.v) : a.v;
      if (a.t === 'cost-as') { if (a.v === 'igp-cost') o.cost = o.med = r.igp ?? 0; if (a.v === 'none') o.cost = o.med = 0; } if (a.t === 'as-path-none') o.path = []; if (a.t === 'comm-del') o.comm = (o.comm || []).filter(c => !commOk(d, a.v, [c])); if (a.t === 'nh-peer') o.nha = a.v === 'blackhole' ? undefined : r.peer ?? r.nha; if (a.t === 'isis') o.lv = a.v;
      if (a.t === 'cost-type') o.ctype = a.v; if (a.t === 'tag') o.tag = a.v; if (a.t === 'local-preference') o.lp = a.v; if (a.t === 'preferred-value') o.pv = a.v; if (a.t === 'preference') o.pref = a.v;
      if (a.t === 'as-path') o.path = a.add ? [...a.v, ...(o.path || [])] : a.over ? [...a.v] : [...(o.path || [])]; if (a.t === 'origin') o.origin = a.v; if (a.t === 'next-hop' && typeof r.d === 'number') o.nha = a.v; if (a.t === 'next-hop6' && typeof r.d === 'bigint') o.nha = a.v; if (a.t === 'extcommunity') o.rts = a.add ? [...new Set([...(o.rts || []), ...a.v])] : a.v;
      if (a.t === 'community') o.comm = a.none ? [] : a.add ? [...new Set([...(o.comm || []), ...a.v])] : a.v;
    }
    const go = get(n, 'goto next-node') || get(n, 'continue'); if (go) { base = o; jump = go.v ?? n.node + 1; if (nodes.some(z => z.node >= jump)) continue; }
    return o;
  }
  return base === r0 ? null : base;
}
export const filterOut = (d, f, r) => (f.apf !== undefined ? asPathOk(d, f.apf, r.path) : f.acl !== undefined ? aclRoute(d, f.acl, r.d) : f.pfx ? prefixList(d, f.pfx, r.d, r.l) === 'permit' : f.rp ? !!policy(d, f.rp, r) : true);

// ------------------------------------------------------------------ the first routes: connected and static
export const actOf = (d, vpn) => (vpn ? d.vrf?.get(vpn)?.act : d.act) || [];
export function directRoutes(d) {
  const out = [];
  for (const r of d.ifs.values()) {
    if (!r.up || r.l2) continue; const n0 = out.length;
    for (const x of r.ip) out.push({ d: net4(x.a, x.l), l: x.l, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], own: x.a });
    if (r.peerIp !== undefined && !r.ip.some(x => x.l < 32 && same4(x.a, r.peerIp, x.l) && false)) out.push({ d: r.peerIp, l: 32, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], peer: true });
    for (const c of r.kind === 'vt' ? d.rt.vts[r.name] || [] : []) out.push({ d: c.ip, l: 32, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], peer: true });
    for (const x of r.ip6) if (!x.ll) out.push({ d: net6(x.a, x.l), l: x.l, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], own: x.a });
    if (r.vpn) for (let i = n0; i < out.length; i++) out[i].vpn = r.vpn;
  }
  return out;
}
export function staticRoutes(net, d) {
  const out = [];
  if (d.kind === 'host' || d.kind === 'cloud') {
    const gw = d.host.dhcp ? d.rt.dhcpc[d.ports[0]?.name]?.gw : d.host.gw; const r = d.ifs.values().next().value;
    if (gw && r && r.ip.some(x => same4(x.a, gw, x.l))) out.push({ d: 0, l: 0, proto: 'static', pref: 60, cost: 0, nh: [{ ip: gw, rif: r }] });
    const g6 = d.host.gw6 || d.rt.ra?.gw; if (g6 && r) out.push({ d: 0n, l: 0, proto: 'static', pref: 60, cost: 0, nh: [{ ip: g6, rif: r }] });
    return out;
  }
  if (d.kind === 'ap') { const r = d.ifs.values().next().value, gw = d.rt.dhcpc[r?.name]?.gw; if (gw) out.push({ d: 0, l: 0, proto: 'static', pref: 60, cost: 0, nh: [{ ip: gw, rif: r }] }); return out; }
  const dp = get(d.cfg, 'ip route-static default-preference')?.v ?? 60;
  for (const s of [...list(d.cfg, 'ip route-static r'), ...list(d.cfg, 'ipv6 route-static r')]) {
    const base = { d: s.d, l: s.l, proto: 'static', pref: s.pref ?? dp, cost: 0, tag: s.tag, want: s, vpn: s.vpn, rvpn: s.pub ? null : s.nvpn ?? s.vpn }; if (s.vpn && !d.cfg.s['vpn ' + s.vpn]) continue;
    if (s.bfd && !bfdUp(net, d, s.bfd)) continue;
    if (s.nqa && !nqaUp(net, d, s.nqa)) continue; if (s.ipl && !ipLinkUp(net, d, s.ipl)) continue;
    if (s.if) {
      const r = d.ifs.get(s.if); if (!r) continue;
      if (r.kind === 'null') { out.push({ ...base, nh: [{ ip: null, rif: r }] }); continue; }
      if (!r.up) continue;
      out.push({ ...base, nh: [{ ip: s.nh ?? null, rif: r }] });
    } else out.push({ ...base, nh: null, via: s.nh });
  }
  for (const r of d.ifs.values()) if (r.up && r.dhcp) { const g = d.rt.dhcpc[r.name]; if (g?.gw) out.push({ d: 0, l: 0, proto: 'unr', pref: 60, cost: 0, nh: [{ ip: g.gw, rif: r }], vpn: r.vpn || undefined }); }
  for (const r of d.ifs.values()) if (r.up && r.peerIp !== undefined && has(r.node, 'ppp ipcp default-route')) out.push({ d: 0, l: 0, proto: 'unr', pref: 60, cost: 0, nh: [{ ip: r.peerIp, rif: r }], vpn: r.vpn || undefined });
  return out;
}
export function bfdUp(net, d, name) {
  const n = d.cfg.s['bfds ' + name]; if (!n || !has(d.cfg, 'bfd') || n.peer === undefined) return false;
  const l = get(n, 'discriminator local')?.v, r = get(n, 'discriminator remote')?.v; if (!l || !r) return false;
  const o = net.owner(n.peer); if (!o?.cfg || !has(o.cfg, 'bfd') || !d.fib) return !d.fib;
  const m = kids(o.cfg, 'bfds').find(x => get(x, 'discriminator local')?.v === r && get(x, 'discriminator remote')?.v === l && d.own?.has(x.peer)); if (!m) return false;
  const src = n.src; const via = n.ifn ? d.ifs.get(n.ifn) : null;
  return send(net, d, { src, dst: n.peer, proto: 'udp', sp: 49152, dp: 3784, ttl: 255 }, { via }).ok;
}
export function ipLinkUp(net, d, name) { const n = d.cfg.s['iplink ' + name]; if (!n || !has(d.cfg, 'ip-link check enable')) return false; const l = list(n, 'destination '); if (!d.fib) return true; return l.length > 0 && l.filter(x => { const t = send(net, d, { dst: x.ip, proto: 'icmp', type: 8, sp: 1, dp: 0, ttl: 255, src: get(n, 'source-ip')?.x }, { via: x.if ? d.ifs.get(x.if) : undefined }); return t.ok && send(net, t.dev, { src: t.p.dst, dst: t.p.src, proto: 'icmp', type: 0, sp: 0, dp: t.p.sp, ttl: 255, est: true }, { vpn: t.in?.vpn }).ok; }).length >= (get(n, 'least active-linknumber')?.x ?? 1); }
export function nqaUp(net, d, id) {
  const n = d.cfg.s['nqa ' + id]; if (!n || !has(n, 'start now')) return false;
  const a = get(n, 'destination-address'); if (!a || !d.fib) return !d.fib;
  const t = send(net, d, { dst: a.ip, src: get(n, 'source-address')?.ip, proto: 'icmp', type: 8, sp: 1, dp: 0, ttl: 255 }); if (!t.ok) return false;
  const b = send(net, t.dev, { src: t.p.dst, dst: t.p.src, proto: 'icmp', type: 0, sp: 0, dp: t.p.sp, ttl: 255, est: true }); return b.ok && b.dev === d;
}

// choose the active routes: longest prefix is done by the lookup, here the best source of every prefix
export function select(d, cand) {
  const pub = cand.filter(r => !r.vpn), names = kids(d.cfg, 'vpn').map(n => n.id); d.vrf ??= new Map(); for (const k of d.vrf.keys()) if (!names.includes(k)) d.vrf.delete(k);
  const P = pick(d, pub, null); d.rib = P.rib; d.act = P.act; d.fib = P.fib;
  const lim = v => { const n = d.cfg.s['vpn ' + v], x = get(n?.s['vpnaf 4'], 'prefix limit') || get(n, 'prefix limit') || get(n?.s['vpnaf 4'], 'routing-table limit') || get(n, 'routing-table limit'), m = /^(\d+)/.exec(x?.x || ''); return m && !/simply-alert/.test(x.x) ? +m[1] : Infinity; };
  for (const v of names) { let k = lim(v); const l = cand.filter(r => r.vpn === v); d.vrf.set(v, pick(d, k === Infinity ? l : l.sort((a, b) => a.pref - b.pref).filter(() => k-- > 0), v)); } if (names.length) { const Q = pick(d, pub, null); d.act = Q.act; d.fib = Q.fib; }
}
function pick(d, cand, vpn) {
  const by = new Map();
  for (const r of cand) { const k = rkey(r) + (typeof r.d === 'bigint' ? 'n' : ''); (by.get(k) || by.set(k, []).get(k)).push(r); }
  const act = [], base = [...by.values()];
  // static routes and BGP routes whose next hop is not on a connected network are resolved through the other routes
  const res = l => { const o = []; for (const r of l) if (r.nh) o.push(r); return o; };
  let fib = [];
  const build = () => { fib = act.slice().sort((a, b) => b.l - a.l); };
  const best = l => { const p = Math.min(...l.map(r => r.pref)); const m = l.filter(r => r.pref === p), f = m[0]; if (m.length === 1) return f; return ['static', 'unr'].includes(f.proto) && !f.host ? { ...f, nh: m.flatMap(r => r.nh), all: m } : m.reduce((a, b) => (b.cost < a.cost ? b : a)); };
  let left = base, prev = -1;
  for (let i = 0; i < 6 && left.length !== prev; i++) {
    prev = left.length; act.length = 0;
    for (const l of base) { const ok = res(l); if (ok.length) act.push(best(ok)); }
    build();
    let ch = false;
    for (const l of base) for (const r of l) if (!r.nh && r.via !== undefined) {
      const F = famOf(r.via), tab = (r.rvpn || null) === vpn ? fib : r.rvpn ? [...Object.values(d.vrf.get(r.rvpn)?.fib || {})].flat() : [...Object.values(d.fib || {})].flat(); let hit = null;
      for (const f of tab) if (F.v === famOf(f.d).v && F.same(r.via, f.d, f.l) && !(tab === fib && f.d === r.d && f.l === r.l)) { hit = f; break; }
      if (hit && !(hit.proto === 'direct' && hit.own === r.via)) { r.nh = hit.nh.map(x => ({ ip: hit.proto === 'direct' ? r.via : x.ip ?? r.via, rif: x.rif })); r.relay = hit.proto !== 'direct'; ch = true; }
    }
    left = base.filter(l => l.some(r => !r.nh)); if (!ch && i) break; if (ch) prev = -1;
  }
  return { rib: cand, act, fib: { 4: fib.filter(r => typeof r.d === 'number'), 6: fib.filter(r => typeof r.d === 'bigint') } };
}

// routes offered to another protocol: import-route direct / static / ospf N / ...
export function importable(d, proto, pid, v = 4, vpn = null) {
  return actOf(d, vpn).filter(r => (typeof r.d === 'bigint') === (v === 6) && !(typeof r.d === 'number' && r.l === 32 && r.peer && proto !== 'direct') && (
    proto === 'direct' ? r.proto === 'direct' && !r.nh[0].rif.isMgmt && r.nh[0].rif.kind !== 'null'
      : proto === 'static' ? r.proto === 'static' && r.l + Number(r.d) > 0 : proto === 'unr' ? r.proto === 'unr'
        : proto === 'ospf' ? r.proto.startsWith('ospf') && r.pid === pid : proto === 'bgp' ? r.proto === 'bgp' && (r.ebgp || pid === 'ibgp') : r.proto === proto && r.pid === pid));
}
export function imports(d, n, v, selfProto, selfPid, vpn = null) {
  const out = [];
  for (const i of list(n, 'import-route ')) {
    if (i.p === selfProto && i.pid === selfPid) continue;
    for (const r of importable(d, i.p, i.p === 'bgp' && (i.ibgp || vpn) ? 'ibgp' : i.pid, v, vpn)) {
      let x = { d: r.d, l: r.l, cost: i.cost ?? null, tag: i.tag ?? null, type: i.type ?? null, src: r.proto, nh: r.nh, ocost: r.cost, path: r.path, proto: r.proto, osp: r.proto === 'bgp' && vpn ? r.osp : undefined, comm: r.comm };
      if (i.rp) { x = policy(d, i.rp, { ...x, cost: x.cost ?? r.cost }); if (!x) continue; if (x.ctype) x.type = x.ctype === 'type-1' ? 1 : 2; }
      const f = list(n, 'filter-policy export'); if (f.some(q => (!q.p || q.p === i.p) && !filterOut(d, q, x))) continue;
      out.push(x);
    }
  }
  return out;
}

// ------------------------------------------------------------------ shortest paths with equal-cost next hops
// nodes: Map id -> [{ to, c, nh }]; nh(from root) = [{ ip, rif }] of the first edge
function spf(graph, root) {
  const dist = new Map([[root, 0]]), nh = new Map([[root, []]]), done = new Set();
  for (;;) {
    let u = null, bd = Infinity; for (const [k, v] of dist) if (!done.has(k) && (v < bd || (v === bd && String(k).startsWith('N')))) { u = k; bd = v; }
    if (u === null) break; done.add(u);
    for (const e of graph.get(u) || []) {
      const c = bd + e.c, via = u === root ? [e.nh] : nh.get(u).map(x => (x.ip === undefined && e.at !== undefined ? { ip: e.at, rif: x.rif } : x));
      const o = dist.get(e.to);
      if (o === undefined || c < o) { dist.set(e.to, c); nh.set(e.to, via); }
      else if (c === o && !done.has(e.to)) for (const x of via) if (!nh.get(e.to).some(y => y.rif === x.rif && y.ip === x.ip)) nh.get(e.to).push(x);
    }
  }
  return { dist, nh };
}
export const uniqNh = l => l.filter((x, i) => l.findIndex(y => y.rif === x.rif && y.ip === x.ip) === i);

// ------------------------------------------------------------------ OSPF (v = 4) and OSPFv3 (v = 6)
export function routerId(d, own, vpn = null) {
  if (own) return own;
  const g = get(d.cfg, 'router id'); if (g && !vpn) return g.ip;
  let lo = 0, any = 0; for (const r of d.ifs.values()) if ((r.vpn || null) === vpn) for (const x of r.ip) { if (r.kind === 'loop') lo = Math.max(lo, x.a); else if (r.up) any = Math.max(any, x.a); }
  return lo || any;
}
export function ospfNetType(r, v) { const t = get(r.node, v === 6 ? 'ospfv3 network-type' : 'ospf network-type')?.v; return t || (r.kind === 'loop' ? 'loop' : P2P(r) ? 'p2p' : 'broadcast'); }
export function ospfCost(r, p, v, net) {
  if (r.dev.hrp?.st === 'standby' && has(r.dev.cfg, v === 6 ? 'hrp adjust ospfv3-cost enable' : 'hrp adjust ospf-cost enable')) return 65500; if (net && has(r.node, 'ospf ldp-sync') && noLdp(net, r)) return 65535;
  const c = get(r.node, v === 6 ? 'ospfv3 cost' : 'ospf cost'); if (c) return c.v; if (r.kind === 'loop') return 0;
  const bw = r.kind === 'tunnel' || r.kind === 'dialer' || r.kind === 'vt' ? 0.064 : r.speed || (r.parent?.speed) || (r.kind === 'vlanif' ? 100 : 1000);
  return Math.max(1, Math.min(65535, Math.floor((get(p.node, 'bandwidth-reference')?.v ?? 100) / bw)));
}
// the key of a protocol: a line of its own, or the key chain it names
export const chainOf = (d, name) => { const n = d.cfg.s['keychain ' + name], l = n ? kids(n, 'keyid').map(k => [k.id, Object.keys(get(k, 'algorithm') || {}).find(z => z !== 'algorithm') || '', get(k, 'key-string')?.k ?? '']).filter(k => k[2] !== '') : []; return l.length ? ['chain', ...l[0]] : ['chain?' + d.id]; };
const authOf = (d, a) => JSON.stringify(a ? (a.chain ? chainOf(d, a.chain) : a.k ?? null) : null), domOf = p => 'D' + (get(p.node, 'domain-id')?.x?.split(' ')[0] ?? '0.0.0.0');
// the customer route behind a sham link leaves with the labels of its BGP route
const shamHop = (p, r, x) => { const b = p.d.bgpv?.get(p.vpn)?.best?.get(rkey(r)); return b?.vpnimp && b.nha ? { ip: b.nha, rif: x.rif, lsp: b.nha, key: b.rd + '|' + rkey(r) } : { ip: x.ip, rif: x.rif }; };
// loop-free alternate: a neighbour whose own way does not come back through this router
function backup(p, r, id, tree, procs) { let best = null; for (const i of p.ifs) for (const n of i.nbr) { if (!n.ok || n.state !== 'Full' || r.nh.some(h => h.rif === i.r && (h.ip === n.j.me || h.ip === null))) continue; const a = i.area, t = tree(n.j.p, a), me = t.dist.get(id(p)), z = procs.find(q => q.rid === r.adv); if (!z || me === undefined) continue; const dn = t.dist.get(id(z)), own = tree(p, a).dist.get(id(z)); if (dn === undefined || own === undefined || dn >= me + own) continue; if (!best || i.cost + dn < best.c) best = { c: i.cost + dn, ip: n.j.me, rif: i.r }; } return best || undefined; }
// "ldp-sync": a link whose LDP session is not up gets the largest cost
const noLdp = (net, r) => !!r.dev.fib && has(r.node, 'mpls ldp') && !ldpSessions(net, r.dev).some(s => s.st === 'Operational' && s.via.some(v => v.r?.name === r.name));
const areaKind = a => (get(a, 'nssa') ? 'nssa' : get(a, 'stub') ? 'stub' : 'normal');

export function ospf(net, v = 4) {
  const F = v === 4 ? V4 : V6, kind = v === 4 ? 'ospf' : 'ospfv3', procs = [];
  for (const d of net.devices) {
    d[kind] = []; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    for (const n of kids(d.cfg, kind)) {
      const p = { d, node: n, pid: +n.id, vpn: n.vpn || null, rid: v === 4 ? routerId(d, n.rid, n.vpn || null) : get(n, 'router-id')?.ip || 0, ifs: [], areas: new Map(), routes: [], ext: [] };
      d[kind].push(p); if (!p.rid && v === 6) continue;
      for (const a of kids(n, 'area')) p.areas.set(+a.id, { id: +a.id, node: a, kind: areaKind(a) });
      for (const r of d.ifs.values()) {
        if (!r.up || r.l2 || (r.vpn || null) !== p.vpn || (v === 4 ? !r.ip.length : !r.ip6.length)) continue;
        const own = v === 4 ? get(r.node, 'ospf enable') : list(r.node, 'ospfv3 area').find(x => x.pid === p.pid);
        let area = own && (own.pid === undefined || own.pid === p.pid) ? own.area : null, best = -1; const ads = [];
        for (const x of v === 4 ? r.ip : r.ip6.filter(q => !q.ll)) {
          let hit = area;
          if (v === 4) for (const a of kids(n, 'area')) for (const w of list(a, 'network ')) if (((x.a & ~w.w) >>> 0) === ((w.n & ~w.w) >>> 0)) { const wl = 0xffffffff - w.w; if (wl > best || hit === null) { best = Math.max(best, wl); if (!x.sub && area === null) hit = +a.id; else if (hit === null) hit = +a.id; } }
          if (hit !== null && area === null && !x.sub) area = hit;
          if (hit !== null && hit === area) ads.push(x);
        }
        if (area === null) continue;
        if (!p.areas.has(area)) p.areas.set(area, { id: area, node: null, kind: 'normal' });
        const pre = v === 6 ? 'ospfv3 ' : 'ospf ', type = ospfNetType(r, v), an = p.areas.get(area).node;
        const hello = get(r.node, pre + 'timer hello')?.v ?? (type === 'p2mp' || type === 'nbma' ? 30 : 10);
        p.ifs.push({
          p, d, r, area, ads, type, cost: ospfCost(r, p, v, net), pri: get(r.node, pre + 'dr-priority')?.v ?? 1, hello, dead: get(r.node, pre + 'timer dead')?.v ?? hello * 4,
          auth: authOf(d, get(r.node, pre + 'authentication-mode') ?? get(an, 'authentication-mode') ?? get(n, 'authentication-mode')), mtu: get(r.node, v === 6 ? 'ipv6 mtu' : 'mtu')?.v ?? 1500, chk: v === 6 ? !has(r.node, 'ospfv3 mtu-ignore') : has(r.node, 'ospf mtu-enable'), hide: has(r.node, pre + 'suppress-reachability') || has(n, 'suppress-reachability') && r.kind !== 'loop',
          silent: list(n, 'silent-interface ').some(s => s.if === r.name || (s.all && !list(n, 'undo silent-interface ').some(u => u.if === r.name))), nbr: [], me: v === 4 ? r.ip[0].a : r.ip6.find(x => x.ll)?.a, len: r.ip[0]?.l,
        });
      }
      procs.push(p);
    }
  }
  // neighbours
  const at = new Map(); for (const p of procs) for (const i of p.ifs) (at.get(i.r) || at.set(i.r, []).get(i.r)).push(i);
  const miss = [];
  for (const p of procs) for (const i of p.ifs) {
    if (i.silent || i.type === 'loop' || i.r.kind === 'loop') continue;
    const heard = i.r.kind === 'tunnel' ? tunnelPeers(net, i.d, i.r).filter(t => t.r.up).map(t => ({ rif: t.r })) : i.r.kind === 'dialer' ? [net.byId(i.d.rt.ppp[i.r.name]?.dev)?.ifs.get(i.d.rt.ppp[i.r.name]?.if)].filter(Boolean).map(rif => ({ rif }))
      : i.r.kind === 'vt' ? (i.d.rt.vts[i.r.name] || []).map(c => ({ rif: net.byId(c.dev)?.ifs.get(c.if) })).filter(x => x.rif) : flood(net, i.r).recv;
    for (const h of heard) for (const j of at.get(h.rif) || []) {
      if (j.p === p || j.silent || j.d === i.d) continue;
      const bad = j.area !== i.area ? 'area' : i.p.areas.get(i.area).kind !== j.p.areas.get(j.area).kind ? 'areatype' : i.p.rid === j.p.rid ? 'rid' : i.hello !== j.hello || i.dead !== j.dead ? 'timer' : i.auth !== j.auth ? 'auth'
        : v === 4 && !P2P(i.r) && !(i.type === 'p2mp' && has(i.r.node, 'ospf p2mp-mask-ignore')) && (i.len !== j.len || !same4(i.me, j.me, i.len)) ? 'mask' : (i.type === 'nbma' || j.type === 'nbma') && !(get(i.p.node, 'peer ' + F.str(j.me)) && get(j.p.node, 'peer ' + F.str(i.me))) ? 'peer' : null;
      if (bad) { miss.push({ i, j, bad }); continue; }
      const mtu = (i.chk || j.chk) && i.mtu !== j.mtu; i.nbr.push({ j, mtu, ok: !mtu && (i.type === 'p2p' || i.type === 'p2mp') === (j.type === 'p2p' || j.type === 'p2mp') });
    }
  }
  net[kind + 'Miss'] = miss;
  // broadcast segments: designated router
  for (const p of procs) for (const i of p.ifs) {
    const mc = i.type === 'broadcast' || i.type === 'nbma';
    const all = [i, ...i.nbr.filter(n => n.ok).map(n => n.j)];
    const el = all.filter(x => x.pri > 0).sort((a, b) => b.pri - a.pri || b.p.rid - a.p.rid);
    i.seg = mc ? all : null; i.dr = mc ? el[0] || null : null; i.bdr = mc ? el[1] || null : null;
    i.role = i.type === 'loop' || !mc ? 'P-2-P' : i.dr === i ? 'DR' : i.bdr === i ? 'BDR' : i.dr ? 'DROther' : 'DROther';
    if (i.r.kind === 'loop') i.role = i.type === 'broadcast' ? 'DR' : 'P-2-P';
    for (const n of i.nbr) n.state = n.mtu ? 'ExStart' : !mc || !n.ok || (i.dr && (i.dr === i || i.bdr === i || n.j === i.dr || n.j === i.bdr)) ? 'Full' : '2-Way';
  }
  // the graph of every area
  const areas = new Set(); for (const p of procs) for (const a of p.areas.keys()) areas.add(a);
  const G = new Map(), stubs = new Map(), id = p => 'R' + p.rid + '|' + p.d.id + '|' + p.pid;
  const nets = v === 4 ? i => [{ d: net4(i.ads[0]?.a ?? 0, i.ads[0]?.l ?? 32), l: i.ads[0]?.l ?? 32 }] : i => i.ads.map(x => ({ d: net6(x.a, x.l), l: x.l }));
  for (const a of areas) {
    const g = new Map(), st = new Map(); G.set(a, g); stubs.set(a, st);
    for (const p of procs) if (p.areas.has(a)) { g.set(id(p), []); st.set(id(p), []); }
    for (const p of procs) for (const i of p.ifs) {
      if (i.area !== a) continue; const me = id(p), S = st.get(me);
      if (i.r.kind === 'loop' || i.type === 'loop') { for (const x of i.ads) S.push(i.type === 'broadcast' ? { d: F.net(x.a, x.l), l: x.l, c: i.cost } : { d: x.a, l: v === 4 ? 32 : 128, c: i.cost }); continue; }
      const stub = get(p.node, 'stub-router') ? 65535 : null, full = i.nbr.filter(n => n.ok && n.state === 'Full'), up = i.seg ? i.dr && i.seg.length > 1 : false;
      if (up) {
        const N = 'N' + i.dr.me + '|' + i.dr.p.rid + '|' + i.dr.d.id; if (!g.has(N)) { g.set(N, []); }
        if (!g.get(N).some(e => e.to === me)) g.get(N).push({ to: me, c: 0, at: i.me });
        g.get(me).push({ to: N, c: stub ?? i.cost, nh: { ip: undefined, rif: i.r } });
        if (i.dr === i && !i.hide) st.set(N, nets(i).map(x => ({ ...x, c: 0 })));
        for (const x of i.ads.slice(v === 4 ? 1 : 99)) S.push({ d: F.net(x.a, x.l), l: x.l, c: i.cost });
      } else {
        for (const n of full) g.get(me).push({ to: id(n.j.p), c: stub ?? i.cost, nh: { ip: P2P(i.r) && !mgre(i.r) ? null : n.j.me, rif: i.r } });
        if (!i.hide) for (const x of i.ads) S.push(i.type === 'p2mp' && v === 4 ? { d: x.a, l: 32, c: 0 } : { d: F.net(x.a, x.l), l: x.l, c: i.cost });
      }
    }
  }
  const T = new Map(), tree = (p, a) => { const k = id(p) + '@' + a; if (!T.has(k)) T.set(k, spf(G.get(a), id(p))); return T.get(k); };
  const byKey = new Map(procs.map(p => [id(p), p]));
  // virtual links join area 0 through a transit area
  for (const p of procs) for (const [a, A] of p.areas) for (const vl of list(A.node, 'vlink-peer ')) {
    const q = procs.find(x => x.rid === vl.ip && x !== p && x.areas.has(a) && list(x.areas.get(a).node, 'vlink-peer ').some(y => y.ip === p.rid)); if (!q) continue;
    const t = tree(p, a), c = t.dist.get(id(q)); if (c === undefined) continue;
    for (const z of [p, q]) if (!z.areas.has(0)) z.areas.set(0, { id: 0, node: null, kind: 'normal' });
    if (!G.has(0)) { G.set(0, new Map()); stubs.set(0, new Map()); }
    for (const z of [p, q]) if (!G.get(0).has(id(z))) { G.get(0).set(id(z), []); stubs.get(0).set(id(z), []); }
    for (const nh of t.nh.get(id(q))) G.get(0).get(id(p)).push({ to: id(q), c, nh });
    (p.vl ??= []).push({ q, area: a, c }); areas.add(0);
  }
  // sham links: two PE routers of one customer become OSPF neighbours across the backbone
  for (const p of procs) for (const [a, A] of p.areas) for (const s of list(A.node, 'sham-link ')) { const t = actOf(p.d, p.vpn).length ? lookup(p.d, s.y, undefined, p.vpn) : null, q = t && procs.find(x => x !== p && x.areas.has(a) && x.d.vown?.get(x.vpn)?.has(s.y) && list(x.areas.get(a).node, 'sham-link ').some(y => y.x === s.y && y.y === s.x)); if (!q || !p.d.vown?.get(p.vpn)?.has(s.x) || !lookup(q.d, s.x, undefined, q.vpn)) continue; G.get(a).get(id(p)).push({ to: id(q), c: s.cost ?? 1, nh: { ip: s.y, rif: t.pick.rif, sham: true } }); (p.sham ??= []).push({ q, area: a, c: s.cost ?? 1, x: s.x, y: s.y }); }
  T.clear();
  const live = p => [...p.areas.keys()].filter(a => G.get(a)?.has(id(p)) && (p.ifs.some(i => i.area === a) || (a === 0 && p.vl)));
  for (const p of procs) { p.abr = live(p).length > 1 && live(p).includes(0); }
  // intra-area routes; "A<rid>" entries carry the cost to an AS boundary router the same way
  for (const p of procs) {
    p.imp = imports(p.d, p.node, v, kind, p.pid, p.vpn).filter(x => !(v === 4 && p.ifs.some(i => i.ads.some(q => net4(q.a, q.l) === x.d && q.l === x.l))));
    const df = get(p.node, 'default-route-advertise');
    if (df && (df.always || actOf(p.d, p.vpn).some(r => r.l === 0 && typeof r.d === (v === 4 ? 'number' : 'bigint') && !(r.proto.startsWith('ospf') && r.pid === p.pid)))) p.imp.push({ d: v === 4 ? 0 : 0n, l: 0, cost: df.cost ?? 1, type: df.type ?? 2, tag: 1, def: true });
    p.asbr = p.imp.length > 0 || list(p.node, 'import-route ').length > 0 || !!df;
  }
  const best = (m, k, r) => { const o = m.get(k); if (!o || r.cost < o.cost) m.set(k, r); else if (r.cost === o.cost) o.nh = uniqNh([...o.nh, ...r.nh]); };
  for (const p of procs) {
    p.intra = new Map();
    for (const a of live(p)) {
      const t = tree(p, a), m = new Map();
      for (const [n, c] of t.dist) {
        for (const s of stubs.get(a).get(n) || []) best(m, rkey(s), { d: s.d, l: s.l, cost: c + s.c, nh: t.nh.get(n), area: a, adv: n.startsWith('R') ? byKey.get(n)?.rid : +n.split('|')[1], kind: 'intra' });
        const q = byKey.get(n); if (q?.asbr) best(m, 'A' + id(q), { asbr: q, cost: c, nh: t.nh.get(n), area: a, kind: 'intra' });
      }
      p.intra.set(a, m);
    }
  }
  // summaries: into the backbone, then out of it
  const sums = new Map();                                                       // area -> [{ from: abr, key, d, l, cost }]
  const aggr = (A, l) => {
    const S = list(A?.node, 'abr-summary '); if (!S.length) return l;
    const out = [], agg = new Map();
    for (const r of l) { const s = r.d === undefined ? null : S.find(x => r.l >= x.l && F.same(r.d, x.d, x.l)); if (!s) { out.push(r); continue; } if (s.no) continue; const k = s.d + '/' + s.l, o = agg.get(k); if (!o) agg.set(k, { ...r, d: s.d, l: s.l, key: k, cost: s.cost ?? r.cost }); else o.cost = s.cost ?? Math.max(o.cost, r.cost); }
    return [...out, ...agg.values()];
  };
  const put = (a, l) => sums.set(a, [...(sums.get(a) || []), ...l]);
  const fl = (A, dir, l, d) => { const f = get(A?.node, 'filter ' + dir); return f ? l.filter(r => r.d === undefined || filterOut(d, f, r)) : l; };
  for (const b of procs) if (b.abr) for (const a of live(b)) if (a !== 0) {
    const l = []; for (const [k, r] of b.intra.get(a)) { if (r.asbr && b.areas.get(a).kind !== 'normal') continue; const z = b.intra.get(0)?.get(k); if (z && z.cost <= r.cost && !r.asbr) continue; l.push({ from: b, key: k, d: r.d, l: r.l, cost: r.cost, asbr: r.asbr, src: a }); }
    put(0, fl(b.areas.get(a), 'export', aggr(b.areas.get(a), l), b.d));
  }
  const inter = (p, a) => { const m = new Map(), t = tree(p, a); for (const s of sums.get(a) || []) { if (s.from === p) continue; const c = t.dist.get(id(s.from)); if (c === undefined) continue; best(m, s.key, { d: s.d, l: s.l, cost: c + s.cost, nh: t.nh.get(id(s.from)), area: a, adv: s.from.rid, asbr: s.asbr, kind: 'inter', src: s.src }); } return m; };
  for (const p of procs) { p.inter = new Map(); if (live(p).includes(0)) p.inter.set(0, inter(p, 0)); }
  for (const b of procs) if (b.abr) for (const a of live(b)) if (a !== 0) {
    const A = b.areas.get(a), st = get(A.node, 'stub') || get(A.node, 'nssa'), l = [];
    if (!(A.kind !== 'normal' && st?.nosum)) for (const src of [b.intra.get(0), b.inter.get(0), ...live(b).filter(x => x !== 0 && x !== a).map(x => b.intra.get(x))]) for (const [k, r] of src || []) {
      if (r.asbr && A.kind !== 'normal') continue; if (r.src === a && r.kind === 'inter') continue; const own = b.intra.get(a).get(k); if (own && !r.asbr) continue;
      l.push({ from: b, key: k, d: r.d, l: r.l, cost: r.cost, asbr: r.asbr, src: r.area });
    }
    if (A.kind === 'stub' || (A.kind === 'nssa' && st?.nosum)) l.push({ from: b, key: (v === 4 ? 0 : 0n) + '/0', d: v === 4 ? 0 : 0n, l: 0, cost: get(A.node, 'default-cost')?.v ?? 1 });
    put(a, fl(A, 'import', l, b.d));
  }
  for (const p of procs) for (const a of live(p)) if (a !== 0) p.inter.set(a, inter(p, a));
  // AS-external routes: type 5 everywhere but stub areas; type 7 inside an NSSA, translated by its ABR with the highest router ID
  const E = [];
  for (const p of procs) {
    const sm = list(p.node, 'asbr-summary '), seen = new Set();
    for (const x of p.imp) {
      const s = sm.find(q => x.l >= q.l && F.same(x.d, q.d, q.l)); if (s?.no) continue; const r = s ? { ...x, d: s.d, l: s.l, cost: s.cost ?? x.cost } : x; if (s && seen.has(rkey(r))) continue; seen.add(rkey(r));
      const e = { d: r.d, l: r.l, cost: r.cost ?? get(p.node, 'default cost')?.v ?? 1, type: r.type ?? get(p.node, 'default type')?.v ?? 2, tag: r.tag ?? 1, from: p, def: r.def, t3: x.osp && x.osp === domOf(p) }; if (x.osp && r.cost === null) e.cost = x.ocost || 1;
      for (const a of live(p)) if (p.areas.get(a).kind === 'nssa' && !get(p.areas.get(a).node, 'nssa').noimp && !r.def) E.push({ ...e, nssa: a });
      if (live(p).some(a => p.areas.get(a).kind === 'normal')) E.push(e);
    }
    for (const a of live(p)) if (p.areas.get(a).kind === 'nssa') { const z = get(p.areas.get(a).node, 'nssa'); if ((p.abr && !z.nosum) || (z.def && (p.abr || (p.d.act || []).some(r => r.l === 0 && r.proto !== 'ospf')))) E.push({ d: v === 4 ? 0 : 0n, l: 0, cost: 1, type: 2, tag: 1, from: p, nssa: a, def: true }); }
  }
  for (const a of areas) {
    const ab = procs.filter(p => p.abr && live(p).includes(a) && p.areas.get(a).kind === 'nssa').sort((x, y) => y.rid - x.rid)[0]; if (!ab) continue;
    for (const e of E.filter(x => x.nssa === a && !x.def && x.from !== ab && !x.tr)) { const c = tree(ab, a).dist.get(id(e.from)); if (c !== undefined) { E.push({ ...e, nssa: undefined, from: ab, tr: true, cost: e.type === 1 ? e.cost + c : e.cost }); ab.asbr = true; } }
  }
  for (const p of procs) for (const a of live(p)) { const t = tree(p, a), m = p.intra.get(a); for (const [n, c] of t.dist) { const q = byKey.get(n); if (q?.asbr && !m.has('A' + id(q))) m.set('A' + id(q), { asbr: q, cost: c, nh: t.nh.get(n), area: a, kind: 'intra' }); } }
  net[kind + 'Ext'] = E; net[kind + 'Procs'] = procs; net[kind + 'Sums'] = sums; net[kind + 'Graph'] = { G, stubs, byKey, id };
  // the routing table of every process: intra-area before inter-area before external
  for (const p of procs) {
    const m = new Map(), pi = get(p.node, 'preference')?.v ?? 10, pe = get(p.node, 'preference ase')?.v ?? 150, mx = get(p.node, 'maximum load-balancing')?.v ?? 4;
    for (const set of [p.intra, p.inter]) { const t = new Map(); for (const a of live(p)) { if (set === p.inter && p.abr && a !== 0) continue; for (const [k, r] of set.get(a) || []) if (!r.asbr) best(t, k, { ...r, nh: [...r.nh] }); } for (const [k, r] of t) if (!m.has(k)) m.set(k, r); }
    const ext = new Map();
    for (const e of E) {
      if (e.from === p) continue; let c = null;
      if (e.nssa !== undefined) { if (!live(p).includes(e.nssa)) continue; const t = tree(p, e.nssa), x = t.dist.get(id(e.from)); if (x === undefined || (e.def && p.abr)) continue; c = { cost: x, nh: t.nh.get(id(e.from)) }; }
      else { const ks = live(p).filter(a => p.areas.get(a).kind === 'normal').flatMap(a => [p.intra.get(a)?.get('A' + id(e.from)), p.inter.get(a)?.get('A' + id(e.from))]).filter(Boolean); if (!ks.length) continue; c = ks.reduce((x, y) => (y.cost < x.cost ? y : x)); }
      const r = { d: e.d, l: e.l, cost: e.type === 1 || e.t3 ? e.cost + c.cost : e.cost, int: c.cost, etype: e.t3 ? 0 : e.type, tag: e.tag, nh: [...c.nh], adv: e.from.rid, kind: e.nssa !== undefined ? 'nssa' : e.t3 ? 'inter' : 'ase', area: 0 }, k = rkey(r), o = ext.get(k);
      const less = !o ? -1 : r.etype - o.etype || r.cost - o.cost || (r.etype === 2 ? r.int - o.int : 0); if (less < 0) ext.set(k, r); else if (less === 0) o.nh = uniqNh([...o.nh, ...r.nh]);
    }
    { const mr = /^external (\d+)/.exec(get(p.node, 'maximum-routes')?.x || ''), ov = get(p.node, 'lsdb-overflow-limit')?.x; let left = ov && ext.size > ov ? 0 : mr ? +mr[1] : Infinity; for (const [k, r] of ext) if (!m.has(k) && (left-- > 0 || r.def)) m.set(k, r); }
    p.table = [...m.values()]; const rpI = get(p.node, 'preference route-policy'), rpE = get(p.node, 'preference ase route-policy'), wt = list(p.node, 'nexthop '), prefBy = (r, e, dflt) => { const x = e ? rpE : rpI; if (!x) return dflt; const q = kids(p.d.cfg, 'routepol').some(n => n.name === x.x) ? policy(p.d, x.x, r) : null; return q ? q.pref ?? x.y ?? dflt : dflt; }, weigh = l => { if (!wt.length || l.length < 2) return l; const w = x => wt.find(z => z.x === x.ip)?.y ?? 255, mn = Math.min(...l.map(w)); return l.filter(x => w(x) === mn); };
    const fi = list(p.node, 'filter-policy import');
    p.routes = p.table.filter(r => r.nh.length && !fi.some(f => !filterOut(p.d, f, r))).map(r => ({
      d: r.d, l: r.l, proto: r.kind === 'ase' ? 'ospfase' : r.kind === 'nssa' ? 'ospfnssa' : kind === 'ospf' ? 'ospf' : 'ospfv3', pref: prefBy(r, r.kind === 'ase' || r.kind === 'nssa', r.kind === 'ase' || r.kind === 'nssa' ? pe : pi), cost: r.cost, tag: r.tag, pid: p.pid,
      nh: weigh(uniqNh(r.nh.map(x => (x.sham ? shamHop(p, r, x) : { ip: x.ip === undefined ? null : x.ip, rif: x.rif })))).slice(0, mx), etype: r.etype, vpn: p.vpn || undefined, bk: has(p.node, 'frr') && r.nh.length === 1 ? backup(p, r, id, tree, procs) : undefined,
    }));
  }
  return procs;
}

// ------------------------------------------------------------------ IS-IS
const autoCost = (n, r) => { const bw = r.speed || r.parent?.speed || (r.kind === 'vlanif' ? 1000 : 0.064); const cs = get(n, 'cost-style'); if (cs && (cs.wide || cs['wide-compatible'] || cs.compatible)) return Math.max(1, Math.min(16777214, Math.round((get(n, 'bandwidth-reference')?.x ?? 100) / bw * 10))); return bw <= 10 ? 60 : bw <= 100 ? 50 : bw <= 155 ? 40 : bw <= 622 ? 30 : bw <= 2500 ? 20 : 10; };
export function isis(net, v = 4) {
  const procs = [], K = v === 6 ? 'isis6' : 'isis', F = v === 6 ? V6 : V4, me = r => (v === 6 ? r.ip6.find(x => x.ll)?.a : r.ip[0].a), Z = v === 6 ? 0n : 0;
  for (const d of net.devices) {
    d[K] = []; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    for (const n of kids(d.cfg, 'isis')) {
      const ne = get(n, 'network-entity'); const p = { d, node: n, pid: +n.id, vpn: n.vpn || null, net: ne?.v, area: null, sys: null, level: get(n, 'is-level')?.v || 'level-1-2', ifs: [], routes: [] }; if (v === 6 && !has(n, 'ipv6 enable')) continue; d[K].push(p);
      if (!ne) continue; const m = /^(.*)\.([0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4})\.00$/i.exec(ne.v); if (!m) continue; p.area = m[1]; p.sys = m[2].toLowerCase();
      for (const r of d.ifs.values()) {
        const e = r.node && get(r.node, v === 6 ? 'isis ipv6 enable' : 'isis enable'); if (!e || (e.pid ?? 1) !== p.pid || !r.up || (r.vpn || null) !== p.vpn || (v === 6 ? !r.ip6.length : !r.ip.length)) continue;
        const cl = get(r.node, 'isis circuit-level')?.v || 'level-1-2', c = (v === 6 ? get(r.node, 'isis ipv6 cost')?.v : undefined) ?? get(r.node, 'isis cost')?.v ?? get(n, 'circuit-cost')?.v ?? (r.kind === 'loop' ? 0 : has(n, 'auto-cost enable') ? autoCost(n, r) : 10);
        p.ifs.push({ p, d, r, cost: has(r.node, 'isis ldp-sync') && noLdp(net, r) ? 16777214 : c, l1: p.level !== 'level-2' && cl !== 'level-2', l2: p.level !== 'level-1' && cl !== 'level-1', p2p: P2P(r) || has(r.node, 'isis circuit-type p2p'), pri: get(r.node, 'isis dis-priority')?.v ?? 64, silent: has(r.node, 'isis silent'), hide: has(r.node, 'isis suppress-reachability') || !!get(n, 'suppress-reachability') && r.kind !== 'loop', nbr: [] });
      }
      procs.push(p);
    }
  }
  const at = new Map(); for (const p of procs) for (const i of p.ifs) at.set(i.r, i);
  for (const p of procs) for (const i of p.ifs) {
    if (i.r.kind === 'loop' || i.silent) continue;
    for (const h of i.r.kind === 'tunnel' ? tunnelPeers(net, i.d, i.r).map(t => ({ rif: t.r })) : flood(net, i.r).recv) {
      const j = at.get(h.rif); if (!j || j.d === i.d || j.silent || j.p.sys === p.sys || i.p2p !== j.p2p) continue;
      if (v === 4 && !P2P(i.r) && !same4(i.r.ip[0].a, j.r.ip[0].a, i.r.ip[0].l)) continue;
      if (authOf(i.d, get(i.r.node, 'isis authentication-mode')) !== authOf(j.d, get(j.r.node, 'isis authentication-mode'))) continue;
      const l1 = i.l1 && j.l1 && p.area === j.p.area, l2 = i.l2 && j.l2; if (l1 || l2) i.nbr.push({ j, l1, l2 });
    }
  }
  const id = p => p.d.id + '|' + p.pid, byId = new Map(procs.map(p => [id(p), p]));
  const lspKey = (q, lv) => authOf(q.d, get(q.node, lv === 1 ? 'area-authentication-mode' : 'domain-authentication-mode')), over = q => { const o = get(q.node, 'set-overload'); return !!o && !/on-startup/.test(o.x || ''); };
  const run = (p, lv) => { const g = new Map(); for (const q of procs) g.set(id(q), lspKey(q, lv) !== lspKey(p, lv) || q !== p && over(q) ? [] : q.ifs.flatMap(i => i.nbr.filter(n => n['l' + lv] && lspKey(n.j.p, lv) === lspKey(p, lv)).map(n => ({ to: id(n.j.p), c: i.cost, nh: { ip: P2P(i.r) ? null : me(n.j.r), rif: i.r } })))); return spf(g, id(p)); };
  const nets = i => (i.hide ? [] : v === 6 ? i.r.ip6.filter(x => !x.ll) : i.r.ip).map(x => ({ d: F.net(x.a, x.l), l: x.l, c: i.cost }));
  const best = (m, r) => { const k = rkey(r), o = m.get(k); if (!o || r.cost < o.cost) m.set(k, r); else if (r.cost === o.cost) o.nh = uniqNh([...o.nh, ...r.nh]); };
  for (const p of procs) {
    p.imp = imports(p.d, v === 6 ? { e: Object.fromEntries(Object.entries(p.node.e).filter(([k]) => k.startsWith('ipv6 import-route ')).map(([k, x]) => [k.slice(5), x])), s: {} } : p.node, v, 'isis', p.pid, p.vpn); const df = get(p.node, (v === 6 ? 'ipv6 ' : '') + 'default-route-advertise');
    if (df && (df.always || actOf(p.d, p.vpn).some(r => r.l === 0 && typeof r.d === typeof Z && r.proto !== 'isis'))) p.imp.push({ d: Z, l: 0, cost: df.cost ?? 0, lv: df['level-1'] ? 1 : df['level-1-2'] ? 3 : 2 });
  }
  for (const p of procs) {
    p.t1 = p.level !== 'level-2' ? run(p, 1) : null; p.t2 = p.level !== 'level-1' ? run(p, 2) : null; p.r1 = new Map();
    if (p.t1) for (const [k, c] of p.t1.dist) { const q = byId.get(k); for (const i of q.ifs) if (i.l1) for (const s of nets(i)) best(p.r1, { ...s, cost: c + s.c, nh: [...p.t1.nh.get(k)], lv: 1 }); for (const x of q.imp) if (get(q.node, 'import level')?.v === 1 || q.level === 'level-1' || x.lv === 1 || x.lv === 3 || x.lv === 'level-1' || x.lv === 'level-1-2') best(p.r1, { d: x.d, l: x.l, cost: c + (x.cost ?? 0), nh: [...p.t1.nh.get(k)], lv: 1, ext: true }); }
  }
  for (const p of procs) p.att = has(p.node, 'attached-bit advertise always') ? p.level !== 'level-2' : !has(p.node, 'attached-bit advertise never') && !!p.t2 && p.level === 'level-1-2' && !over(p) && [...p.t2.dist.keys()].some(k => byId.get(k).area !== p.area);
  const own2 = q => { const l = []; for (const i of q.ifs) if (i.l2) for (const s of nets(i)) l.push(s); const up = get(q.node, 'import-route isis level-1 into level-2'); if (q.t1) for (const r of q.r1.values()) if (!up?.f || filterOut(q.d, up.f, r)) l.push({ d: r.d, l: r.l, c: r.cost }); if (q.level !== 'level-1') for (const x of q.imp) if (x.lv !== 1 && x.lv !== 'level-1') l.push({ d: x.d, l: x.l, c: x.cost ?? 0 }); const S = list(q.node, 'summary '); return l.map(r => { const s = v === 4 && S.find(x => r.l >= x.l && same4(r.d, x.d, x.l)); return s ? { d: s.d, l: s.l, c: r.c } : r; }); };
  for (const p of procs) {
    const m = new Map(p.r1), m2 = new Map(); p.r2 = m2;
    if (p.t2) for (const [k, c] of p.t2.dist) { if (k === id(p)) continue; for (const s of own2(byId.get(k))) best(m2, { d: s.d, l: s.l, cost: c + s.c, nh: [...p.t2.nh.get(k)], lv: 2 }); }
    for (const [k, r] of m2) if (!m.has(k)) m.set(k, r);
    p.all = m;
  }
  for (const p of procs) {
    if (p.t1 && !p.t2 && !has(p.node, 'attached-bit avoid-learned-default')) {
      const cand = [...p.t1.dist].filter(([k]) => byId.get(k).att && byId.get(k) !== p).sort((a, b) => a[1] - b[1]);
      if (cand.length) best(p.all, { d: Z, l: 0, cost: cand[0][1], nh: cand.filter(x => x[1] === cand[0][1]).flatMap(x => p.t1.nh.get(x[0])), lv: 1 });
      for (const [k, c] of p.t1.dist) { const q = byId.get(k); const lk = get(q.node, 'import-route isis level-2 into level-1'); if (q !== p && lk && q.r2) for (const r of q.r2.values()) if (!lk.f || filterOut(q.d, lk.f, r)) { const x = { d: r.d, l: r.l, cost: c + r.cost, nh: [...p.t1.nh.get(k)], lv: 1, leak: true }; if (!p.r1.has(rkey(x))) best(p.all, x); } }
    }
    const pf = get(p.node, 'preference')?.v ?? 15;
    p.routes = [...p.all.values()].filter(r => r.nh.length).map(r => ({ d: r.d, l: r.l, proto: 'isis', pref: pf, cost: r.cost, pid: p.pid, lv: r.lv, nh: (l => { const wt = list(p.node, 'nexthop '); if (!wt.length || l.length < 2) return l; const w = x => wt.find(z => z.x === x.ip)?.y ?? 255, mn = Math.min(...l.map(w)); return l.filter(x => w(x) === mn); })(uniqNh(r.nh)).slice(0, get(p.node, 'maximum load-balancing')?.v ?? 99), vpn: p.vpn || undefined }));
  }
  net[K + 'Procs'] = procs;
  return procs;
}

// ------------------------------------------------------------------ RIP and RIPng
export function rip(net, v = 4) {
  const kind = v === 4 ? 'rip' : 'ripng', procs = [], F = v === 4 ? V4 : V6;
  for (const d of net.devices) {
    d[kind] = []; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    for (const n of kids(d.cfg, kind)) {
      const p = { d, node: n, pid: +n.id, vpn: n.vpn || null, ver: get(n, 'version')?.v || 0, ifs: [], routes: [], tab: new Map() }; d[kind].push(p); procs.push(p);
      const nets = list(n, 'network ');
      for (const r of d.ifs.values()) {
        if (!r.up || r.l2 || (r.vpn || null) !== p.vpn) continue;
        const ad = v === 4 ? r.ip : r.ip6.filter(x => !x.ll); if (!ad.length) continue;
        if (v === 4 ? !nets.some(x => net4(r.ip[0].a, classful(r.ip[0].a)) === x.n) : (get(r.node, 'ripng enable')?.pid !== p.pid)) continue;
        const sil = list(n, 'silent-interface ').some(s => s.all || s.if === r.name) || has(r.node, 'undo rip output');
        p.ifs.push({ p, d, r, ad, me: v === 4 ? r.ip[0].a : r.ip6.find(x => x.ll)?.a, silent: sil, iv: get(r.node, 'rip version')?.v || p.ver, mi: get(r.node, kind + ' metricin')?.v ?? 0, mo: get(r.node, kind + ' metricout')?.v ?? 1, noin: has(r.node, 'undo rip input'), auth: authOf(d, get(r.node, 'rip authentication-mode')), gw: get(n, 'filter-policy gateway'), to: list(n, 'peer ').map(x => x.x), sum: list(r.node, 'rip summary-address ') });
      }
    }
  }
  const at = new Map(); for (const p of procs) for (const i of p.ifs) at.set(i.r, i);
  for (const p of procs) for (const i of p.ifs) {
    i.nbr = []; if (i.r.kind === 'loop' || i.silent && !i.to.length) continue;
    for (const h of i.r.kind === 'tunnel' ? tunnelPeers(net, i.d, i.r).map(t => ({ rif: t.r })) : flood(net, i.r).recv) {
      const j = at.get(h.rif); if (!j || j.d === i.d || j.noin || i.auth !== j.auth || i.silent && !i.to.includes(j.me) || j.gw && prefixList(j.d, j.gw.x, i.me, 32) !== 'permit') continue;
      const tx = i.iv || 1; if (v === 4 && j.iv && j.iv !== tx) continue;
      if (v === 4 && !P2P(i.r) && !same4(i.me, j.me, i.r.ip[0].l)) continue;
      i.nbr.push(j);
    }
  }
  for (const p of procs) {
    for (const i of p.ifs) for (const x of i.ad) p.tab.set(rkey({ d: F.net(x.a, x.l), l: x.l }), { d: F.net(x.a, x.l), l: x.l, m: 0, nh: [], own: true });
    for (const x of imports(p.d, p.node, v, kind, p.pid, p.vpn)) if (!p.tab.has(rkey(x))) p.tab.set(rkey(x), { d: x.d, l: x.l, m: (x.cost ?? get(p.node, 'default-cost')?.v ?? 0), nh: [], own: true, tag: x.tag });
    const df = get(p.node, 'default-route originate'); if (df) p.tab.set('def', { d: v === 4 ? 0 : 0n, l: 0, m: df.cost ?? 0, nh: [], own: true });
  }
  for (let k = 0, ch = true; ch && k < 20; k++) {
    ch = false;
    for (const p of procs) for (const i of p.ifs) for (const j of i.nbr) {
      const adv = new Map();
      for (const r of p.tab.values()) {
        if (r.nh.some(x => x.rif === i.r)) continue;                              // split horizon
        if (r.own && i.ad.some(x => F.net(x.a, x.l) === r.d && x.l === r.l)) continue;
        if (list(p.node, 'filter-policy export').some(f => (!f.if || f.if === i.r.name) && !filterOut(p.d, f, r))) continue;
        let o = r; const cl = v === 4 ? classful(r.d) : 0;
        if (v === 4 && (i.iv || 1) === 1 && r.l && net4(r.d, cl) !== net4(i.me, cl)) o = { ...r, d: net4(r.d, cl), l: cl };
        else if (v === 4 && (i.iv || 1) === 1 && r.l && r.l !== i.r.ip[0].l && r.l !== 32) continue;
        const s = i.sum.find(x => o.l >= x.l && same4(o.d, x.d, x.l)); if (s) o = { ...o, d: s.d, l: s.l };
        const q = adv.get(rkey(o)); if (!q || o.m < q.m) adv.set(rkey(o), o);
      }
      for (const [key, r] of adv) {
        const m = Math.min(16, r.m + i.mo + j.mi); if (m >= 16) continue;
        if (list(j.p.node, 'filter-policy import').some(f => (!f.if || f.if === j.r.name) && !filterOut(j.d, f, r))) continue;
        const o = j.p.tab.get(key), nh = { ip: P2P(j.r) && !mgre(j.r) ? null : i.me, rif: j.r };
        if (!o || m < o.m) { if (o?.own) continue; j.p.tab.set(key, { d: r.d, l: r.l, m, nh: [nh], tag: r.tag }); ch = true; }
        else if (m === o.m && !o.own && !o.nh.some(x => x.ip === nh.ip && x.rif === nh.rif)) { o.nh.push(nh); ch = true; }
      }
    }
  }
  for (const p of procs) { const pf = get(p.node, 'preference')?.v ?? 100; const rp = get(p.node, 'preference route-policy'); p.routes = [...p.tab.values()].filter(r => !r.own).map(r => ({ d: r.d, l: r.l, proto: kind, pref: (rp && policy(p.d, rp.x, { ...r, cost: r.m })?.pref) ?? pf, cost: r.m, pid: p.pid, tag: r.tag, nh: r.nh, vpn: p.vpn || undefined })); }
  net[kind + 'Procs'] = procs;
  return procs;
}

export { PREF, bcast4, mask4, isLinkLocal, str4 };
