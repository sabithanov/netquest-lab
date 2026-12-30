// IP multicast: PIM neighbours, BSR and RP election, IGMP groups, the trees from the sources to the receivers. Converged state.
import { get, has, list } from './config.js';
import { flood, outPort } from './l2.js';
import { lookup, acl, P2P } from './l3.js';
import { hostAddr } from './host.js';

export const isGroup = a => typeof a === 'number' && a >= 0xe0000100 && a < 0xf0000000, ssm = g => (g >>> 24) === 232;
export const pimMode = r => (r.node ? (has(r.node, 'pim sm') ? 'sm' : has(r.node, 'pim dm') ? 'dm' : null) : null);
export const mcOn = d => !!d.cfg && has(d.cfg, 'multicast routing-enable');
const steps = s => { const a = []; for (; s; s = s.prev) a.unshift(s); return a; };
export const segTrail = (r, h) => { const t = [], op = r.kind === 'sub' || r.kind === 'trunk' || r.port ? outPort(r) : null; if (op) t.push({ from: r.dev, port: op }); for (const s of steps(h.step)) if (s.outP) t.push({ from: s.dev, port: s.outP }); return t; };

export function mcast(net) {
  const dev = net.devices.filter(d => d.cfg && d.ifs && net.running(d)); net.flows = []; for (const d of net.devices) d.mc = null;
  const hosts = net.devices.filter(d => d.kind === 'host' && net.running(d) && ((d.host.mg || []).length || d.host.ms?.on)); if (!dev.some(mcOn) && !hosts.length) return;
  const at = new Map();
  for (const d of dev) { d.mc = { on: mcOn(d), ifs: [], groups: new Map(), mr: new Map(), rp: null, bsr: null }; if (!d.mc.on) continue; for (const r of d.ifs.values()) if (r.up && !r.l2 && r.ip.length && pimMode(r)) { const i = { d, r, mode: pimMode(r), pri: get(r.node, 'pim hello-option dr-priority')?.v ?? 1, nbr: [] }; d.mc.ifs.push(i); at.set(r, i); } }
  for (const i of at.values()) if (i.r.kind !== 'loop' && !has(i.r.node, 'pim silent')) for (const h of flood(net, i.r).recv) { const j = at.get(h.rif); if (j && j.d !== i.d && !has(j.r.node, 'pim silent')) i.nbr.push({ j, h }); }
  for (const i of at.values()) i.dr = [i, ...i.nbr.map(n => n.j)].sort((a, b) => b.pri - a.pri || b.r.ip[0].a - a.r.ip[0].a)[0];
  // ---- the bootstrap router of every PIM-SM domain and the rendezvous points it announces
  const seen = new Set(), pimv = d => d.cfg.s['pim 1'];
  for (const d0 of dev) {
    if (!d0.mc.on || seen.has(d0)) continue; const dom = [], q = [d0]; seen.add(d0);
    while (q.length) { const d = q.shift(); dom.push(d); for (const i of d.mc.ifs) if (i.mode === 'sm' && !has(i.r.node, 'pim bsr-boundary')) for (const n of i.nbr) if (n.j.mode === 'sm' && !has(n.j.r.node, 'pim bsr-boundary') && !seen.has(n.j.d)) { seen.add(n.j.d); q.push(n.j.d); } }
    const cand = (key, f) => dom.flatMap(d => { const c = get(pimv(d), key), r = c && d.ifs.get(c.if); return c && r?.up && r.ip.length && pimMode(r) === 'sm' ? [{ d, a: r.ip[0].a, ...f(c) }] : []; });
    const bsr = cand('c-bsr', c => ({ pri: c.pri ?? 0, hash: c.hash ?? 30 })).sort((a, b) => b.pri - a.pri || b.a - a.a)[0] || null, rps = bsr ? cand('c-rp', c => ({ pri: c.pri ?? 0, acl: c.acl })) : [];
    for (const d of dom) { d.mc.bsr = bsr; d.mc.rps = rps.filter(() => d === bsr?.d || !!lookup(d, bsr.a)); d.mc.cb = cand('c-bsr', c => ({ pri: c.pri ?? 0 })).find(x => x.d === d) || null; }
  }
  const okG = (d, id, g) => id === undefined || acl(d, id, { src: g, dst: g, proto: 'ip' }) === 'permit';
  const rpOf = (d, g) => { const st = list(pimv(d), 'static-rp ').filter(x => okG(d, x.acl, g)), pf = st.find(x => x.pref), dy = (d.mc.rps || []).filter(x => okG(x.d, x.acl, g)).sort((a, b) => a.pri - b.pri || b.a - a.a)[0]; return pf ? { a: pf.ip, how: 'static' } : dy ? { a: dy.a, how: 'bsr', pri: dy.pri } : st[0] ? { a: st[0].ip, how: 'static' } : null; };
  net.rpOf = rpOf;
  // ---- one hop towards an address: the RPF interface and the PIM neighbour behind it
  const rpf = (d, a) => {
    const s = list(d.cfg, 'ip rpf-route-static ').find(x => x.l === 0 || ((a ^ x.d) >>> (32 - x.l)) === 0), rt = s && s.nh !== undefined ? { proto: 'direct', pick: { ip: s.nh, rif: lookup(d, s.nh)?.pick?.rif } } : lookup(d, a); if (!rt?.pick?.rif) return { why: 'noroute' };
    const r = rt.pick.rif, i = at.get(r); if (d.own.has(a)) return { self: true, r }; if (rt.proto === 'direct' && rt.pick.ip === null && !P2P(r)) return { r, last: true, why: i ? null : 'pimif' }; if (!i) return { r, why: 'pimif' };
    const nh = rt.pick.ip ?? null, n = i.nbr.find(x => (nh === null || P2P(r) ? true : x.j.r.ip.some(y => y.a === nh) || x.j.r.vips?.has(nh))); return n ? { r, n } : { r, why: 'nonbr' };
  };
  const entry = (d, s, g, mode) => { const k = `${s ?? '*'}|${g}`; let e = d.mc.mr.get(k); if (!e) d.mc.mr.set(k, e = { s, g, mode, iif: null, up: null, oif: new Map(), flag: new Set() }); return e; };
  // join hop by hop; the result is the chain of devices, the first is the receiver's router
  const join = (d0, target, s, g, mode) => {
    let d = d0; const path = [], been = new Set();
    for (;;) {
      if (been.has(d)) return { why: 'loop', d }; been.add(d); const x = rpf(d, target), e = entry(d, s, g, mode); if (x.self) { e.iif = null; e.self = true; return { path, end: d }; } if (x.why) { e.dead = x.why; return { why: x.why, d, port: x.r?.name }; } e.iif = x.r; if (x.last) return { path, end: d };
      e.up = x.n.j.r.ip[0].a; const u = x.n.j.d; if (mode !== x.n.j.mode || at.get(x.r).mode !== mode) return { why: 'mode', d }; const o = entry(u, s, g, mode); o.oif.set(x.n.j.r.name, { r: x.n.j.r, how: mode }); path.push({ d, r: x.r, u, q: x.n.j.r }); d = u;
    }
  };
  // ---- who listens
  const last = [];
  for (const h of hosts) for (const m of h.host.mg || []) {
    if (!m.on) continue; const nic = h.ifs.values().next().value; if (!nic?.up || !nic.ip.length) { last.push({ h, g: m.g, why: 'nohost' }); continue; }
    const rs = flood(net, nic).recv.filter(x => x.rif.dev.mc?.on && x.rif.node && has(x.rif.node, 'igmp enable')); for (const x of rs) { const G = x.rif.dev.mc.groups, k = x.rif.name; (G.get(k) || G.set(k, new Map()).get(k)).set(m.g, { h: nic.ip[0].a, src: m.s }); }
    const lead = rs.find(x => at.get(x.rif)?.dr === at.get(x.rif)) || rs[0]; last.push({ h, g: m.g, s: m.s, nic, x: lead, d: lead?.rif.dev, r: lead?.rif, why: rs.length ? null : flood(net, nic).recv.some(x => x.rif.dev.mc?.on) ? 'noigmp' : 'nomc' });
  }
  for (const d of dev) if (d.mc.on) for (const r of d.ifs.values()) if (r.up && r.node) for (const x of list(r.node, 'igmp static-group ')) { const G = d.mc.groups; (G.get(r.name) || G.set(r.name, new Map()).get(r.name)).set(x.g, { stat: true, src: x.s }); last.push({ h: null, g: x.g, s: x.s, d, r }); }
  // ---- the shared trees of PIM-SM
  for (const l of last) if (!l.why && l.d && pimMode(l.r) === 'sm' && !ssm(l.g)) { const rp = rpOf(l.d, l.g); if (!rp) { l.rpt = { why: 'norp', d: l.d }; continue; } l.rp = rp; l.rpt = join(l.d, rp.a, null, l.g, 'sm'); const e = entry(l.d, null, l.g, 'sm'); e.flag.add('WC'); e.rp = rp.a; e.oif.set(l.r.name, { r: l.r, how: 'igmp' }); }
  // ---- the sources
  for (const h of hosts) {
    if (!h.host.ms?.on) continue; const nic = h.ifs.values().next().value, S = nic?.ip[0]?.a, g = h.host.ms.g; if (!nic?.up || S === undefined || !isGroup(g)) { net.flows.push({ from: h, g, why: 'nohost', to: [] }); continue; }
    const seg = flood(net, nic).recv, near = seg.filter(x => x.rif.dev.kind === 'host' && x.rif.dev.host.mg?.some(m => m.on && m.g === g)), fr = seg.filter(x => at.has(x.rif)), F = { from: h, s: S, g, to: near.map(x => ({ h: x.rif.dev, trail: segTrail(nic, x) })), bad: [] }; net.flows.push(F);
    const dr = fr.find(x => at.get(x.rif).dr === at.get(x.rif)) || fr[0], rest = last.filter(l => l.g === g && !(l.h && near.some(x => x.rif.dev === l.h)));
    if (!dr) { for (const l of rest) if (l.h) F.bad.push({ h: l.h, why: l.why || 'srcpim', d: seg.find(x => x.rif.dev.mc?.on)?.rif.dev || null }); continue; }
    const D = dr.rif.dev, sm = at.get(dr.rif).mode === 'sm';
    if (!sm) for (const d of dev) if (d.mc.on && d.mc.ifs.some(i => i.mode === 'dm')) { const x = rpf(d, S); if (!x.why && x.r) { const e = entry(d, S, g, 'dm'); e.iif = x.r; e.up = x.n?.j.r.ip[0].a ?? null; e.flag.add('ACT'); if (d === D) e.flag.add('LOC'); } }
    const rp = sm && !ssm(g) ? rpOf(D, g) : null; let reg = null; if (sm && !ssm(g)) { reg = rp ? (D.own.has(rp.a) || lookup(D, rp.a) ? null : 'rproute') : 'norp'; if (!reg && rest.length) { const RP = net.owner(rp.a); if (RP?.mc) { const j = join(RP, S, S, g, 'sm'); if (j.why) reg = 'rpsrc'; } else reg = 'rproute'; } const e = entry(D, S, g, 'sm'); e.iif = dr.rif; e.flag.add('LOC'); if (reg) e.reg = reg; }
    for (const l of rest) {
      const fail = (why, d) => { if (l.h) F.bad.push({ h: l.h, why, d }); }; if (l.why) { fail(l.why, l.d); continue; } if (!pimMode(l.r) && l.d !== D && !l.d.mc.ifs.length) { fail('pimif', l.d); continue; }
      const mode = sm ? 'sm' : 'dm'; if (sm && !ssm(g)) { if (reg) { fail(reg, D); continue; } if (l.rpt?.why) { fail(l.rpt.why, l.rpt.d); continue; } if (l.rp && l.rp.a !== rp.a) { fail('rpdiff', l.d); continue; } }
      const j = join(l.d, S, S, g, mode); if (j.why) { fail(j.why, j.d); continue; } if (j.end !== D && !j.end.own.has(S)) { const x = rpf(j.end, S); if (!x.last) { fail('rpf', j.end); continue; } }
      const e = entry(l.d, S, g, mode); e.flag.add('ACT'); if (sm) e.flag.add('SPT'); e.oif.set(l.r.name, { r: l.r, how: 'igmp' }); if (!l.h) continue;
      const tr = [], p = [...j.path].reverse(); tr.push(...segTrail(nic, dr)); for (const k of p) { const h2 = flood(net, k.q).recv.find(x => x.rif === k.r); if (h2) tr.push(...segTrail(k.q, h2)); } const h3 = flood(net, l.r).recv.find(x => x.rif === l.nic); if (h3) tr.push(...segTrail(l.r, h3)); F.to.push({ h: l.h, trail: tr });
    }
  }
}
// what the windows of the PC and of the MCS call
export function joinGroup(net, d, g, on, s) { const l = d.host.mg ??= [], x = l.find(m => m.g === g); if (on) { if (x) x.on = true; else l.push({ g, s, on: true }); } else d.host.mg = l.filter(m => m.g !== g); net.touch(); }
export function stream(net, d, g, on) { d.host.ms = { g, on }; net.touch(); }
export function received(net, d) { net.sync(); return (d.host.mg || []).filter(m => m.on).map(m => { const f = net.flows.find(x => x.g === m.g && x.to.some(t => t.h === d)), b = net.flows.flatMap(x => (x.g === m.g ? x.bad || [] : [])).find(x => x.h === d); return { g: m.g, ok: !!f, from: f?.s, why: f ? null : b?.why || (net.flows.some(x => x.g === m.g) ? 'none' : 'nosource'), at: b?.d?.name }; }); }
export { hostAddr };
