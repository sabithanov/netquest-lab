// Load on the network. A generator on a PC or a server is a steady stream; policing, shaping, queues and the speed of the
// ports decide how much of it arrives. All rates are in kbit/s.
import { get, has, kids, list } from './config.js';
import { SPEED } from './catalog.js';
import { peer, rifOf, flood } from './l2.js';
import { send, acl, mqcFind, newId, zoneOf, polMatch } from './l3.js';
import { nums } from './guard.js';
import { flowSeen } from './mgmt.js';

const K = t => { const m = /(\d+)/.exec(t ?? ''); return m ? +m[1] : undefined; }, word = (t, w) => { const m = new RegExp(`(?:^|\\s)${w} (\\d+)`).exec(t || ''); return m ? +m[1] : undefined; };
export const speedOf = p => { const q = peer(p), c = x => { const n = x.dev.cfg?.s['if ' + x.name], v = +get(n, 'speed')?.v; return Math.min(SPEED[x.t] ?? 1000, v || Infinity); }; return 1000 * Math.min(c(p), q ? c(q) : Infinity); };
const nodesOf = p => { const r = rifOf(p), n = p.dev.cfg?.s['if ' + p.name]; return [...new Set([n, r?.node].filter(Boolean))]; }, bcast = f => f.dst === 0xffffffff, pps = (kb, size) => kb * 1000 / 8 / size;
const hits = (d, x, p) => { const m = /acl (?:name )?(\S+)/.exec(x.x || ''); return !m || acl(d, m[1], p) === 'permit'; };

// ------------------------------------------------------------------ who limits a flow at a port
function policers(net, port, dir, p, f, v) {                                       // [{ id, lim, why }]
  const d = port.dev, o = []; if (!d.cfg) return o; const pk = { ...p, vlan: v }; for (const n of nodesOf(port)) {
    const c = get(n, 'qos car ' + dir); if (c && (!c.acl || acl(d, c.acl, pk) === 'permit')) { const g = c.name ? get(d.cfg, 'qos car ' + c.name) : c; if (g?.cir) o.push({ id: `car|${n.id}|${dir}`, lim: Math.max(g.cir, g.pir || 0), why: 'qos car' }); }
    if (dir === 'inbound') { const l = get(n, 'qos lr inbound'); if (l) o.push({ id: `lr|${n.id}|in`, lim: l.cir, why: 'qos lr' }); if (bcast(f)) { const b = get(n, 'broadcast-suppression'); if (b) o.push({ id: `bs|${n.id}`, lim: b.cir ?? (b.pps !== undefined ? b.pps * f.size * 8 / 1000 : speedOf(port) * b.v / 100), why: 'broadcast-suppression' }); } }
    for (const [node, sc] of [[n, n.id], [d.cfg, 'global']]) for (const x of list(node, `traffic-limit ${dir} `)) if (hits(d, x, pk)) o.push({ id: `tl|${sc}|${dir}|${x.x}`, lim: Math.max(word(x.x, 'cir') || 0, word(x.x, 'pir') || 0), why: 'traffic-limit' });
    const t = get(n, 'traffic-policy ' + dir), m = t && mqcFind(d, t.name, { ...pk, iif: port.name }); car(m, t, `${n.id}|${dir}`);
  }
  if (dir === 'outbound' && d.m.fw && d.cfg.s['bwpolicy 1'] && f.S) { const i = f.S.findIndex(s => s.a === port), rf = x => d.ifs.get(x.name), zi = i > 0 ? zoneOf(d, rf(f.S[i - 1].b)) : 'local'; for (const n of kids(d.cfg.s['bwpolicy 1'], 'bwrule')) if (polMatch(d, n, zi, zoneOf(d, rf(port)), p, i > 0 ? rf(f.S[i - 1].b) : null, rf(port))) { const b = get(d.cfg.s['bwpolicy 1'].s['bwprof ' + get(n, 'action')?.x], 'bandwidth maximum-bandwidth'); if (b) o.push({ id: `bw|${n.id}${b['per-ip'] ? '|' + p.src : ''}`, lim: b.v, why: 'traffic-policy ' + n.id }); break; } }
  const vt = v && get(d.cfg.s['vlan ' + v], 'traffic-policy ' + dir), gt = get(d.cfg, 'traffic-policy global ' + dir); for (const [t, sc] of [[vt, 'vlan ' + v], [gt, 'global']]) if (t) car(mqcFind(d, t.name, pk), t, `${sc}|${dir}`);
  function car(m, t, sc) { const c = m && get(m.be, 'car'); if (c) o.push({ id: `${sc}|${t.name}|${m.c}`, lim: Math.max(c.v, word(c.x, 'pir') || 0), why: 'car', mq: true }); } return o;
}
// the queue of a packet: remark, trust and the maps, then the priority of the port
export const lpOf = (d, inPort, p) => {
  const n = inPort && d.cfg?.s['if ' + inPort.name], m = n && get(n, 'traffic-policy inbound') && mqcFind(d, get(n, 'traffic-policy inbound').name, { ...p, iif: inPort.name }), r = m && get(m.be, 'remark local-precedence'); if (r) return r.lp; for (const x of [...list(n, 'traffic-remark inbound '), ...list(d.cfg, 'traffic-remark inbound ')]) if (/local-precedence/.test(x.x) && hits(d, x, p)) return NM(/local-precedence (\S+)/.exec(x.x)[1]);
  const ds = p.dscp ?? 0, map = list(d.cfg.s['maptbl dscp-lp'], 'input ').find(x => ds >= x.a && ds <= (x.b ?? x.a)), up = get(n, 'trust upstream'), dom = up && d.cfg.s['dsdom ' + (up.n ?? up.v)], dm = dom && list(dom, 'map ip-dscp-inbound ').map(x => /^(\d+)(?: to (\d+))? phb (\S+)/.exec(x.x)).find(x => x && ds >= +x[1] && ds <= +(x[2] ?? x[1])); if (dm) return NM(dm[3]);
  if (map) return map.c & 7; if (d.kind === 'router' || has(n, 'trust') && get(n, 'trust')?.dscp || up) return ds >> 3; return get(n, 'port priority')?.x ?? 0;
};
export const NM = w => (/^\d$/.test(w) ? +w : { be: 0, af1: 1, af2: 2, af3: 3, af4: 4, ef: 5, cs6: 6, cs7: 7 }[w] ?? 0);

// ------------------------------------------------------------------ queues of a port: for q0..q7 the mode, the weight and a ceiling
export function schedOf(port) {
  const d = port.dev, Q = Array.from({ length: 8 }, () => ({ mode: 'pq', w: 1, cap: Infinity })); if (!d.cfg) return Q; const L = []; for (const n of nodesOf(port)) { const pr = get(n, 'qos queue-profile'), sp = get(n, 'qos schedule-profile'); for (const x of [pr && d.cfg.s['qprof ' + pr.n], sp && d.cfg.s['sprof ' + sp.n], n]) if (x) L.push(x); }
  for (const n of L) for (const e of Object.values(n.e).sort((a, b) => a.n - b.n)) for (const t of [e.t].flat()) {
    let m = /^(?:schedule|qos) ((?:(?:pq|wrr|drr|wfq)\b[^a-z]*(?:to[^a-z]*)*)+)$/.exec(t); if (m) for (const g of m[1].matchAll(/(pq|wrr|drr|wfq)((?:\s+(?:\d+|to))*)/g)) for (const q of g[2].trim() ? nums(g[2]) : [0, 1, 2, 3, 4, 5, 6, 7]) if (Q[q]) Q[q].mode = g[1] === 'pq' ? 'pq' : 'w';
    if ((m = /^(?:qos )?queue (\d)(?: to (\d))? (?:(?:wrr|drr|wfq) )?weight (\d+)/.exec(t))) for (let q = +m[1]; q <= +(m[2] ?? m[1]); q++) Q[q].w = +m[3] || 1; if ((m = /^(?:qos )?queue (\d)(?: to (\d))? (?:gts|shaping) cir (\d+)(?:.* pir (\d+))?/.exec(t))) for (let q = +m[1]; q <= +(m[2] ?? m[1]); q++) Q[q].cap = Math.max(+m[3], +(m[4] ?? 0));
  } return Q;
}
// share a capacity among demands: [{ need, w }] -> grants (weighted max-min)
export function share(list_, cap) { const g = list_.map(() => 0); let left = cap, open = list_.map((x, i) => i).filter(i => list_[i].need > 1e-9); while (open.length && left > 1e-9) { const W = open.reduce((s, i) => s + (list_[i].w || 1), 0), done = open.filter(i => list_[i].need - g[i] <= left * (list_[i].w || 1) / W + 1e-9); if (!done.length) { for (const i of open) g[i] += left * (list_[i].w || 1) / W; break; } for (const i of done) { left -= list_[i].need - g[i]; g[i] = list_[i].need; } open = open.filter(i => !done.includes(i)); } return g; }

// ------------------------------------------------------------------ the whole network
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
export function load(net) {
  settle(net); const Q = net.qos = { flows: [], in: new Map(), out: new Map(), pol: new Map(), qs: new Map(), t: net.now() }, F = []; let again = false;
  for (const h of net.devices) if (h.kind === 'host' && net.running(h)) for (const g of h.host.gen || []) if (g.on && g.kbps > 0) {
    const f = { h, ...g, size: g.size || 1000, dscp: g.dscp || 0, proto: g.proto || 'udp', port: g.port || 5001, drops: [] }; Q.flows.push(f); const nic = h.ifs?.get(h.ports[0].name); if (!nic?.up) { f.why = 'down'; f.got = 0; continue; }
    if (bcast(f)) { again = broadcast(net, nic, f, Q) || again; continue; } const r = send(net, h, { dst: f.dst, proto: f.proto, sp: 40000 + (F.length % 100), dp: f.port, ttl: 128, dscp: f.dscp }); f.to = r.dev; f.r = r; if (!r.ok) { f.why = r.why; f.by = r.by; f.got = 0; f.at = r.dev; continue; } f.S = r.trail.filter(t => t.port?.link).map(t => ({ a: t.port, b: peer(t.port), v: t.v, q: t.q || r.p, r: 0 })); F.push(f);
  }
  for (const f of F) { const u = f.h.assoc?.v?.tr?.up; f.in = u ? Math.min(u, f.kbps) : f.kbps; if (f.in < f.kbps) f.drops.push({ dev: f.h.assoc.ap, port: 'Wi-Fi', why: 'rate-limit client up', kbps: f.kbps - f.in }); f.S.forEach(s => { s.r = f.in; }); } let last = null;
  for (let k = 0; k < 12; k++) { const pol = new Map(), out = new Map(); for (const f of F) f.S.forEach((s, i) => { (out.get(s.a) || out.set(s.a, []).get(s.a)).push({ f, i, s }); });
    const lim = new Map();                                                          // the share that passes a limiter
    const cut = (l, key) => { for (const x of l) for (const p of x[key]) { const g = lim.get(p.gid) || lim.set(p.gid, { p, sum: 0 }).get(p.gid); g.sum += x.r; } }; void cut; let sig = '';
    for (const [port, l] of out) {
      const E = l.map(x => ({ ...x, r: x.s.r, P: x.s.P ??= policers(net, x.s.a, 'outbound', x.s.q, x.f, x.s.v).map(p => ({ ...p, gid: port.dev.id + '|' + p.id })) })); for (const g of new Map(E.flatMap(x => x.P.map(p => [p.gid, p]))).values()) { const mine = E.filter(x => x.P.some(p => p.gid === g.gid)), sum = mine.reduce((s, x) => s + x.r, 0), k1 = sum > g.lim ? g.lim / sum : 1; pol.set(g.gid, { d: port.dev, id: g.id, pass: Math.min(sum, g.lim), drop: sum - Math.min(sum, g.lim) }); for (const x of mine) { if (k1 < 1) x.why = g.why; x.r *= k1; } }
      const d = port.dev, n = d.cfg?.s['if ' + port.name], R = rifOf(port), lr = [n, R?.node].map(q => q && get(q, 'qos lr outbound')).find(Boolean), gts = [n, R?.node].map(q => q && get(q, 'qos gts')).find(Boolean), C = Math.min(speedOf(port), lr?.cir ?? Infinity, gts && !gts.acl ? gts.cir : Infinity), wy = C === lr?.cir ? 'qos lr' : C === gts?.cir ? 'qos gts' : 'speed', cb = [n, R?.node].map(q => q && get(q, 'traffic-policy outbound')).find(Boolean);
      for (const x of E) { const m = cb && mqcFind(d, cb.name, x.s.q), b = m && get(m.be, 'gts'), qu = m && get(m.be, 'queue'); x.lp = d.cfg ? lpOf(d, x.i ? x.f.S[x.i - 1].b : null, x.s.q) : 0; x.cls = qu ? { id: m.c, ...qu } : null; if (b && x.r > b.v) { x.why = 'gts'; x.r = b.v; } }
      if (E.some(x => x.cls)) {                                                    // class queues: EF first, AF have a guarantee, the rest shares what is left
        const G = new Map(); for (const x of E) { const id = x.cls?.id ?? '-'; (G.get(id) || G.set(id, { id, c: x.cls, l: [], need: 0 }).get(id)).l.push(x); G.get(id).need += x.r; } const A = [...G.values()], bw = c => (c.pct ? C * c.pct / 100 : c.bw || 0); let left = C; for (const g of A.filter(q => q.c?.t === 'ef' || q.c?.t === 'llq')) { g.g = Math.min(g.need, bw(g.c), left); left -= g.g; } const af = A.filter(q => q.c?.t === 'af'); for (const g of af) { g.g = Math.min(g.need, bw(g.c), left); left -= g.g; } const rest = A.filter(q => q.c?.t !== 'ef' && q.c?.t !== 'llq'), z = share(rest.map(g => ({ need: g.need - (g.g || 0), w: g.c?.t === 'af' ? Math.max(1, bw(g.c)) : Math.max(1, C / 10) })), left); rest.forEach((g, i) => { g.g = (g.g || 0) + z[i]; });
        for (const g of A) { const k1 = g.need ? Math.min(1, g.g / g.need) : 1; Q.qs.set(port, { ...(k ? Q.qs.get(port) : {}), [g.id]: { pass: g.g, drop: g.need - g.g, cls: true } }); for (const x of g.l) { if (k1 < 1 - 1e-9) x.why = 'queue'; x.r *= k1; } }
      } else { const S = schedOf(port), D = Array.from({ length: 8 }, (_, q) => ({ q, l: E.filter(x => x.lp === q), need: 0 })); for (const g of D) { const s0 = g.l.reduce((s, x) => s + x.r, 0); g.raw = s0; g.need = Math.min(s0, S[g.q].cap); } let left = C; for (const g of [...D].reverse()) if (S[g.q].mode === 'pq') { g.g = Math.min(g.need, left); left -= g.g; } const W = D.filter(g => S[g.q].mode !== 'pq'), z = share(W.map(g => ({ need: g.need, w: S[g.q].w })), left); W.forEach((g, i) => { g.g = z[i]; }); const st = {}; for (const g of D) if (g.raw) { const k1 = g.g / g.raw; st[g.q] = { pass: g.g, drop: g.raw - g.g }; for (const x of g.l) { if (k1 < 1 - 1e-9) x.why = g.need < g.raw - 1e-9 && g.g >= g.need - 1e-9 ? 'queue shaping' : wy; x.r *= k1; } } Q.qs.set(port, st); }
      for (const x of E) { x.s.o = x.r; x.s.why = x.why; x.s.wdev = port; }
    }
    const into = new Map(); for (const f of F) f.S.forEach((s, i) => { (into.get(s.b) || into.set(s.b, []).get(s.b)).push({ f, i, s, r: s.o }); });
    for (const [port, l] of into) { for (const x of l) x.P = x.s.PI ??= policers(net, port, 'inbound', x.s.q, x.f, x.s.v).map(p => ({ ...p, gid: port.dev.id + '|' + p.id })); for (const g of new Map(l.flatMap(x => x.P.map(p => [p.gid, p]))).values()) { const mine = l.filter(x => x.P.some(p => p.gid === g.gid)), sum = mine.reduce((s, x) => s + x.r, 0), k1 = sum > g.lim ? g.lim / sum : 1; pol.set(g.gid, { d: port.dev, id: g.id, pass: Math.min(sum, g.lim), drop: sum - Math.min(sum, g.lim) }); for (const x of mine) { if (k1 < 1) x.s.whyI = g.why; x.r *= k1; } } for (const x of l) { x.s.e = x.r; if (x.f.S[x.i + 1]) x.f.S[x.i + 1].r = x.r; sig += Math.round(x.r) + ','; } }
    Q.pol = pol; if (sig === last) break; last = sig;
  }
  for (const f of F) { f.got = f.S.length ? f.S.at(-1).e : f.in; { const dn = f.to?.assoc?.v?.tr?.down; if (dn && f.got > dn) { f.drops.push({ dev: f.to.assoc.ap, port: 'Wi-Fi', why: 'rate-limit client down', kbps: f.got - dn }); f.got = dn; } } for (const s of f.S) { if (s.r - s.o > .5) f.drops.push({ dev: s.a.dev, port: s.a.name, why: s.why || 'speed', kbps: s.r - s.o }); if (s.o - s.e > .5) f.drops.push({ dev: s.b.dev, port: s.b.name, why: s.whyI || 'car', kbps: s.o - s.e }); add(Q.out, s.a, s.o); add(Q.in, s.b, s.o); } }
  return again;
}
// a broadcast stream goes everywhere; suppression and storm control act where it comes in
function broadcast(net, nic, f, Q) {
  const f0 = flood(net, nic), memo = new Map(); let again = false; f.got = 0; f.n = f0.recv.length; const enter = (port, r) => { if (memo.has(port)) return memo.get(port); const d = port.dev; let q = r; for (const g of policers(net, port, 'inbound', { src: nic.ip[0]?.a ?? 0, dst: f.dst, proto: f.proto }, f)) { const x = Math.min(q, g.lim); Q.pol.set(d.id + '|' + g.id, { d, id: g.id, pass: x, drop: q - x }); if (q - x > .5) f.drops.push({ dev: d, port: port.name, why: g.why, kbps: q - x }); q = x; }
    for (const n of nodesOf(port)) { const s = get(n, 'storm-control broadcast'), a = get(n, 'storm-control action'), now = s && (s.percent ? r / speedOf(port) * 100 : s.kbps || s.cir ? r : pps(r, f.size)); if (s && a && now > s.b) { if (a.block) { (d.rt.sc ??= {})[n.id] = 'block'; if (q > .5) f.drops.push({ dev: d, port: port.name, why: 'storm-control', kbps: q }); q = 0; } else if (!d.rt.err[port.name]) { d.rt.err[port.name] = 'storm-control'; net.log(d, 'SECE', 4, 'STORMCTRL_BC_ERRDOWN', `Interface ${port.name} is shut down: the rate of broadcast packets exceeded the threshold.`); net.dirty = true; again = true; } } else if (s) delete d.rt.sc?.[n.id]; } memo.set(port, q); return q; };
  const seen = new Set(), wire = (a, r) => { if (seen.has(a)) return; seen.add(a); add(Q.out, a, r); add(Q.in, peer(a), r); }, first = nic.port; for (const x of f0.recv) { let r = Math.min(f.kbps, speedOf(first)); wire(first, r); const st = []; for (let s = x.step; s; s = s.prev) st.unshift(s); for (const s of st) { if (s.inP) r = enter(s.inP, r); if (s.outP) { r = Math.min(r, speedOf(s.outP)); wire(s.outP, r); } } if (x.port?.dev.cfg) r = enter(x.port, r); f.got = Math.max(f.got, r); } return again;
}
// the counters grow with time
export function settle(net) {
  const Q = net.qos, now = net.now(); if (!Q) return; const dt = Math.max(0, now - Q.t); Q.t = now; if (!dt || !Q.flows.length) return; const inc = (p, k, kb) => { const c = p.ct ??= { in: 0, out: 0, inb: 0, outb: 0 }, b = kb * 125 * dt; c[k + 'b'] += Math.round(b); c[k] += Math.round(b / 1000); }; for (const [p, r] of Q.out) inc(p, 'out', r); for (const [p, r] of Q.in) inc(p, 'in', r); for (const f of Q.flows) for (const s of f.S || []) if (s.b.dev.cfg && s.e > 0) flowSeen(s.b.dev, s.b, 'inbound', s.q, Math.round(s.e * 125 * dt / f.size), Math.round(s.e * 125 * dt));
  for (const x of Q.pol.values()) { const c = (x.d.rt.pol ??= {})[x.id] ??= { pass: 0, drop: 0 }; c.pass += x.pass * 125 * dt; c.drop += x.drop * 125 * dt; } for (const [p, s] of Q.qs) for (const [q, x] of Object.entries(s)) { const c = (p.qc ??= {})[q] ??= { pass: 0, drop: 0 }; c.pass += x.pass * 125 * dt; c.drop += x.drop * 125 * dt; }
}
export const rates = (net, p) => ({ in: Math.round((net.qos?.in.get(p) || 0) * 1000), out: Math.round((net.qos?.out.get(p) || 0) * 1000) });
export const hasLoad = net => net.devices.some(h => h.host?.gen?.some(g => g.on)); void kids; void newId; void K;
