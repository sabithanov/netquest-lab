// MPLS: LDP sessions, label switched paths, static LSPs, traffic-engineering and GRE tunnels that carry VPN routes. Converged state.
import { get, has, kids, list } from './config.js';
import { same4 } from './ip.js';
import { flood } from './l2.js';
import { lookup, send, tunnelEnds } from './l3.js';
import { prefixList } from './routing.js';

export const lsrId = d => get(d.cfg, 'mpls lsr-id')?.ip;
export const mplsOn = d => !!d.cfg && lsrId(d) !== undefined && !!d.cfg.s['mpls 1'];
export const ldpOn = d => mplsOn(d) && !!d.cfg.s['mplsldp 1'];
const ifn = r => r.node, transport = (d, r) => { const t = r && get(ifn(r), 'mpls ldp transport-address')?.if; return (t && d.ifs.get(t)?.ip[0]?.a) ?? lsrId(d); };
export const ldpIf = r => !!r.node && r.up && r.ip.length > 0 && !r.vpn && has(r.node, 'mpls') && has(r.node, 'mpls ldp');
const secret = (d, ip) => list(d.cfg.s['mplsldp 1'], 'md5-password ').find(x => x.ip === ip)?.k ?? null;

// the LDP sessions of a device: over a link, and with remote peers
export function ldpSessions(net, d) {
  const out = []; if (!ldpOn(d) || !d.ifs) return out;
  const add = (o, r, q, kind) => {
    const a = transport(d, r), b = transport(o, q), old = out.find(s => s.o === o); if (old) { old.via.push({ r, q, kind }); return; }
    const reach = !!lookup(d, b) && !!lookup(o, a) && d.own.has(a) && o.own.has(b), pw = secret(d, lsrId(o)) === secret(o, lsrId(d));
    out.push({ o, id: lsrId(o), via: [{ r, q, kind }], st: lsrId(o) === lsrId(d) ? 'NonExistent' : reach && pw ? 'Operational' : 'NonExistent', why: !reach ? 'route' : !pw ? 'password' : null, role: a > b ? 'Active' : 'Passive' });
  };
  for (const r of d.ifs.values()) if (ldpIf(r)) for (const h of flood(net, r).recv) if (h.rif.dev !== d && h.rif.dev.cfg && ldpOn(h.rif.dev) && ldpIf(h.rif) && (['serial'].includes(r.kind) || same4(r.ip[0].a, h.rif.ip[0].a, r.ip[0].l))) add(h.rif.dev, r, h.rif, 'link');
  for (const n of kids(d.cfg, 'ldprem')) { const ip = get(n, 'remote-ip')?.ip, o = ip !== undefined && net.devices.find(x => x.cfg && net.running(x) && ldpOn(x) && lsrId(x) === ip); if (o && kids(o.cfg, 'ldprem').some(m => get(m, 'remote-ip')?.ip === lsrId(d))) add(o, null, null, 'remote'); }
  return out;
}
export const triggers = (d, a, l) => { const t = get(d.cfg.s['mpls 1'], 'lsp-trigger'); return !t || t.v === 'host' ? l === 32 : t.v === 'all' ? true : t.v === 'none' ? false : prefixList(d, t.pfx, a, l) === 'permit'; };

// the devices on the LDP path to an address, or null
export function ldpPath(net, d, addr) {
  const key = d.id + '>' + addr, c = net.lspc?.get(key); if (c !== undefined) return c;
  const seen = new Set(), out = []; let cur = d, res = null;
  while (ldpOn(cur) && !seen.has(cur)) {
    seen.add(cur); if (cur.own.has(addr)) { res = out; break; }
    const rt = lookup(cur, addr), r = rt?.pick?.rif; if (!rt || !r || !ldpIf(r) || !triggers(cur, rt.d, rt.l)) break;
    const nh = rt.pick.ip ?? addr, h = flood(net, r).recv.find(x => r.kind === 'serial' || x.rif.ip.some(q => q.a === nh)); if (!h || !h.rif.dev.cfg || !ldpOn(h.rif.dev) || !ldpIf(h.rif)) break;
    const s = ldpSessions(net, cur).find(x => x.o === h.rif.dev); if (!s || s.st !== 'Operational') break;
    out.push({ d: cur, r, nh, o: h.rif.dev, q: h.rif, fec: rt.d, l: rt.l }); cur = h.rif.dev;
  }
  net.lspc?.set(key, res); return res;
}
// labels: a free block per device, one label per destination, 3 (implicit null) from the last router
export function labelOf(d, fec) { d.lab ??= new Map(); if (!d.lab.has(fec)) d.lab.set(fec, 1024 + d.lab.size); return d.lab.get(fec); }

// static LSPs: ingress -> transit -> egress by the numbers of the labels
export function staticPath(net, d, addr) {
  const n = list(d.cfg, 'static-lsp ingress ').find(x => x.ip === addr); if (!n || !mplsOn(d)) return null; let cur = d, nh = n.nh, lab = n.out; const out = [];
  for (let i = 0; i < 16; i++) {
    const r = lookup(cur, nh)?.pick?.rif, h = r && has(r.node, 'mpls') && flood(net, r).recv.find(x => x.rif.ip.some(q => q.a === nh)); if (!h) return null; const o = h.rif.dev; if (!mplsOn(o) || !has(h.rif.node, 'mpls')) return null; out.push({ d: cur, r, nh, o, q: h.rif, lab });
    const e = list(o.cfg, 'static-lsp egress ').find(x => x.in === lab && (!x.if || x.if === h.rif.name)); if (e || lab === 3) return o.own.has(addr) ? out : null;
    const t = list(o.cfg, 'static-lsp transit ').find(x => x.in === lab && (!x.if || x.if === h.rif.name)); if (!t) return null; cur = o; nh = t.nh; lab = t.out;
  }
  return null;
}
// traffic engineering: the tunnel follows the shortest IGP path whose interfaces run RSVP-TE
export function tePath(net, d, r) {
  const to = get(r.node, 'destination')?.ip; if (to === undefined || !mplsOn(d)) return null; const seen = new Set(), out = []; let cur = d; const te = x => !!x.node && has(x.node, 'mpls') && has(x.node, 'mpls te') && has(x.node, 'mpls rsvp-te'), glob = x => mplsOn(x) && has(x.cfg.s['mpls 1'], 'mpls te') && has(x.cfg.s['mpls 1'], 'mpls rsvp-te');
  while (glob(cur) && !seen.has(cur)) {
    seen.add(cur); if (cur.own.has(to)) return out; const rt = lookup(cur, to), q = rt?.pick?.rif; if (!q || !te(q)) return null; const nh = rt.pick.ip ?? to, h = flood(net, q).recv.find(x => q.kind === 'serial' || x.rif.ip.some(z => z.a === nh)); if (!h || !h.rif.dev.cfg || !te(h.rif)) return null;
    out.push({ d: cur, r: q, nh, o: h.rif.dev, q: h.rif }); cur = h.rif.dev;
  }
  return null;
}
export const isTe = r => r.kind === 'tunnel' && get(r.node, 'tunnel-protocol')?.v === 'mpls te';

// how a VPN route reaches its next hop: { dev, trail, kind }
export function tunnelTo(net, d, addr, vpn = null) {
  if (d.own?.has(addr)) return { dev: d, trail: [], kind: 'self' };
  const key = `T${d.id}>${addr}>${vpn || ''}`, c = net.lspc?.get(key); if (c !== undefined) return c;
  const owner = () => net.devices.find(x => x !== d && x.cfg && net.running(x) && x.own?.has(addr)), walk = kind => { const x = send(net, d, { src: lsrId(d), dst: addr, proto: 'mpls', ttl: 255 }, { depth: 1 }); return x.ok ? { dev: x.dev, trail: x.trail, kind } : null; };
  const pol = vpn && (get(d.cfg.s['vpn ' + vpn]?.s['vpnaf 4'], 'tnl-policy') || get(d.cfg.s['vpn ' + vpn], 'tnl-policy'))?.n, P = pol && d.cfg.s['tnlpolicy ' + pol], bind = P && list(P, 'tunnel binding ').find(x => x.ip === addr);
  const by = {
    lsp: () => (ldpPath(net, d, addr) || staticPath(net, d, addr) ? walk('lsp') : null),
    'cr-lsp': () => { const r = [...d.ifs.values()].find(x => isTe(x) && x.up && get(x.node, 'destination')?.ip === addr && (!bind || bind.if === x.name)); return r ? walk('cr-lsp') : null; },
    gre: () => { const r = [...d.ifs.values()].find(x => x.kind === 'tunnel' && !isTe(x) && x.up && tunnelEnds(d, x)?.dst === addr); return r && owner() ? walk('gre') : null; },
  };
  let res = null; for (const k of bind ? ['cr-lsp'] : (P && get(P, 'tunnel select-seq')?.l) || ['lsp']) { res = by[k]?.(); if (res) break; }
  net.lspc?.set(key, res ?? null); return res ?? null;
}
