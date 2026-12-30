// VXLAN on the CloudEngine switches: bridge domains, VTEPs, tunnels made by hand or announced by BGP EVPN.
import { get, has, kids, list } from './config.js';
import { send } from './l3.js';
import { bgpPeers } from './bgp.js';

export const bdNode = (d, id) => d.cfg.s['bd ' + id];
export const rts = (n, k) => list(n?.s['bdevpn 1'], 'vpn-target ').filter(x => x[k]).map(x => x.rt);
export const vtepIp = d => { const n = d.cfg?.s['if Nve1']; return n && !has(n, 'shutdown') ? get(n, 'source')?.ip : undefined; };
const evPeers = d => { const n = kids(d.cfg, 'bgp')[0], af = n?.s['afl2 1']; return af ? bgpPeers(n, af) : null; };
// type 3 routes: who tells whom about a VNI (a route reflector passes them on)
export function evpnRoutes(net) {
  const S = net.devices.filter(d => d.bgp && d.cfg && has(d.cfg, 'evpn-overlay enable') && evPeers(d)), P = new Map(S.map(d => [d, evPeers(d)])), out = new Map(S.map(d => [d, []]));
  const nb = d => [...d.bgp.sess.values()].filter(s => s.st === 'Established' && S.includes(s.q.d) && P.get(d).get(s.p.ip)?.enable && P.get(s.q.d).get(s.local)?.enable).map(s => ({ o: s.q.d, i: s.p.as === d.bgp.as, rr: !!P.get(d).get(s.p.ip).rr }));
  for (const o of S) {
    const src = vtepIp(o); if (src === undefined) continue; const adv = kids(o.cfg, 'bd').filter(b => b.s['bdevpn 1'] && get(b, 'vxlan vni') && get(o.cfg.s['if Nve1'], `vni ${get(b, 'vxlan vni').v} head-end`)?.bgp).map(b => ({ vni: get(b, 'vxlan vni').v, nh: src, rt: rts(b, 'exp'), rd: get(b.s['bdevpn 1'], 'route-distinguisher')?.v, d: o })); if (!adv.length) continue;
    const seen = new Set([o]), q = nb(o).map(x => ({ at: x.o, from: o })); while (q.length) { const { at, from } = q.shift(); if (seen.has(at)) continue; seen.add(at); for (const a of adv) out.get(at).push({ ...a, from }); const L = nb(at), f = L.find(x => x.o === from); for (const x of L) if (!seen.has(x.o) && (!x.i || !f?.i || x.rr || f.rr)) q.push({ at: x.o, from: at }); }
  }
  return out;
}
export function vxlan(net) {
  const C = net.devices.filter(d => { d.bd = null; return d.cfg && d.ifs && d.m.os === 'ce' && net.running(d) && (kids(d.cfg, 'bd').length || d.cfg.s['if Nve1']); }); if (!C.length) return '';
  const ev = evpnRoutes(net); net.evpn = ev; let sig = '';
  for (const d of C) { d.bd = new Map(); for (const n of kids(d.cfg, 'bd')) d.bd.set(+n.id, { id: +n.id, n, vni: get(n, 'vxlan vni')?.v, subs: [...d.ifs.values()].filter(r => r.kind === 'l2sub' && r.bd === +n.id), vteps: [], want: [] }); }
  for (const d of C) {
    const src = vtepIp(d), nve = d.cfg.s['if Nve1']; if (src === undefined) continue;
    for (const B of d.bd.values()) {
      if (B.vni === undefined) continue; const e = get(nve, `vni ${B.vni} head-end`); if (!e) continue; const ims = rts(B.n, 'imp'), ips = e.bgp ? (ev.get(d) || []).filter(r => r.vni === B.vni && r.rt.some(t => ims.includes(t))).map(r => r.nh) : e.l;
      for (const ip of new Set(ips)) {
        const o = C.find(x => x !== d && vtepIp(x) === ip), w = { ip, why: null }; B.want.push(w); if (!o) { w.why = 'novtep'; continue; } const Q = [...o.bd.values()].find(x => x.vni === B.vni); if (!Q) { w.why = 'novni'; continue; }
        const f = get(o.cfg.s['if Nve1'], `vni ${B.vni} head-end`), back = f?.bgp ? (ev.get(o) || []).some(r => r.vni === B.vni && r.nh === src && r.rt.some(t => rts(Q.n, 'imp').includes(t))) : f?.l?.includes(src); if (!back) { w.why = 'oneway'; continue; }
        if (!d.fib || !d.own?.has(src)) { w.why = 'source'; continue; } const t = send(net, d, { src, dst: ip, proto: 'udp', sp: 4789, dp: 4789, ttl: 255 }); if (!t.ok || t.dev !== o) { w.why = 'path'; continue; } B.vteps.push({ d: o, bd: Q.id, ip, trail: t.trail }); sig += `${d.id}${B.vni}>${ip};`;
      }
    }
  }
  return sig;
}
