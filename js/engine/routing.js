// Routing tables: direct, static, OSPF / OSPFv3, IS-IS, RIP / RIPng, BGP, route policies. Everything is the converged state.
import { get, has, kids, list } from './config.js';
import { net4, net6, same4, mask4, bcast4, famOf, V4, V6, isLinkLocal, classful, str4 } from './ip.js';
import { flood } from './l2.js';
import { lookup, acl, connect, tunnelPeer, P2P, send } from './l3.js';

const PREF = { direct: 0, ospf: 10, isis: 15, static: 60, rip: 100, ospfase: 150, ospfnssa: 150, bgp: 255 };
export const rkey = r => r.d + '/' + r.l;

// ------------------------------------------------------------------ filters and route policies
export function prefixList(d, name, dst, len) {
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
  const nodes = kids(d.cfg, 'routepol').filter(n => n.name === name).sort((a, b) => a.node - b.node); if (!nodes.length) return r;
  for (const n of nodes) {
    const by = {}; for (const m of list(n, 'if-match ')) (by[m.t] ??= []).push(m);
    const ok = Object.entries(by).every(([t, l]) => l.some(m => t === 'acl' ? aclRoute(d, m.v, r.d) : t === 'ip-prefix' ? prefixList(d, m.v, r.d, r.l) === 'permit' : t === 'cost' ? r.cost === m.v : t === 'tag' ? r.tag === m.v
      : t === 'as-path-filter' ? asPathOk(d, m.v, r.path) : t === 'community-filter' ? commOk(d, m.v, r.comm) : t === 'interface' ? r.nh?.[0]?.rif?.name === m.v : t === 'next-hop' ? r.nha !== undefined && (m.acl ? aclRoute(d, m.acl, r.nha) : prefixList(d, m.v, r.nha, 32) === 'permit')
        : t === 'route-type' ? (m.v === 'external-type1' ? r.etype === 1 : m.v === 'external-type2' ? r.etype === 2 : r.proto === 'ospf') : false));
    if (!ok) continue;
    if (!n.permit) return null;
    const o = { ...r };
    for (const a of list(n, 'apply ')) {
      if (a.t === 'cost') o.cost = o.med = a.op === '+' ? (o.cost || 0) + a.v : a.op === '-' ? Math.max(0, (o.cost || 0) - a.v) : a.v;
      if (a.t === 'cost-type') o.ctype = a.v; if (a.t === 'tag') o.tag = a.v; if (a.t === 'local-preference') o.lp = a.v; if (a.t === 'preferred-value') o.pv = a.v; if (a.t === 'preference') o.pref = a.v;
      if (a.t === 'as-path') o.path = a.add ? [...a.v, ...(o.path || [])] : a.over ? [...a.v] : [...(o.path || [])]; if (a.t === 'origin') o.origin = a.v; if (a.t === 'next-hop') o.nha = a.v;
      if (a.t === 'community') o.comm = a.none ? [] : a.add ? [...new Set([...(o.comm || []), ...a.v])] : a.v;
    }
    return o;
  }
  return null;
}
const filterOut = (d, f, r) => (f.acl !== undefined ? aclRoute(d, f.acl, r.d) : f.pfx ? prefixList(d, f.pfx, r.d, r.l) === 'permit' : f.rp ? !!policy(d, f.rp, r) : true);

// ------------------------------------------------------------------ the first routes: connected and static
export function directRoutes(d) {
  const out = [];
  for (const r of d.ifs.values()) {
    if (!r.up || r.l2) continue;
    for (const x of r.ip) out.push({ d: net4(x.a, x.l), l: x.l, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], own: x.a });
    if (r.peerIp !== undefined && !r.ip.some(x => x.l < 32 && same4(x.a, r.peerIp, x.l) && false)) out.push({ d: r.peerIp, l: 32, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], peer: true });
    for (const c of r.kind === 'vt' ? d.rt.vts[r.name] || [] : []) out.push({ d: c.ip, l: 32, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], peer: true });
    for (const x of r.ip6) if (!x.ll) out.push({ d: net6(x.a, x.l), l: x.l, proto: 'direct', pref: 0, cost: 0, nh: [{ ip: null, rif: r }], own: x.a });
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
    const base = { d: s.d, l: s.l, proto: 'static', pref: s.pref ?? dp, cost: 0, tag: s.tag, want: s };
    if (s.bfd && !bfdUp(net, d, s.bfd)) continue;
    if (s.nqa && !nqaUp(net, d, s.nqa)) continue;
    if (s.if) {
      const r = d.ifs.get(s.if); if (!r) continue;
      if (r.kind === 'null') { out.push({ ...base, nh: [{ ip: null, rif: r }] }); continue; }
      if (!r.up) continue;
      out.push({ ...base, nh: [{ ip: s.nh ?? null, rif: r }] });
    } else out.push({ ...base, nh: null, via: s.nh });
  }
  for (const r of d.ifs.values()) if (r.up && r.dhcp) { const g = d.rt.dhcpc[r.name]; if (g?.gw) out.push({ d: 0, l: 0, proto: 'unr', pref: 60, cost: 0, nh: [{ ip: g.gw, rif: r }] }); }
  for (const n of [d.cfg]) void n;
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
export function nqaUp(net, d, id) {
  const n = d.cfg.s['nqa ' + id]; if (!n || !has(n, 'start now')) return false;
  const a = get(n, 'destination-address'); if (!a || !d.fib) return !d.fib;
  const t = send(net, d, { dst: a.ip, src: get(n, 'source-address')?.ip, proto: 'icmp', type: 8, sp: 1, dp: 0, ttl: 255 }); if (!t.ok) return false;
  const b = send(net, t.dev, { src: t.p.dst, dst: t.p.src, proto: 'icmp', type: 0, sp: 0, dp: t.p.sp, ttl: 255, est: true }); return b.ok && b.dev === d;
}

// choose the active routes: longest prefix is done by the lookup, here the best source of every prefix
export function select(d, cand) {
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
      const F = famOf(r.via); let hit = null;
      for (const f of fib) if (F.v === famOf(f.d).v && F.same(r.via, f.d, f.l) && !(f.d === r.d && f.l === r.l)) { hit = f; break; }
      if (hit && !(hit.proto === 'direct' && hit.own === r.via)) { r.nh = hit.nh.map(x => ({ ip: hit.proto === 'direct' ? r.via : x.ip ?? r.via, rif: x.rif })); r.relay = hit.proto !== 'direct'; ch = true; }
    }
    left = base.filter(l => l.some(r => !r.nh)); if (!ch && i) break; if (ch) prev = -1;
  }
  d.rib = cand; d.act = act;
  d.fib = { 4: fib.filter(r => typeof r.d === 'number'), 6: fib.filter(r => typeof r.d === 'bigint') };
}

// routes offered to another protocol: import-route direct / static / ospf N / ...
export function importable(d, proto, pid, v = 4) {
  return (d.act || []).filter(r => (typeof r.d === 'bigint') === (v === 6) && !(typeof r.d === 'number' && r.l === 32 && r.peer && proto !== 'direct') && (
    proto === 'direct' ? r.proto === 'direct' && !r.nh[0].rif.isMgmt && r.nh[0].rif.kind !== 'null'
      : proto === 'static' ? r.proto === 'static' && r.l + Number(r.d) > 0 : proto === 'unr' ? r.proto === 'unr'
        : proto === 'ospf' ? r.proto.startsWith('ospf') && r.pid === pid : proto === 'bgp' ? r.proto === 'bgp' && (r.ebgp || pid === 'ibgp') : r.proto === proto && r.pid === pid));
}
function imports(d, n, v, selfProto, selfPid) {
  const out = [];
  for (const i of list(n, 'import-route ')) {
    if (i.p === selfProto && i.pid === selfPid) continue;
    for (const r of importable(d, i.p, i.ibgp ? 'ibgp' : i.pid, v)) {
      let x = { d: r.d, l: r.l, cost: i.cost ?? null, tag: i.tag ?? null, type: i.type ?? null, src: r.proto, nh: r.nh, ocost: r.cost, path: r.path, proto: r.proto };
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
const uniqNh = l => l.filter((x, i) => l.findIndex(y => y.rif === x.rif && y.ip === x.ip) === i);

// ------------------------------------------------------------------ OSPF (v = 4) and OSPFv3 (v = 6)
export function routerId(d, own) {
  if (own) return own;
  const g = get(d.cfg, 'router id'); if (g) return g.ip;
  let lo = 0, any = 0; for (const r of d.ifs.values()) for (const x of r.ip) { if (r.kind === 'loop') lo = Math.max(lo, x.a); else if (r.up) any = Math.max(any, x.a); }
  return lo || any;
}
export function ospfNetType(r, v) { const t = get(r.node, v === 6 ? 'ospfv3 network-type' : 'ospf network-type')?.v; return t || (r.kind === 'loop' ? 'loop' : P2P(r) ? 'p2p' : 'broadcast'); }
export function ospfCost(r, p, v) {
  const c = get(r.node, v === 6 ? 'ospfv3 cost' : 'ospf cost'); if (c) return c.v; if (r.kind === 'loop') return 0;
  const bw = r.kind === 'tunnel' || r.kind === 'dialer' || r.kind === 'vt' ? 0.064 : r.speed || (r.parent?.speed) || (r.kind === 'vlanif' ? 100 : 1000);
  return Math.max(1, Math.min(65535, Math.floor((get(p.node, 'bandwidth-reference')?.v ?? 100) / bw)));
}
const areaKind = a => (get(a, 'nssa') ? 'nssa' : get(a, 'stub') ? 'stub' : 'normal');

export function ospf(net, v = 4) {
  const F = v === 4 ? V4 : V6, kind = v === 4 ? 'ospf' : 'ospfv3', procs = [];
  for (const d of net.devices) {
    d[kind] = []; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    for (const n of kids(d.cfg, kind)) {
      const p = { d, node: n, pid: +n.id, rid: v === 4 ? routerId(d, n.rid) : get(n, 'router-id')?.ip || 0, ifs: [], areas: new Map(), routes: [], ext: [] };
      d[kind].push(p); if (!p.rid && v === 6) continue;
      for (const a of kids(n, 'area')) p.areas.set(+a.id, { id: +a.id, node: a, kind: areaKind(a) });
      for (const r of d.ifs.values()) {
        if (!r.up || r.l2 || (v === 4 ? !r.ip.length : !r.ip6.length)) continue;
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
          p, d, r, area, ads, type, cost: ospfCost(r, p, v), pri: get(r.node, pre + 'dr-priority')?.v ?? 1, hello, dead: get(r.node, pre + 'timer dead')?.v ?? hello * 4,
          auth: JSON.stringify(get(r.node, 'ospf authentication-mode')?.k ?? get(an, 'authentication-mode')?.k ?? null),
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
    const tp = i.r.kind === 'tunnel' ? tunnelPeer(net, i.d, i.r) : null;
    const heard = i.r.kind === 'tunnel' ? (tp && tp.r.up ? [{ rif: tp.r }] : []) : i.r.kind === 'dialer' ? [net.byId(i.d.rt.ppp[i.r.name]?.dev)?.ifs.get(i.d.rt.ppp[i.r.name]?.if)].filter(Boolean).map(rif => ({ rif }))
      : i.r.kind === 'vt' ? (i.d.rt.vts[i.r.name] || []).map(c => ({ rif: net.byId(c.dev)?.ifs.get(c.if) })).filter(x => x.rif) : flood(net, i.r).recv;
    for (const h of heard) for (const j of at.get(h.rif) || []) {
      if (j.p === p || j.silent || j.d === i.d) continue;
      const bad = j.area !== i.area ? 'area' : i.p.areas.get(i.area).kind !== j.p.areas.get(j.area).kind ? 'areatype' : i.p.rid === j.p.rid ? 'rid' : i.hello !== j.hello || i.dead !== j.dead ? 'timer' : v === 4 && i.auth !== j.auth ? 'auth'
        : v === 4 && !P2P(i.r) && (i.len !== j.len || !same4(i.me, j.me, i.len)) ? 'mask' : (i.type === 'nbma' || j.type === 'nbma') && !(get(i.p.node, 'peer ' + F.str(j.me)) && get(j.p.node, 'peer ' + F.str(i.me))) ? 'peer' : null;
      if (bad) { miss.push({ i, j, bad }); continue; }
      i.nbr.push({ j, ok: (i.type === 'p2p' || i.type === 'p2mp') === (j.type === 'p2p' || j.type === 'p2mp') });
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
    for (const n of i.nbr) n.state = !mc || !n.ok || (i.dr && (i.dr === i || i.bdr === i || n.j === i.dr || n.j === i.bdr)) ? 'Full' : '2-Way';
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
      const full = i.nbr.filter(n => n.ok && n.state === 'Full'), up = i.seg ? i.dr && i.seg.length > 1 : false;
      if (up) {
        const N = 'N' + i.dr.me + '|' + i.dr.p.rid + '|' + i.dr.d.id; if (!g.has(N)) { g.set(N, []); }
        if (!g.get(N).some(e => e.to === me)) g.get(N).push({ to: me, c: 0, at: i.me });
        g.get(me).push({ to: N, c: i.cost, nh: { ip: undefined, rif: i.r } });
        if (i.dr === i) st.set(N, nets(i).map(x => ({ ...x, c: 0 })));
        for (const x of i.ads.slice(v === 4 ? 1 : 99)) S.push({ d: F.net(x.a, x.l), l: x.l, c: i.cost });
      } else {
        for (const n of full) g.get(me).push({ to: id(n.j.p), c: i.cost, nh: { ip: P2P(i.r) ? null : n.j.me, rif: i.r } });
        for (const x of i.ads) S.push(i.type === 'p2mp' && v === 4 ? { d: x.a, l: 32, c: 0 } : { d: F.net(x.a, x.l), l: x.l, c: i.cost });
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
  T.clear();
  const live = p => [...p.areas.keys()].filter(a => G.get(a)?.has(id(p)) && (p.ifs.some(i => i.area === a) || (a === 0 && p.vl)));
  for (const p of procs) { p.abr = live(p).length > 1 && live(p).includes(0); }
  // intra-area routes; "A<rid>" entries carry the cost to an AS boundary router the same way
  for (const p of procs) {
    p.imp = imports(p.d, p.node, v, kind, p.pid).filter(x => !(v === 4 && p.ifs.some(i => i.ads.some(q => net4(q.a, q.l) === x.d && q.l === x.l))));
    const df = get(p.node, 'default-route-advertise');
    if (df && (df.always || (p.d.act || []).some(r => r.l === 0 && typeof r.d === (v === 4 ? 'number' : 'bigint') && !(r.proto.startsWith('ospf') && r.pid === p.pid)))) p.imp.push({ d: v === 4 ? 0 : 0n, l: 0, cost: df.cost ?? 1, type: df.type ?? 2, tag: 1, def: true });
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
      const e = { d: r.d, l: r.l, cost: r.cost ?? get(p.node, 'default cost')?.v ?? 1, type: r.type ?? get(p.node, 'default type')?.v ?? 2, tag: r.tag ?? 1, from: p, def: r.def };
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
      const r = { d: e.d, l: e.l, cost: e.type === 1 ? e.cost + c.cost : e.cost, int: c.cost, etype: e.type, tag: e.tag, nh: [...c.nh], adv: e.from.rid, kind: e.nssa !== undefined ? 'nssa' : 'ase' }, k = rkey(r), o = ext.get(k);
      const less = !o ? -1 : r.etype - o.etype || r.cost - o.cost || (r.etype === 2 ? r.int - o.int : 0); if (less < 0) ext.set(k, r); else if (less === 0) o.nh = uniqNh([...o.nh, ...r.nh]);
    }
    for (const [k, r] of ext) if (!m.has(k)) m.set(k, r);
    p.table = [...m.values()];
    const fi = list(p.node, 'filter-policy import');
    p.routes = p.table.filter(r => r.nh.length && !fi.some(f => !filterOut(p.d, f, r))).map(r => ({
      d: r.d, l: r.l, proto: r.kind === 'ase' ? 'ospfase' : r.kind === 'nssa' ? 'ospfnssa' : kind === 'ospf' ? 'ospf' : 'ospfv3', pref: r.kind === 'ase' || r.kind === 'nssa' ? pe : pi, cost: r.cost, tag: r.tag, pid: p.pid,
      nh: uniqNh(r.nh.map(x => ({ ip: x.ip === undefined ? null : x.ip, rif: x.rif }))).slice(0, mx), etype: r.etype,
    }));
  }
  return procs;
}

// ------------------------------------------------------------------ IS-IS
export function isis(net) {
  const procs = [];
  for (const d of net.devices) {
    d.isis = []; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    for (const n of kids(d.cfg, 'isis')) {
      const ne = get(n, 'network-entity'); const p = { d, node: n, pid: +n.id, net: ne?.v, area: null, sys: null, level: get(n, 'is-level')?.v || 'level-1-2', ifs: [], routes: [] }; d.isis.push(p);
      if (!ne) continue; const m = /^(.*)\.([0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4})\.00$/i.exec(ne.v); if (!m) continue; p.area = m[1]; p.sys = m[2].toLowerCase();
      for (const r of d.ifs.values()) {
        const e = r.node && get(r.node, 'isis enable'); if (!e || (e.pid ?? 1) !== p.pid || !r.up || !r.ip.length) continue;
        const cl = get(r.node, 'isis circuit-level')?.v || 'level-1-2', c = get(r.node, 'isis cost')?.v ?? get(n, 'circuit-cost')?.v ?? (r.kind === 'loop' ? 0 : 10);
        p.ifs.push({ p, d, r, cost: c, l1: p.level !== 'level-2' && cl !== 'level-2', l2: p.level !== 'level-1' && cl !== 'level-1', p2p: P2P(r) || has(r.node, 'isis circuit-type p2p'), pri: get(r.node, 'isis dis-priority')?.v ?? 64, silent: has(r.node, 'isis silent'), nbr: [] });
      }
      procs.push(p);
    }
  }
  const at = new Map(); for (const p of procs) for (const i of p.ifs) at.set(i.r, i);
  for (const p of procs) for (const i of p.ifs) {
    if (i.r.kind === 'loop' || i.silent) continue;
    const tp = i.r.kind === 'tunnel' ? tunnelPeer(net, i.d, i.r) : null;
    for (const h of i.r.kind === 'tunnel' ? (tp ? [{ rif: tp.r }] : []) : flood(net, i.r).recv) {
      const j = at.get(h.rif); if (!j || j.d === i.d || j.silent || j.p.sys === p.sys || i.p2p !== j.p2p) continue;
      if (!P2P(i.r) && !same4(i.r.ip[0].a, j.r.ip[0].a, i.r.ip[0].l)) continue;
      if (JSON.stringify(get(i.r.node, 'isis authentication-mode')?.k ?? null) !== JSON.stringify(get(j.r.node, 'isis authentication-mode')?.k ?? null)) continue;
      const l1 = i.l1 && j.l1 && p.area === j.p.area, l2 = i.l2 && j.l2; if (l1 || l2) i.nbr.push({ j, l1, l2 });
    }
  }
  const id = p => p.d.id + '|' + p.pid, byId = new Map(procs.map(p => [id(p), p]));
  const run = (p, lv) => { const g = new Map(); for (const q of procs) g.set(id(q), q.ifs.flatMap(i => i.nbr.filter(n => n['l' + lv]).map(n => ({ to: id(n.j.p), c: i.cost, nh: { ip: P2P(i.r) ? null : n.j.r.ip[0].a, rif: i.r } })))); return spf(g, id(p)); };
  const nets = i => i.r.ip.map(x => ({ d: net4(x.a, x.l), l: x.l, c: i.cost }));
  const best = (m, r) => { const k = rkey(r), o = m.get(k); if (!o || r.cost < o.cost) m.set(k, r); else if (r.cost === o.cost) o.nh = uniqNh([...o.nh, ...r.nh]); };
  for (const p of procs) {
    p.imp = imports(p.d, p.node, 4, 'isis', p.pid); const df = get(p.node, 'default-route-advertise');
    if (df && (df.always || (p.d.act || []).some(r => r.l === 0 && r.proto !== 'isis'))) p.imp.push({ d: 0, l: 0, cost: df.cost ?? 0 });
    p.t1 = p.level !== 'level-2' ? run(p, 1) : null; p.t2 = p.level !== 'level-1' ? run(p, 2) : null; p.r1 = new Map();
    if (p.t1) for (const [k, c] of p.t1.dist) { const q = byId.get(k); for (const i of q.ifs) if (i.l1) for (const s of nets(i)) best(p.r1, { ...s, cost: c + s.c, nh: [...p.t1.nh.get(k)], lv: 1 }); if (get(q.node, 'import level')?.v === 1 || q.level === 'level-1') for (const x of q.imp) best(p.r1, { d: x.d, l: x.l, cost: c + (x.cost ?? 0), nh: [...p.t1.nh.get(k)], lv: 1, ext: true }); }
  }
  for (const p of procs) p.att = !!p.t2 && p.level === 'level-1-2' && [...p.t2.dist.keys()].some(k => byId.get(k).area !== p.area);
  const own2 = q => { const l = []; for (const i of q.ifs) if (i.l2) for (const s of nets(i)) l.push(s); if (q.t1) for (const r of q.r1.values()) l.push({ d: r.d, l: r.l, c: r.cost }); if (q.level !== 'level-1') for (const x of q.imp) l.push({ d: x.d, l: x.l, c: x.cost ?? 0 }); const S = list(q.node, 'summary '); return l.map(r => { const s = S.find(x => r.l >= x.l && same4(r.d, x.d, x.l)); return s ? { d: s.d, l: s.l, c: r.c } : r; }); };
  for (const p of procs) {
    const m = new Map(p.r1), m2 = new Map(); p.r2 = m2;
    if (p.t2) for (const [k, c] of p.t2.dist) { if (k === id(p)) continue; for (const s of own2(byId.get(k))) best(m2, { d: s.d, l: s.l, cost: c + s.c, nh: [...p.t2.nh.get(k)], lv: 2 }); }
    for (const [k, r] of m2) if (!m.has(k)) m.set(k, r);
    p.all = m;
  }
  for (const p of procs) {
    if (p.t1 && !p.t2) {
      const cand = [...p.t1.dist].filter(([k]) => byId.get(k).att && byId.get(k) !== p).sort((a, b) => a[1] - b[1]);
      if (cand.length) best(p.all, { d: 0, l: 0, cost: cand[0][1], nh: cand.filter(x => x[1] === cand[0][1]).flatMap(x => p.t1.nh.get(x[0])), lv: 1 });
      for (const [k, c] of p.t1.dist) { const q = byId.get(k); const lk = get(q.node, 'import-route isis level-2 into level-1'); if (q !== p && lk && q.r2) for (const r of q.r2.values()) if (!lk.f || filterOut(q.d, lk.f, r)) { const x = { d: r.d, l: r.l, cost: c + r.cost, nh: [...p.t1.nh.get(k)], lv: 1, leak: true }; if (!p.r1.has(rkey(x))) best(p.all, x); } }
    }
    const pf = get(p.node, 'preference')?.v ?? 15;
    p.routes = [...p.all.values()].filter(r => r.nh.length).map(r => ({ d: r.d, l: r.l, proto: 'isis', pref: pf, cost: r.cost, pid: p.pid, lv: r.lv, nh: uniqNh(r.nh) }));
  }
  net.isisProcs = procs;
  return procs;
}

// ------------------------------------------------------------------ RIP and RIPng
export function rip(net, v = 4) {
  const kind = v === 4 ? 'rip' : 'ripng', procs = [], F = v === 4 ? V4 : V6;
  for (const d of net.devices) {
    d[kind] = []; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    for (const n of kids(d.cfg, kind)) {
      const p = { d, node: n, pid: +n.id, ver: get(n, 'version')?.v || 0, ifs: [], routes: [], tab: new Map() }; d[kind].push(p); procs.push(p);
      const nets = list(n, 'network ');
      for (const r of d.ifs.values()) {
        if (!r.up || r.l2) continue;
        const ad = v === 4 ? r.ip : r.ip6.filter(x => !x.ll); if (!ad.length) continue;
        if (v === 4 ? !nets.some(x => net4(r.ip[0].a, classful(r.ip[0].a)) === x.n) : (get(r.node, 'ripng enable')?.pid !== p.pid)) continue;
        const sil = list(n, 'silent-interface ').some(s => s.all || s.if === r.name) || has(r.node, 'undo rip output');
        p.ifs.push({ p, d, r, ad, me: v === 4 ? r.ip[0].a : r.ip6.find(x => x.ll)?.a, silent: sil, iv: get(r.node, 'rip version')?.v || p.ver, mi: get(r.node, kind + ' metricin')?.v ?? 0, mo: get(r.node, kind + ' metricout')?.v ?? 1, noin: has(r.node, 'undo rip input'), auth: JSON.stringify(get(r.node, 'rip authentication-mode')?.k ?? null), sum: list(r.node, 'rip summary-address ') });
      }
    }
  }
  const at = new Map(); for (const p of procs) for (const i of p.ifs) at.set(i.r, i);
  for (const p of procs) for (const i of p.ifs) {
    i.nbr = []; if (i.r.kind === 'loop' || i.silent) continue;
    const tp = i.r.kind === 'tunnel' ? tunnelPeer(net, i.d, i.r) : null;
    for (const h of i.r.kind === 'tunnel' ? (tp ? [{ rif: tp.r }] : []) : flood(net, i.r).recv) {
      const j = at.get(h.rif); if (!j || j.d === i.d || j.noin || i.auth !== j.auth) continue;
      const tx = i.iv || 1; if (v === 4 && j.iv && j.iv !== tx) continue;
      if (v === 4 && !P2P(i.r) && !same4(i.me, j.me, i.r.ip[0].l)) continue;
      i.nbr.push(j);
    }
  }
  for (const p of procs) {
    for (const i of p.ifs) for (const x of i.ad) p.tab.set(rkey({ d: F.net(x.a, x.l), l: x.l }), { d: F.net(x.a, x.l), l: x.l, m: 0, nh: [], own: true });
    for (const x of imports(p.d, p.node, v, kind, p.pid)) if (!p.tab.has(rkey(x))) p.tab.set(rkey(x), { d: x.d, l: x.l, m: (x.cost ?? get(p.node, 'default-cost')?.v ?? 0), nh: [], own: true, tag: x.tag });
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
        const o = j.p.tab.get(key), nh = { ip: P2P(j.r) ? null : i.me, rif: j.r };
        if (!o || m < o.m) { if (o?.own) continue; j.p.tab.set(key, { d: r.d, l: r.l, m, nh: [nh], tag: r.tag }); ch = true; }
        else if (m === o.m && !o.own && !o.nh.some(x => x.ip === nh.ip && x.rif === nh.rif)) { o.nh.push(nh); ch = true; }
      }
    }
  }
  for (const p of procs) { const pf = get(p.node, 'preference')?.v ?? 100; p.routes = [...p.tab.values()].filter(r => !r.own).map(r => ({ d: r.d, l: r.l, proto: kind, pref: pf, cost: r.m, pid: p.pid, tag: r.tag, nh: r.nh })); }
  net[kind + 'Procs'] = procs;
  return procs;
}

// ------------------------------------------------------------------ BGP-4 (IPv4 unicast)
export function bgpPeers(n) {
  const out = new Map(), grp = new Map(), af = n.s['af4 1'];
  for (const g of list(n, 'group ')) grp.set(g.g, { type: g.type });
  const o = k => (typeof k === 'number' ? (out.get(k) || out.set(k, { ip: k }).get(k)) : (grp.get(k) || grp.set(k, {}).get(k)));
  for (const x of list(n, 'peer ')) Object.assign(o(x.k), x.set || {});
  for (const x of list(af, 'peer ')) { const t = o(x.k); if (x.pol) (t[x.pol] ??= {}), t[x.pol] = { ...t[x.pol], ...x.val }; else Object.assign(t, x.set || {}); }
  for (const p of out.values()) { const g = p.group && grp.get(p.group); if (g) for (const [k, v] of Object.entries(g)) if (p[k] === undefined) p[k] = v; if (g && p.as === undefined && g.type === 'internal') p.as = 'self'; }
  return out;
}
export function bgp(net) {
  const sp = [];
  for (const d of net.devices) {
    d.bgp = null; if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    const n = kids(d.cfg, 'bgp')[0]; if (!n) continue; const as = +n.id;
    const b = { d, node: n, af: n.s['af4 1'], as, rid: get(n, 'router-id')?.ip || routerId(d), peers: bgpPeers(n), sess: new Map(), best: new Map(), all: new Map() };
    for (const p of b.peers.values()) if (p.as === 'self') p.as = as;
    d.bgp = b; sp.push(b);
  }
  const srcOf = (b, p) => { if (!p.ci) return undefined; const r = b.d.ifs.get(p.ci); return r?.up ? r.ip[0]?.a : null; };
  for (const b of sp) for (const p of b.peers.values()) {
    const s = { p, st: 'Idle', q: null }; b.sess.set(p.ip, s);
    if (p.as === undefined) { s.why = 'as'; continue; } if (p.ignore) { s.why = 'ignore'; s.st = 'Idle(Admin)'; continue; }
    const src = srcOf(b, p); if (src === null) { s.why = 'ci'; continue; }
    const rt = lookup(b.d, p.ip); if (!rt || rt.l === 0 && p.as !== b.as) { s.why = 'noroute'; continue; }
    if (p.as !== b.as && !p.hop && rt.proto !== 'direct') { s.why = 'ebgp-hop'; continue; }
    s.st = 'Connect'; const o = net.owner(p.ip); if (!o) { s.why = 'nobody'; continue; }
    if (!o.bgp) { s.st = 'Active'; s.why = 'nobgp'; continue; }
    if (o.bgp.as !== p.as) { s.st = 'Active'; s.why = 'as-mismatch'; continue; }
    const t = connect(net, b.d, p.ip, 179, { src }); if (!t.ok) { s.st = 'Connect'; s.why = 'path'; continue; }
    s.local = t.src; const q = o.bgp.peers.get(t.src); if (!q || q.as !== b.as) { s.st = 'Active'; s.why = 'not-configured'; continue; }
    const os = srcOf(o.bgp, q); if (os === null || (os !== undefined && os !== p.ip)) { s.st = 'Active'; s.why = 'source'; continue; }
    if (q.ignore) { s.st = 'Active'; s.why = 'ignore'; continue; }
    if (q.as !== o.bgp.as && !q.hop && lookup(o, t.src)?.proto !== 'direct') { s.st = 'Active'; s.why = 'ebgp-hop'; continue; }
    if ((p.pw ?? null) !== (q.pw ?? null)) { s.st = 'Connect'; s.why = 'password'; continue; }
    if (o.bgp.rid === b.rid) { s.st = 'Idle'; s.why = 'rid'; continue; }
    s.q = o.bgp; s.back = q; s.st = 'Established';
  }
  for (const b of sp) for (const s of b.sess.values()) if (s.q && s.q.sess.get(s.local)?.st !== 'Established') { s.st = 'Active'; s.q = null; s.why ??= 'peer-side'; }
  const en = (b, p) => p.enable !== false && !(has(b.node, 'undo default ipv4-unicast') && !p.enable);
  // locally originated
  for (const b of sp) {
    b.loc = new Map(); const act = (b.d.act || []).filter(r => typeof r.d === 'number' && r.proto !== 'bgp');
    const mk = (r, x) => ({ d: r.d, l: r.l, path: [], origin: 'i', lp: 100, med: r.cost || 0, comm: [], pv: 0, local: true, nha: 0, orid: b.rid, cl: [], ...x });
    for (const w of list(b.af, 'network ')) { const r = act.find(x => x.d === w.d && x.l === w.l); if (r) { const o = w.rp ? policy(b.d, w.rp, mk(r, {})) : mk(r, {}); if (o) b.loc.set(rkey(r), { ...o, how: 'network' }); } }
    for (const x of imports(b.d, b.af || b.node, 4, 'bgp', 0)) if (!b.loc.has(rkey(x)) && (x.l > 0 || has(b.af, 'default-route imported'))) b.loc.set(rkey(x), mk({ ...x, cost: x.cost ?? x.ocost }, { origin: '?', lp: x.lp ?? 100, comm: x.comm || [], how: 'import' }));
  }
  const igp = (d, a) => { const r = lookup(d, a); return r && !(r.proto === 'bgp' && r.pick?.ip === a) ? r : null; };
  const defLp = b => get(b.af, 'default local-preference')?.v ?? 100;
  const cmp = (b, x, y) => (y.pv || 0) - (x.pv || 0) || y.lp - x.lp || (y.local ? 1 : 0) - (x.local ? 1 : 0) || x.path.length - y.path.length || 'ie?'.indexOf(x.origin) - 'ie?'.indexOf(y.origin)
    || ((x.path[0] === y.path[0] || has(b.af, 'compare-different-as-med')) ? (x.med || 0) - (y.med || 0) : 0) || (x.ibgp ? 1 : 0) - (y.ibgp ? 1 : 0) || (x.igp || 0) - (y.igp || 0) || x.cl.length - y.cl.length || x.orid - y.orid || x.peer - y.peer;
  function exportTo(b, s, r) {                                                  // what b tells the peer of session s
    const p = s.p, ib = p.as === b.as; if (!en(b, p) || !en(s.q, s.back)) return null;
    if (r.from === s.q && !r.local) return null;
    if (ib && r.ibgp && !r.local) { const rc = p.rr, fc = r.rc; if (!rc && !fc) return null; }
    if (r.comm.includes('no-advertise') || (!ib && r.comm.includes('no-export')) || r.sup) return null;
    let o = { ...r, comm: [...r.comm], cl: [...r.cl] };
    if (ib) { if (!r.local && r.ibgp) { o.cl = [b.rid, ...r.cl]; o.nha = r.nha; } else if (r.local || p.nhl) o.nha = s.local; else o.nha = r.nha; if (p.nhl && !r.ibgp) o.nha = s.local; o.lp = r.lp; }
    else { o.path = [b.as, ...(p.pubas ? r.path.filter(a => a < 64512 || a > 65534) : r.path)]; o.nha = s.local; o.lp = undefined; o.med = r.local || r.setmed ? r.med : 0; o.cl = []; }
    for (const f of Object.values(p.exp || {})) { if (f.rp) { const m0 = o.med; o = policy(b.d, f.rp, { ...o, cost: o.med }); if (!o) return null; if (o.med === undefined) o.med = m0; } else if (!filterOut(b.d, f, o)) return null; }
    if (get(b.af, 'filter-policy export') && !filterOut(b.d, get(b.af, 'filter-policy export'), o)) return null;
    if (!p.sendc) o.comm = [];
    return o;
  }
  function importFrom(b, s, r) {
    const p = s.back === undefined ? null : b.peers.get(s.p.ip); void p; const me = s.p, ib = me.as === b.as;
    if (!ib && r.path.filter(a => a === b.as).length > (me.asloop ?? 0)) return null;
    if (r.cl.includes(b.rid) || r.orid === b.rid) return null;
    let o = { ...r, best: false, sup: false, valid: false, local: false, how: null, ibgp: ib, from: s.q, peer: s.p.ip, rc: !!me.rr, pv: me.pv ?? 0, lp: ib ? r.lp ?? 100 : defLp(b), orid: ib && r.cl.length ? r.orid : s.q.rid, setmed: false };
    for (const f of Object.values(me.imp || {})) { if (f.rp) { o = policy(b.d, f.rp, { ...o, cost: o.med }); if (!o) return null; } else if (!filterOut(b.d, f, o)) return null; }
    if (get(b.af, 'filter-policy import') && !filterOut(b.d, get(b.af, 'filter-policy import'), o)) return null;
    const g = igp(b.d, o.nha); o.valid = !!g && !b.d.own.has(o.nha); o.igp = g?.cost ?? 0;
    return o;
  }
  for (let k = 0; k < 40; k++) {
    let ch = false;
    for (const b of sp) {
      const all = new Map(), add = r => { const x = rkey(r); (all.get(x) || all.set(x, []).get(x)).push(r); };
      for (const r of b.loc.values()) add({ ...r, valid: true });
      for (const s of b.sess.values()) {
        if (s.st !== 'Established') continue; const back = s.q.sess.get(s.local);
        for (const r of s.q.best.values()) { const e = exportTo(s.q, back, r); const o = e && importFrom(b, s, e); if (o) add(o); }
        if (back.p.dfl) { const o = importFrom(b, s, { d: 0, l: 0, path: s.p.as === b.as ? [] : [s.q.as], origin: 'i', lp: 100, med: 0, comm: [], cl: [], orid: s.q.rid, nha: s.p.ip }); if (o) add(o); }
      }
      for (const g of list(b.af, 'aggregate ')) {
        const sub = [...all.values()].flat().filter(r => r.valid && r.l > g.l && same4(r.d, g.d, g.l) && !r.agg); if (!sub.length) continue;
        add({ d: g.d, l: g.l, path: g.set ? [...new Set(sub.flatMap(r => r.path))] : [], origin: 'i', lp: 100, med: 0, comm: [], pv: 0, local: true, how: 'aggregate', agg: true, nha: 0, orid: b.rid, cl: [], valid: true });
        if (g.sup) for (const r of sub) r.sup = true;
      }
      const best = new Map();
      for (const [x, l] of all) { const v = l.filter(r => r.valid); if (v.length) { v.sort((p, q) => cmp(b, p, q)); v[0].best = true; best.set(x, v[0]); } }
      const sig = m => [...m].map(([x, r]) => x + r.nha + r.path + r.lp + r.med + r.comm + r.sup + r.peer).sort().join(';');
      if (sig(best) !== sig(b.best)) ch = true;
      b.best = best; b.all = all;
    }
    if (!ch) break;
  }
  for (const b of sp) {
    const pf = get(b.af, 'preference'), mx = get(b.af, 'maximum load-balancing')?.v ?? 1; b.routes = [];
    for (const [x, r] of b.best) {
      if (r.local) { if (r.agg) b.routes.push({ d: r.d, l: r.l, proto: 'bgp', pref: pf?.l ?? 255, cost: 0, nh: [{ ip: null, rif: b.d.ifs.get('NULL0') }], ebgp: false, path: [] }); continue; }
      const eq = mx > 1 ? b.all.get(x).filter(o => o.valid && !o.local && o.lp === r.lp && o.path.length === r.path.length && !!o.ibgp === !!r.ibgp && o.origin === r.origin && (o.med || 0) === (r.med || 0) && (o.igp || 0) === (r.igp || 0)).slice(0, mx) : [r];
      const nh = []; for (const o of eq) { const g = igp(b.d, o.nha); if (g) for (const h of g.nh) nh.push({ ip: g.proto === 'direct' ? o.nha : h.ip ?? o.nha, rif: h.rif }); }
      if (nh.length) b.routes.push({ d: r.d, l: r.l, proto: 'bgp', pref: r.pref ?? (r.ibgp ? pf?.i ?? 255 : pf?.e ?? 255), cost: r.med || 0, nh: uniqNh(nh), ebgp: !r.ibgp, relay: r.ibgp, path: r.path, nha: r.nha });
    }
  }
  net.bgpProcs = sp;
  return sp;
}
export { PREF, bcast4, mask4, isLinkLocal, str4 };
