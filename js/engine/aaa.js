// Remote AAA: the device asks a RADIUS or HWTACACS server (a Server of the laboratory with the service switched on).
import { get, has, kids, list } from './config.js';
import { connect } from './l3.js';

export const newRadius = () => ({ on: false, key: 'Huawei@123', users: [{ u: 'admin', p: 'Huawei@123', lv: 15 }] });
const firstDomain = (d, u) => (u?.includes('@') ? u.slice(u.lastIndexOf('@') + 1) : 'default_admin');
export function methods(d, u) {                                                   // the methods of the scheme of the user's domain
  const a = d.cfg.s['aaa 1'], dom = a?.s['domain ' + firstDomain(d, u)] || a?.s['domain default_admin'], sch = /authentication-scheme (\S+)/.exec(dom?.e['authentication-scheme']?.t || '')?.[1] || 'default';
  const t = a?.s['scheme authentication-scheme ' + sch]?.e['authentication-mode']?.t || 'authentication-mode local'; return { dom, l: t.split(' ').slice(1) };
}
// one question to one server: 'ok' | 'reject' | 'timeout'
export function askServer(net, d, kind, name, u, p) {
  const n = d.cfg.s[`${kind} ${name}`]; if (!n) return { st: 'timeout', why: 'template' }; const key = get(n, 'shared-key')?.k ?? (kind === 'radius' ? 'huawei' : ''), S = list(n, 'server authentication ').sort((x, y) => (x.sec ? 1 : 0) - (y.sec ? 1 : 0));
  for (const s of S) {
    const t = connect(net, d, s.ip, s.port ?? (kind === 'radius' ? 1812 : 49), { proto: kind === 'radius' ? 'udp' : 'tcp', src: s.src ?? get(n, `${kind}-server source-ip`)?.ip, vpn: s.vpn }); if (!t.ok) continue; const v = t.dev.host?.svc?.[kind === 'radius' ? 'radius' : 'tacacs']; if (!v?.on || !net.running(t.dev)) continue; if ((v.key || '') !== key) return { st: 'timeout', why: 'key', t };
    const bare = u.replace(/@.*$/, ''), hit = v.users.find(x => (x.u === u || x.u === bare) && x.p === p); return hit ? { st: 'ok', lv: hit.lv ?? 15, t } : { st: 'reject', t };
  }
  return { st: 'timeout', why: S.length ? 'path' : 'server' };
}
export function remoteAaa(net, d, u, p) {                                         // null = nobody but the local database
  if (!d.cfg?.s['aaa 1']) return null; const { dom, l } = methods(d, u); if (!l.some(x => x === 'radius' || x === 'hwtacacs')) return l[0] === 'none' ? { ok: true, by: 'none' } : null;
  for (const m of l) {
    if (m === 'none') return { ok: true, by: 'none' }; if (m === 'local') return null;
    const k = m === 'radius' ? 'radius' : 'hwtacacs', t = new RegExp(`${k}-server (\\S+)`).exec(dom?.e[k + '-server']?.t || '')?.[1]; if (!t) continue;
    const r = askServer(net, d, k, t, u, p); if (r.st === 'ok') return { ok: true, lv: r.lv, by: k }; if (r.st === 'reject') return { ok: false, by: k };
  }
  return { ok: false, by: 'timeout' };
}
export { has, kids };
