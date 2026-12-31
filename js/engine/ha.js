// Hot standby of USG firewalls (HRP with VGMP): two devices, one active; their sessions and policies are common.
import { get, has, kids, list, copy } from './config.js';
import { flood, carries } from './l2.js';
import { lookup } from './l3.js';

const hcfg = d => list(d.cfg, 'hrp interface ')[0];
export const hrpOn = d => !!d.cfg && !!d.m.fw && has(d.cfg, 'hrp enable');
const vgs = d => [...d.ifs.values()].filter(r => r.node).flatMap(r => list(r.node, 'vrrp vrid ').filter(g => g.hrp).map(g => ({ r, g })));
export function hrp(net) {
  const F = net.devices.filter(d => { d.hrp = null; return hrpOn(d) && d.ifs && net.running(d); }); let sig = '';
  for (const d of F) {
    const c = hcfg(d), r = c && d.ifs.get(c.if), G = vgs(d), down = G.filter(x => !x.r.up).length + [...d.ifs.values()].filter(x => has(x.node, 'hrp track') && !x.up).length + list(d.cfg, 'hrp track vlan ').filter(x => !d.bports?.some(b => b.up && carries(b, +x.x))).length + (d.fib ? list(d.cfg, 'hrp track ip-link ').filter(x => !net.ipLinkUp?.(d, x.x)).length + list(d.cfg, 'hrp track bfd-session ').filter(x => !kids(d.cfg, 'bfds').some(b => (get(b, 'discriminator local')?.v === +x.x || b.id === x.x) && net.bfdUp?.(d, b.id))).length : 0) + list(d.cfg, 'hrp track interface ').filter(x => !d.ifs.get(x.if)?.up).length;
    d.hrp = { r, c, G, pri: 45000 - 2 * down, role: has(d.cfg, 'hrp standby-device') || G.length && G.every(x => x.g.hrp === 'standby') ? 'standby' : 'active', peer: null, st: 'active', why: !c ? 'noif' : !r?.up ? 'ifdown' : 'nopeer' };
  }
  for (const d of F) { const h = d.hrp; if (!h.r?.up) continue; for (const x of flood(net, h.r).recv) { const o = x.rif.dev; if (o === d || !F.includes(o) || o.hrp.r !== x.rif) continue; if ((get(d.cfg, 'hrp authentication-key')?.x ?? null) !== (get(o.cfg, 'hrp authentication-key')?.x ?? null)) { h.why = 'key'; continue; } const a = h.c.ip, b = o.hrp.c.ip; if ((a !== undefined && !x.rif.ip.some(y => y.a === a)) || (b !== undefined && !h.r.ip.some(y => y.a === b))) { h.why = 'remote'; continue; } h.peer = o; h.why = null; break; } }
  for (const d of F) if (d.hrp.peer && d.hrp.peer.hrp.peer !== d) d.hrp.peer = null;
  for (const d of F) { const h = d.hrp, p = h.peer?.hrp; if (p) { const win = h.pri !== p.pri ? h.pri > p.pri : h.role !== p.role ? h.role === 'active' : d.mac < h.peer.mac; h.st = win ? 'active' : 'standby'; } sig += d.id + h.st + (h.peer?.id || ''); }
  // the active device gives its policies to the standby one
  for (const d of F) if (d.hrp.peer && d.hrp.st === 'active' && !has(d.cfg, 'undo hrp auto-sync config')) {
    const o = d.hrp.peer; if (o.m.os !== d.m.os) continue; const own = n => ['secpolicy', 'natpolicy', 'addrset', 'natgroup', 'svcset', 'izpolicy', 'natizone', 'acl'].includes(n.k), strip = n => JSON.stringify(n, (k, v) => (k === 'n' ? undefined : v));
    for (const [k, n] of Object.entries(d.cfg.s)) if (own(n) && strip(n) !== strip(o.cfg.s[k] ?? null)) o.cfg.s[k] = copy(n); for (const [k, n] of Object.entries(o.cfg.s)) if (own(n) && !d.cfg.s[k]) delete o.cfg.s[k];
  }
  return sig;
}
export const hrpTag = d => (d.hrp ? (d.hrp.st === 'active' ? 'HRP_M' : 'HRP_S') : '');
export { kids, lookup, get };
