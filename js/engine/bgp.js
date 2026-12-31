// BGP: one speaker per device and per VPN instance. Address families: IPv4 unicast, IPv6 unicast, VPNv4 (L3VPN). Converged state.
import { get, has, kids, list } from './config.js';
import { V4, V6, same4 } from './ip.js';
import { lookup, connect } from './l3.js';
import { policy, filterOut, imports, routerId, actOf, rkey, uniqNh, chainOf } from './routing.js';
import { tunnelTo } from './mpls.js';

const num = (a, b) => (a < b ? -1 : a > b ? 1 : 0), is6 = a => typeof a === 'bigint';
// the peers of a view: the lines of the BGP view and those of one address family, groups included
export function bgpPeers(n, af = n.s['af4 1']) {
  const out = new Map(), grp = new Map(), src = af && af !== n ? [n, af] : [n];
  for (const x of src) for (const g of list(x, 'group ')) grp.set(g.g, { type: g.type });
  const o = k => (typeof k !== 'string' ? (out.get(k) || out.set(k, { ip: k }).get(k)) : (grp.get(k) || grp.set(k, {}).get(k)));
  for (const s of src) for (const x of list(s, 'peer ')) { const t = o(x.k); if (x.pol) t[x.pol] = { ...t[x.pol], ...x.val }; else Object.assign(t, x.set || {}); }
  for (const p of out.values()) { const g = p.group && grp.get(p.group); if (g) for (const [k, v] of Object.entries(g)) if (p[k] === undefined) p[k] = v; if (g && p.as === undefined && g.type === 'internal') p.as = 'self'; }
  return out;
}
export const vpnAf = (d, v) => d.cfg.s['vpn ' + v]?.s['vpnaf 4'];
export const rdOf = (d, v) => get(vpnAf(d, v), 'route-distinguisher')?.v ?? get(d.cfg.s['vpn ' + v], 'route-distinguisher')?.v ?? null;
export const rtsOf = (d, v, k) => [...list(vpnAf(d, v), 'vpn-target '), ...list(d.cfg.s['vpn ' + v], 'vpn-target ')].filter(x => x[k]).map(x => x.rt);
export const enabled = (b, p, f) => (f === 'v4' ? p.enable !== false && (!is6(p.ip) || p.enable) && !(has(b.node, 'undo default ipv4-unicast') && !p.enable) : p.enable === true);

// route dampening: a route that comes and goes gets a penalty, above the limit it is not used until the penalty has faded
const dkey = (b, peer, r) => `${b.vpn || ''}|${peer}|${r.d}/${r.l}`;
export function dampSet(af) { const w = (get(af, 'dampening')?.x || '').split(' ').filter(x => /^\d+$/.test(x)).map(Number); return { half: (w[0] ?? 15) * 60, reuse: w[1] ?? 750, sup: w[2] ?? 2000, top: w[3] ?? 16000 }; }
export function dampen(net) {                                                      // after every convergence; true = something is allowed or forbidden now
  let ch = false; const now = net.now(); for (const d of net.devices) for (const b of d.cfg && d.bgp ? [d.bgp, ...d.bgpv.values()] : []) { if (!has(b.af, 'dampening')) { if (d.rt.damp) { delete d.rt.damp; ch = true; } continue; } const S = d.rt.damp ??= {}, P = dampSet(b.af), here = new Set(); for (const l of b.all.values()) for (const r of l) if (!r.local && !r.ibgp && r.peer !== undefined) here.add(dkey(b, r.peer, r)); for (const k of here) S[k] ??= { pen: 0, t: now, up: true, n: 0 };
    for (const [k, x] of Object.entries(S)) { x.pen *= 2 ** (-(now - x.t) / P.half); x.t = now; const up = here.has(k); if (x.up && !up) { x.pen = Math.min(P.top, x.pen + 1000); x.n++; } x.up = up; const s = x.sup ? x.pen >= P.reuse : x.pen >= P.sup; if (s !== !!x.sup) { x.sup = s; ch = true; } if (!x.up && x.pen < P.reuse / 2) delete S[k]; } } return ch;
}
export function bgp(net) {
  const pubs = [], all = [];
  for (const d of net.devices) {
    d.bgp = null; d.bgpv = new Map(); if (!d.cfg || !net.running(d) || d.kind === 'ap') continue;
    const n = kids(d.cfg, 'bgp')[0]; if (!n) continue; const as = +n.id;
    const mk = (main, af, vpn) => {
      const b = { d, node: main, root: n, af, as, vpn, rid: get(n, 'router-id')?.ip || routerId(d), sess: new Map(), best: new Map(), all: new Map(), loc: new Map(), cid: get(n, 'confederation id')?.v ?? null, cpe: new Set(get(n, 'confederation peer-as')?.l || []) };
      b.peers = bgpPeers(main, af); b.six = { best: new Map(), all: new Map(), loc: new Map(), af: n.s['af6 1'], peers: vpn ? new Map() : bgpPeers(n, n.s['af6 1'] || { e: {}, s: {} }) }; b.vp = vpn ? new Map() : bgpPeers(n, n.s['afvpn4 1'] || { e: {}, s: {} }); b.vt = new Map(); b.vloc = new Map(); b.vall = new Map();
      for (const m of [b.peers, b.six.peers, b.vp]) for (const p of m.values()) { if (p.as === 'self') p.as = as; if (p.kc) p.pw = JSON.stringify(chainOf(d, p.kc)); } all.push(b); return b;
    };
    d.bgp = mk(n, n.s['af4 1'], null); pubs.push(d.bgp); for (const x of kids(n, 'af4vpn')) if (d.cfg.s['vpn ' + x.id]) d.bgpv.set(x.id, mk(x, x, x.id));
  }
  // ---- sessions
  const conf = (a, b) => a.cid !== null && a.cid === b.cid, seenAs = (o, b, q) => q?.fake ?? (conf(o, b) ? o.as : o.cid ?? o.as), kin = (b, p) => (p.as === b.as ? 'i' : b.cid !== null && b.cpe.has(p.as) ? 'c' : 'e');
  const srcOf = (b, p) => { if (!p.ci) return undefined; const r = b.d.ifs.get(p.ci); return r?.up ? (is6(p.ip) ? r.ip6.find(x => !x.ll)?.a : r.ip[0]?.a) : null; };
  for (const b of all) for (const p of b.peers.values()) {
    const s = { p, st: 'Idle', q: null }; b.sess.set(p.ip, s);
    if (p.as === undefined) { s.why = 'as'; continue; } if (p.ignore || has(b.root, 'shutdown')) { s.why = 'ignore'; s.st = 'Idle(Admin)'; continue; }
    const src = srcOf(b, p); if (src === null) { s.why = 'ci'; continue; }
    const rt = lookup(b.d, p.ip, undefined, b.vpn), ext = kin(b, p) !== 'i'; if (!rt || rt.l === 0 && ext) { s.why = 'noroute'; continue; }
    if (ext && !p.hop && rt.proto !== 'direct') { s.why = 'ebgp-hop'; continue; }
    s.st = 'Connect'; const t = connect(net, b.d, p.ip, 179, { src, vpn: b.vpn }); if (!t.ok) { s.why = net.owner(p.ip) ? 'path' : 'nobody'; continue; }
    const rv = t.out?.in?.vpn || null, o = rv ? t.dev.bgpv?.get(rv) : t.dev.bgp; if (!o) { s.st = 'Active'; s.why = 'nobgp'; continue; }
    s.local = t.src; const q = o.peers.get(t.src);
    if (seenAs(o, b, q) !== p.as) { s.st = 'Active'; s.why = 'as-mismatch'; continue; }
    if (!q || q.as !== seenAs(b, o, p)) { s.st = 'Active'; s.why = 'not-configured'; continue; }
    const os = srcOf(o, q); if (os === null || (os !== undefined && os !== p.ip)) { s.st = 'Active'; s.why = 'source'; continue; }
    if (q.ignore || has(o.root, 'shutdown')) { s.st = 'Active'; s.why = 'ignore'; continue; } if (p.mode && p.mode === q.mode) { s.st = 'Active'; s.why = 'mode'; continue; }
    if (kin(o, q) !== 'i' && !q.hop && lookup(o.d, t.src, undefined, o.vpn)?.proto !== 'direct') { s.st = 'Active'; s.why = 'ebgp-hop'; continue; }
    if ((p.pw ?? null) !== (q.pw ?? null)) { s.st = 'Connect'; s.why = 'password'; continue; }
    if (o.rid === b.rid && o.d !== b.d) { s.st = 'Idle'; s.why = 'rid'; continue; }
    s.q = o; s.back = q; s.st = 'Established';
  }
  for (const b of all) for (const s of b.sess.values()) if (s.q && s.q.sess.get(s.local)?.st !== 'Established') { s.st = 'Active'; s.q = null; s.why ??= 'peer-side'; }

  // ---- what is common to every family
  const igp = (b, a) => { const r = lookup(b.d, a, undefined, b.vpn); return r && !(r.proto === 'bgp' && r.pick?.ip === a) ? r : null; };
  const medOf = (af, x) => (x.med ?? (has(af, 'bestroute med-none-as-maximum') ? 4294967295 : 0)) + (has(af, 'bestroute med-plus-igp') ? x.igp || 0 : 0);
  const cmp = (b, af, x, y) => (y.pv || 0) - (x.pv || 0) || y.lp - x.lp || (y.local ? 1 : 0) - (x.local ? 1 : 0) || (has(af, 'bestroute as-path-ignore') ? 0 : x.path.length - y.path.length) || 'ie?'.indexOf(x.origin) - 'ie?'.indexOf(y.origin)
    || ((x.path[0] === y.path[0] || has(af, 'compare-different-as-med')) ? medOf(af, x) - medOf(af, y) : 0) || (x.ibgp ? 1 : 0) - (y.ibgp ? 1 : 0) || (has(af, 'bestroute igp-metric-ignore') ? 0 : (x.igp || 0) - (y.igp || 0)) || x.cl.length - y.cl.length || (x.orid || 0) - (y.orid || 0) || num(x.peer ?? 0, y.peer ?? 0);
  const v6of = (d, a) => { if (is6(a)) return a; const r = d.own.get(a); return r?.ip6.find(x => !x.ll)?.a ?? [...d.ifs.values()].flatMap(q => (q.up ? q.ip6 : [])).find(x => !x.ll)?.a; };
  // what b tells the peer of session s; pf = the peers with the settings of this family
  function exportTo(b, s, r, f, af, pf, qf) {
    const p = pf.get(s.p.ip), q = qf.get(s.local); if (!p || !q || !enabled(b, p, f) || !enabled(s.q, q, f)) return null;
    const k = kin(b, s.p); if (r.from === s.q && !r.local) return null;
    if (k === 'i' && r.ibgp && !r.local && !r.vpnimp) { if (!p.rr && !r.rc) return null; if (p.rr && r.rc && (has(af, 'undo reflect between-clients') || has(b.root, 'undo reflect between-clients'))) return null; } if (has(af, 'active-route-advertise') && !r.local && !r.vpnimp && f !== 'vpnv4' && !actOf(b.d, b.vpn).some(q => q.d === r.d && q.l === r.l && q.proto === 'bgp')) return null;
    if (r.comm.includes('no-advertise') || (k === 'e' && r.comm.includes('no-export')) || (k !== 'i' && r.comm.includes('no-export-subconfed')) || r.sup) return null;
    const self = f === 'v6' ? v6of(b.d, s.local) : s.local; let o = { ...r, comm: [...r.comm], cl: [...r.cl], cp: [...(r.cp || [])] };
    if (k !== 'e') {
      if (k === 'i' && !r.local && r.ibgp && !r.vpnimp) o.cl = [get(af, 'reflector cluster-id')?.n ?? b.rid, ...r.cl];
      o.nha = r.local || r.vpnimp || (p.nhl && !(r.ibgp && k === 'i')) ? self : r.nha; if (p.nhl && f === 'vpnv4' && !p.rr) o.nha = self; o.lp = r.lp; if (k === 'c') { o.cp = [b.as, ...o.cp]; o.cl = []; }
    } else {
      const me = s.p.fake ?? b.cid ?? b.as; let path = p.pubas ? r.path.filter(a => a < 64512 || a > 65534) : r.path; if (p.subas) path = path.map(a => (a === s.p.as ? me : a));
      o.path = [me, ...path]; o.cp = []; o.nha = p.nhinv && !r.local ? r.nha : self; o.lp = undefined; o.med = r.local || r.setmed || r.vpnimp ? r.med : 0; o.cl = []; if (b.d.hrp?.st === 'standby' && has(b.d.cfg, 'hrp adjust bgp-cost enable')) o.med = (o.med || 0) + 100;
    }
    for (const x of Object.values(p.exp || {})) { if (x.rp) { const m0 = o.med; o = policy(b.d, x.rp, { ...o, cost: o.med }); if (!o) return null; if (o.med === undefined) o.med = m0; } else if (!filterOut(b.d, x, o)) return null; }
    if (get(af, 'filter-policy export') && !filterOut(b.d, get(af, 'filter-policy export'), o)) return null;
    if (!p.sendc) o.comm = [];
    return o;
  }
  function importFrom(b, s, r, f, af, pf) {
    const me = pf.get(s.p.ip) || s.p, k = kin(b, s.p), own = b.cid ?? b.as;
    if (k === 'e' && r.path.filter(a => a === own).length > (me.asloop ?? 0)) return null; if ((r.cp || []).includes(b.as)) return null;
    if (r.cl.includes(b.rid) || r.orid === b.rid) return null;
    let o = { ...r, best: false, sup: false, valid: false, local: false, vpnimp: false, how: null, ibgp: k === 'i', from: s.q, peer: s.p.ip, rc: !!me.rr, pv: me.pv ?? 0, lp: k === 'e' ? get(af, 'default local-preference')?.v ?? 100 : r.lp ?? 100, orid: k === 'i' && r.cl.length ? r.orid : s.q.rid, setmed: false };
    for (const x of Object.values(me.imp || {})) { if (x.rp) { o = policy(b.d, x.rp, { ...o, cost: o.med }); if (!o) return null; } else if (!filterOut(b.d, x, o)) return null; }
    if (get(af, 'filter-policy import') && !filterOut(b.d, get(af, 'filter-policy import'), o)) return null;
    if (k === 'e' && has(af, 'dampening')) o.damp = !!b.d.rt.damp?.[dkey(b, s.p.ip, r)]?.sup; return o;
  }
  const local = (b, af, v, T) => {                                                // network and import-route
    const act = actOf(b.d, b.vpn).filter(r => is6(r.d) === (v === 6) && r.proto !== 'bgp'); T.loc = new Map();
    const mk = (r, x) => ({ d: r.d, l: r.l, path: [], origin: 'i', lp: get(af, 'default local-preference')?.v ?? 100, med: r.cost || 0, comm: [], pv: 0, local: true, nha: 0, orid: b.rid, cl: [], cp: [], osp: r.proto?.startsWith('ospf') ? 'D' + (get(b.d.cfg.s['ospf ' + r.pid], 'domain-id')?.x?.split(' ')[0] ?? '0.0.0.0') : undefined, ...x });
    for (const w of list(af, 'network ')) { const r = act.find(x => x.d === w.d && x.l === w.l); if (r) { const o = w.rp ? policy(b.d, w.rp, mk(r, {})) : mk(r, {}); if (o) T.loc.set(rkey(r), { ...o, how: 'network' }); } }
    for (const x of imports(b.d, af || b.node, v, 'bgp', 0, b.vpn)) if (!T.loc.has(rkey(x)) && (x.l > 0 || has(af, 'default-route imported'))) T.loc.set(rkey(x), mk({ ...x, cost: x.cost ?? get(af, 'default med')?.v ?? x.ocost }, { origin: '?', lp: x.lp ?? 100, comm: x.comm || [], how: 'import' }));
  };
  const chooseT = (b, af, all2, T) => {
    const best = new Map(); for (const [x, l] of all2) { const v = l.filter(r => r.valid); if (v.length) { v.sort((p, q) => cmp(b, af, p, q)); v[0].best = true; best.set(x, v[0]); } }
    const sig = m => [...m].map(([x, r]) => x + r.nha + r.path + (r.cp || '') + r.lp + r.med + r.comm + r.sup + r.peer + (r.rts || '')).sort().join(';'), ch = sig(best) !== sig(T.best); T.best = best; T.all = all2; return ch;
  };
  const adder = m => r => { const x = rkey(r); (m.get(x) || m.set(x, []).get(x)).push(r); };

  // ---- one unicast family over a set of speakers
  function step(b, v) {
    const f = v === 6 ? 'v6' : 'v4', T = v === 6 ? b.six : b, af = v === 6 ? b.six.af : b.af, F = v === 6 ? V6 : V4, m = new Map(), add = adder(m), pf = T.peers, side = q => (v === 6 ? q.six : q);
    for (const r of T.loc.values()) add({ ...r, valid: true });
    for (const s of b.sess.values()) {
      if (s.st !== 'Established') continue; const back = s.q.sess.get(s.local), Q = side(s.q), qaf = v === 6 ? s.q.six.af : s.q.af; if (v === 6 && (!af || !qaf)) continue;
      const take = e => { const o = e && importFrom(b, s, e, f, af, pf); if (!o) return; const g = o.nha !== undefined ? igp(b, o.nha) : null, own = b.vpn ? b.d.vown.get(b.vpn) : b.d.own; o.valid = !!g && !own?.has(o.nha) && !o.damp; o.igp = g?.cost ?? 0; add(o); };
      for (const r of Q.best.values()) take(exportTo(s.q, back, r, f, qaf, Q.peers, pf));
      const bp = Q.peers.get(s.local); if (bp?.dfl && enabled(s.q, bp, f)) take({ d: v === 6 ? 0n : 0, l: 0, path: kin(b, s.p) === 'i' ? [] : [seenAs(s.q, b, bp)], cp: [], origin: 'i', lp: 100, med: 0, comm: [], cl: [], orid: s.q.rid, nha: v === 6 ? v6of(s.q.d, s.p.ip) : s.p.ip });
    }
    if (b.vpn) for (const r of b.pub.vt.values()) {                               // routes of the VPNv4 table whose route targets this instance imports
      if (!r.rts.some(t => b.irt.includes(t)) || (r.local && r.src.vpn === b.vpn)) continue; let o = { ...r, best: false, local: false, vpnimp: true, ibgp: true, how: null, from: null, pv: 0 };
      const rp = get(vpnAf(b.d, b.vpn), 'import route-policy')?.n; if (rp) { o = policy(b.d, rp, o); if (!o) continue; }
      if (r.local) o.valid = true; else { const t = tunnelTo(net, b.d, r.nha, b.vpn); o.valid = !!t; o.notun = !t; o.igp = lookup(b.d, r.nha)?.cost ?? 0; } add(o);
    }
    for (const g of list(af, 'aggregate ')) {
      const sub = [...m.values()].flat().filter(r => r.valid && r.l > g.l && F.same(r.d, g.d, g.l) && !r.agg); if (!sub.length) continue;
      let a = { d: g.d, l: g.l, path: g.set ? [...new Set(sub.flatMap(r => r.path))] : [], cp: [], origin: 'i', lp: 100, med: 0, comm: [], pv: 0, local: true, how: 'aggregate', agg: true, nha: 0, orid: b.rid, cl: [], valid: true }; if (g.ap) a = { ...a, ...(policy(b.d, g.ap, a) || {}) };
      add(a); if (g.sup) for (const r of sub) r.sup = true; if (g.sp) for (const r of sub) if (policy(b.d, g.sp, r)) r.sup = true;
    }
    return chooseT(b, af, m, T);
  }
  // ---- the VPNv4 table of a PE or a route reflector
  function stepVpn(b) {
    const af = b.root.s['afvpn4 1'], m = new Map(), key = r => r.rd + '|' + rkey(r); b.vloc = new Map();
    const add = r => (m.get(key(r)) || m.set(key(r), []).get(key(r))).push(r);
    for (const V of b.d.bgpv.values()) { if (!V.rd) continue; const rp = get(vpnAf(b.d, V.vpn), 'export route-policy')?.n; for (const r0 of V.best.values()) { if (r0.vpnimp) continue; let r = { ...r0, rd: V.rd, rts: V.ert, local: true, nha: 0, src: { vpn: V.vpn }, valid: true, cl: [], ibgp: false, orid: b.rid }; if (rp) { r = policy(b.d, rp, r); if (!r) continue; } b.vloc.set(key(r), r); add(r); } }
    if (af) for (const s of b.sess.values()) {
      if (s.st !== 'Established' || !s.q.root.s['afvpn4 1'] || s.q.vpn) continue; const back = s.q.sess.get(s.local), p = b.vp.get(s.p.ip);
      const keep = has(af, 'undo policy vpn-target') || p?.rr || [...b.vp.values()].some(x => x.rr);
      for (const r of s.q.vt.values()) {
        const e = exportTo(s.q, back, r, 'vpnv4', s.q.root.s['afvpn4 1'], s.q.vp, b.vp), o = e && importFrom(b, s, e, 'vpnv4', af, b.vp); if (!o) continue;
        if (!keep && !o.rts.some(t => [...b.d.bgpv.values()].some(V => V.irt.includes(t)))) continue; o.valid = !!lookup(b.d, o.nha); add(o);
      }
    }
    const T = { best: b.vt }, ch = chooseT(b, af, m, T); b.vt = T.best; b.vall = T.all; return ch;
  }
  for (const b of all) { local(b, b.af, 4, b); if (b.vpn) { b.pub = b.d.bgp; b.rd = rdOf(b.d, b.vpn); b.irt = rtsOf(b.d, b.vpn, 'imp'); b.ert = rtsOf(b.d, b.vpn, 'exp'); } else if (b.six.af) local(b, b.six.af, 6, b.six); }
  net.lspc = new Map(); const six = pubs.filter(b => b.six.af), vpn = pubs.filter(b => b.d.bgpv.size || b.root.s['afvpn4 1']);
  for (let k = 0; k < 40; k++) { let ch = false; for (const b of all) ch = step(b, 4) || ch; for (const b of vpn) ch = stepVpn(b) || ch; for (const b of six) ch = step(b, 6) || ch; if (!ch) break; }

  // ---- into the routing table
  for (const b of all) {
    b.routes = [];
    for (const v of b.vpn || !b.six.af ? [4] : [4, 6]) {
      const T = v === 6 ? b.six : b, af = v === 6 ? b.six.af : b.af, pf = get(af, 'preference'), mx = get(af, 'maximum load-balancing')?.v ?? 1, vpnn = b.vpn || undefined;
      const lim = /^(\d+)/.exec(get(af, 'routing-table limit')?.x || ''), rpP = get(af, 'preference route-policy'), eib = get(af, 'load-balancing eibgp')?.x, any = has(af, 'load-balancing as-path-ignore'); let left = lim && !/simply-alert/.test(get(af, 'routing-table limit').x) ? +lim[1] : Infinity; for (const [x, r] of T.best) {
        if (!r.local && left-- <= 0) continue;
        if (r.local) { if (r.agg) b.routes.push({ d: r.d, l: r.l, proto: 'bgp', pref: pf?.l ?? 255, cost: 0, nh: [{ ip: null, rif: b.d.ifs.get('NULL0') }], ebgp: false, path: [], vpn: vpnn }); continue; }
        const base = { d: r.d, l: r.l, proto: 'bgp', pref: r.pref ?? (rpP ? policy(b.d, rpP.x, r)?.pref : undefined) ?? (r.ibgp ? pf?.i ?? 255 : pf?.e ?? 255), cost: r.med || 0, ebgp: !r.ibgp, relay: !!r.ibgp, path: r.path, nha: r.nha, vpn: vpnn, osp: r.osp, comm: r.comm, lp: r.lp, orig: r.origin };
        if (r.vpnimp) {
          if (r.orig === undefined && !r.nha) { const o = actOf(b.d, r.src.vpn).find(q => q.d === r.d && q.l === r.l); if (o) b.routes.push({ ...base, nh: o.nh, nha: undefined, leak: r.src.vpn }); continue; }
          const g = lookup(b.d, r.nha); if (g) b.routes.push({ ...base, nh: [{ ip: r.nha, rif: g.pick.rif, lsp: r.nha, key: r.rd + '|' + x }] }); continue;
        }
        const eq = Math.max(mx, eib ?? 1) > 1 ? T.all.get(x).filter(o => o.valid && !o.local && o.lp === r.lp && (any || o.path.length === r.path.length) && (eib || !!o.ibgp === !!r.ibgp) && o.origin === r.origin && (o.med || 0) === (r.med || 0) && (o.igp || 0) === (r.igp || 0)).slice(0, Math.max(mx, eib ?? 1)) : [r], nh = [];
        for (const o of eq) { const g = igp(b, o.nha); if (g) for (const h of g.nh) nh.push({ ip: g.proto === 'direct' ? o.nha : h.ip ?? o.nha, rif: h.rif }); }
        if (nh.length) b.routes.push({ ...base, nh: uniqNh(nh) });
      }
    }
  }
  net.bgpProcs = pubs;
  return all;
}
// a packet of a VPN instance crosses the backbone: from PE to PE, label by label
export function vpnPath(net, d, rt) {
  let cur = d, nha = rt.pick.lsp; const trail = [], k = rt.pick.key, v0 = rt.vpn;
  for (let i = 0; i < 8; i++) {
    const t = tunnelTo(net, cur, nha, i ? null : v0); if (!t) return { why: 'lsp', dev: cur }; trail.push(...t.trail); cur = t.dev;
    const e = cur.bgp?.vloc.get(k) || cur.bgp?.vt.get(k); if (!e) return { why: 'vpnlabel', dev: cur }; if (e.local) return { dev: cur, vpn: e.src.vpn, trail }; nha = e.nha;
  }
  return { why: 'loop', dev: cur };
}
export { same4 };
