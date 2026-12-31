// Layer 2 VPN over MPLS: point-to-point circuits (mpls l2vc) and VPLS (vsi); L2TP sessions over IP.
import { get, has, kids, list } from './config.js';
import { outPort } from './l2.js';
import { connect } from './l3.js';
import { ldpSessions, tunnelTo, lsrId } from './mpls.js';
import { auth, giveAddr } from './services.js';

const vidOf = r => (r.kind === 'sub' ? r.vid ?? undefined : null), mtu = r => get(r.node, 'mtu')?.v ?? 1500;
// d.acs: the interfaces that hand their frames to a circuit or to a VPLS; d.vsis: the VPLS instances with their circuits
export function l2vpn(net) {
  let sig = ''; for (const d of net.devices) { d.acs = null; d.vsis = null; if (!d.cfg || !d.ifs || !net.running(d) || !has(d.cfg, 'mpls l2vpn')) continue; for (const r of d.ifs.values()) { const c = get(r.node, 'mpls l2vc'), v = get(r.node, 'l2 binding vsi')?.x; if (!c && !v) continue; (d.acs ??= []).push({ d, r, vid: vidOf(r), vc: c, vsi: v || null, enc: c ? (c.raw ? 'raw' : c.tagged ? 'tagged' : r.kind === 'sub' ? 'tagged' : 'raw') : null }); } for (const n of kids(d.cfg, 'vsi')) (d.vsis ??= new Map()).set(n.id, { n, id: get(n, 'vsi-id')?.x, acs: (d.acs || []).filter(a => a.vsi === n.id), pws: [] }); }
  const tun = (d, ip) => { const o = net.devices.find(x => x !== d && x.cfg && x.ifs && net.running(x) && lsrId(x) === ip); if (!o) return { why: 'peer' }; if (!d.fib || !ldpSessions(net, d).some(s => s.o === o && s.st === 'Operational')) return { o, why: 'session' }; const t = tunnelTo(net, d, ip); return t && t.dev === o ? { o, trail: t.trail } : { o, why: 'lsp' }; };
  for (const d of net.devices) { for (const a of d.acs || []) if (a.vc) { const t = tun(d, a.vc.ip); a.why = t.why || null; if (t.why) continue; const b = (t.o.acs || []).find(x => x.vc && x.vc.id === a.vc.id && x.vc.ip === lsrId(d)); if (!b) { a.why = 'remote'; continue; } if (b.enc !== a.enc) { a.why = 'encap'; continue; } if (mtu(a.r) !== mtu(b.r)) { a.why = 'mtu'; continue; } const bk = tun(t.o, lsrId(d)); if (bk.why) { a.why = bk.why; continue; } a.to = b; a.trail = t.trail; if (!b.r.up && b.r.kind !== 'vlanif') a.why = 'remoteac'; }
    for (const [k, V] of d.vsis || []) for (const p of list(V.n, 'peer ')) { const t = tun(d, p.ip), P = { ip: p.ip, id: p.id ?? V.id, upe: !!p.upe, why: t.why || null }; V.pws.push(P); if (t.why) continue; if (has(V.n, 'shutdown')) { P.why = 'shutdown'; continue; } const W = [...(t.o.vsis?.values() || [])].find(w => list(w.n, 'peer ').some(q => q.ip === lsrId(d) && (q.id ?? w.id) === P.id)); if (!W || P.id === undefined) { P.why = 'remote'; continue; } if (has(W.n, 'shutdown')) { P.why = 'remote'; continue; } if ((get(V.n, 'mtu')?.x ?? 1500) !== (get(W.n, 'mtu')?.x ?? 1500)) { P.why = 'mtu'; continue; } P.o = t.o; P.w = W; P.trail = t.trail; void k; } }
  for (const d of net.devices) { for (const a of d.acs || []) sig += d.id + a.r.name + (a.why || 'up') + ';'; for (const [k, V] of d.vsis || []) sig += d.id + k + V.pws.map(p => p.why || 'up') + V.acs.length + ';'; } return sig;
}
// the circuit a frame belongs to: by the port and the tag
export const acIn = (d, r, tags) => d.acs?.find(a => (a.vid === null ? a.r === r : a.r.parent === r && a.vid !== undefined && tags[0] === a.vid)) || null;
// hand a frame over: out(ac, inner, step) sends it to the far side
export function carry(a, tags, step, port, out, seen) {
  const d = a.d, inner = a.vid ? tags.slice(1) : tags; if (a.vc) { if (a.why || !a.to) return a.why || 'down'; const key = 'pw' + d.id + a.r.name + '|' + inner; if (seen.has(key)) return null; seen.add(key); out(a.to, inner, { prev: step, dev: d, inP: port, outP: null, v: 0, pw: a.trail }); return null; }
  return vsiIn(d, a.vsi, a, inner, step, port, out, seen, false);
}
export function vsiIn(d, name, from, inner, step, port, out, seen, pw) {
  const V = d.vsis?.get(name); if (!V || has(V.n, 'shutdown')) return 'vsi'; const key = 'vsi' + d.id + name + '|' + inner; if (seen.has(key)) return null; seen.add(key); for (const x of V.acs) if (x !== from) out(x, inner, step); if (!pw) for (const p of V.pws) if (!p.why) vsiIn(p.o, p.w.n.id, null, inner, { prev: step, dev: d, inP: port, outP: null, v: 0, pw: p.trail }, null, out, seen, true); return null;
}
export const acPort = a => outPort(a.r);
export const PW_WHY = { peer: 'no device has this LSR ID', session: 'no LDP session with the peer (mpls ldp remote-peer)', lsp: 'no label switched path to the peer', remote: 'the peer has no matching circuit', encap: 'the encapsulation is different on the two sides', mtu: 'the MTU is different on the two sides', remoteac: 'the interface of the far side is down', shutdown: 'the VSI is shut down' };

// ------------------------------------------------------------------ L2TP: a client dials the server (LNS) over the IP network
export function l2tp(net) {
  for (const d of net.devices) { d.l2tp = null; if (d.cfg && d.ifs && net.running(d) && has(d.cfg, 'l2tp enable')) d.l2tp = { t: [] }; } for (const d of net.devices) if (d.l2tp) for (const r of d.ifs.values()) {
    if (r.kind !== 'vt' || !has(r.node, 'l2tp-auto-client enable') || !r.admin) continue; d.rt.ppp[r.name] = undefined; const u = get(r.node, 'ppp chap user')?.u ?? get(r.node, 'ppp pap local-user')?.u, g = kids(d.cfg, 'l2tpg').find(x => list(x, 'start l2tp').some(s => !s.u || s.u === u)), s = g && list(g, 'start l2tp')[0], T = { r, g, ip: s?.ip, st: 'down', why: 'group' }; d.l2tp.t.push(T); if (!s) continue; T.why = 'path'; if (!d.fib) continue; const c = connect(net, d, s.ip, 1701, { proto: 'udp' }); if (!c.ok) continue; const o = c.dev; T.why = 'off'; if (!o.l2tp) continue;
    const nm = get(g, 'tunnel name')?.x ?? d.cfg.e.sysname?.a.v, G = kids(o.cfg, 'l2tpg').find(x => { const a = get(x, 'allow l2tp'); return a && (!a.rem || a.rem === nm); }); T.why = 'allow'; if (!G) continue; const pw = x => (has(x, 'undo tunnel authentication') ? null : get(x, 'tunnel password')?.k ?? ''); T.why = 'tunnelauth'; if (pw(g) !== pw(G)) continue; const vt = o.ifs.get('Virtual-Template' + get(G, 'allow l2tp').vt); T.why = 'novt'; if (!vt || !vt.admin) continue; T.why = 'ppp-auth'; if (auth(o, vt.node, d, r.node)) continue;
    let ip = get(r.node, 'ip address')?.ip; if (has(r.node, 'ip address ppp-negotiate') || ip === undefined) ip = giveAddr(vt, 'l2tp' + d.id + r.name); T.why = 'noaddr'; if (ip === undefined || ip === null) continue; T.why = null; T.st = 'up'; T.o = o; T.a = ip; r.up = true; r.ip = [{ a: ip, l: 32, dyn: true }]; if (vt.ip.length) r.peerIp = vt.ip[0].a; vt.up = true; d.rt.ppp[r.name] = { dev: o.id, if: vt.name, ip, gw: vt.ip[0]?.a }; (o.rt.vts[vt.name] ??= []).push({ dev: d.id, if: r.name, ip, l2tp: true }); (o.l2tp.t ??= []).push({ srv: true, o: d, a: ip, r: vt, st: 'up', ip: c.src, nm });
  }
}
