// The network: devices, cables, power, and the loop that brings every protocol to its converged state.
import { MODELS, ALIAS, portsOf, cableFor, hasCli } from './catalog.js';
import { copy, put, child, has, get, kids, configText } from './config.js';
import { buildIfs, spanningTree, peer, loops, flood } from './l2.js';
import { directRoutes, staticRoutes, select, ospf, isis, rip, nqaUp, bfdUp, ipLinkUp } from './routing.js';
import { dampen, bgp, vpnPath } from './bgp.js';
import { monitorLink, dynamicVlans, rings, loopGuard, nac } from './guard.js';
import { load, hasLoad } from './qos.js';
import { l2vpn, l2tp } from './l2vpn.js';
import { queue, deliver, planned, ipConflicts } from './mgmt.js';
import { mcast } from './mcast.js';
import { hrp } from './ha.js';
import { vxlan } from './vxlan.js';
import { l3Up, owners, vrrp, pppLinks, pppoe, wlan, ra, dhcpClients } from './services.js';
import { hash32, parse4, parseMac, macNum } from './ip.js';
import { ping, connect, trace, send } from './l3.js';

const freshRt = () => ({ err: {}, arp: {}, nd: {}, mac: {}, nat: [], fws: new Map(), leases: [], dhcpc: {}, ppp: {}, vts: {}, hits: {}, ra: null, direct: [] });
let uid = 1;

export class Net {
  constructor(o = {}) {
    this.devices = []; this.links = []; this.fcache = new Map(); this.dirty = true; this.runSig = '';
    this.clock = o.now || (() => Date.now() / 1000); this.boot = o.boot ?? 6; this.skip = 0; this.listeners = []; this.gen = 0;
  }
  now() { return this.clock() + this.skip; }
  on(f) { this.listeners.push(f); return () => { this.listeners = this.listeners.filter(x => x !== f); }; }
  emit(type, data) { for (const f of this.listeners) f(type, data); }
  touch() { this.dirty = true; }
  *ports() { for (const d of this.devices) yield* d.ports; }
  byId(id) { return this.devices.find(d => d.id === id); }
  byName(n) { return this.devices.find(d => d.name === n); }

  // ---------------------------------------------------------------- devices
  add(model, o = {}) {
    model = MODELS[model] ? model : ALIAS[model] || model; const m = MODELS[model]; if (!m) throw new Error('unknown model ' + model);
    const id = o.id || 'd' + Date.now().toString(36) + uid++, name = o.name || this.freeName(m.prefix);
    const pre = m.kind === 'host' ? '548998' : m.kind === 'switch' ? '4c1fcc' : '00e0fc';
    const mac = parseMac(o.mac || '') || parseMac(pre + (hash32(id) & 0xffffff).toString(16).padStart(6, '0'));
    const d = { id, name, model, m, kind: m.kind, mac, x: o.x || 0, y: o.y || 0, on: false, bootEnd: 0, upSince: 0, epoch: 0, rt: freshRt(), cards: o.cards || {}, cloudPorts: o.cloudPorts || null, sn: '2102354483' + mac.replace(/-/g, '').slice(4).toUpperCase() };
    this.makePorts(d);
    if (hasCli(model) && m.kind !== 'ap') { d.cfg = this.factory(d); d.saved = null; }
    if (m.kind === 'host' || m.kind === 'cloud') d.host = { ip: 0, l: 24, gw: 0, dns: 0, dhcp: false, ...(m.kind === 'cloud' ? { ip: parse4('192.168.137.1'), internet: true } : {}), ...(o.host || {}) };
    if (model === 'Server') d.host.svc ??= newServices();
    if (m.kind === 'ap') { d.simple = o.simple || null; d.host = { dhcp: true }; }
    this.devices.push(d); this.touch(); this.emit('add', d);
    return d;
  }
  makePorts(d) { d.ports = portsOf(d.model, d.cards, d.cloudPorts).map((p, i) => ({ ...p, dev: d, i, link: null, up: false, was: false })); }
  freeName(p) { let k = 1; while (this.byName(p + k)) k++; return p + k; }
  remove(d) { for (const p of d.ports) this.unplug(p); this.devices = this.devices.filter(x => x !== d); this.touch(); this.emit('remove', d); }
  rename(d, n) { d.name = n; this.emit('change', d); }
  setCards(d, cards) {                                                            // interface cards: only with the power off, as on the real router
    if (d.on) return false; const old = d.ports; d.cards = cards; this.makePorts(d);
    for (const p of old) if (p.link) { const l = p.link, o = l.a === p ? l.b : l.a, q = d.ports.find(x => x.name === p.name); this.unplug(p); if (q) this.plug(q, o, l); }
    if (d.cfg) for (const p of d.ports) child(d.cfg, 'if', p.name, 'interface ' + p.name); this.touch(); return true;
  }
  port(d, name) { return d.ports.find(p => p.name.toLowerCase() === name.toLowerCase() || p.short.toLowerCase() === name.toLowerCase()) || null; }

  // ---------------------------------------------------------------- the empty configuration of a new device
  factory(d) {
    const c = { k: 'root', id: '', head: '', e: {}, s: {} }, m = d.m;
    put(c, 'sysname', 'sysname ' + m.sys, { v: m.sys, $def: true });
    if (m.os === 'sw') { put(c, 'cluster enable', 'cluster enable'); put(c, 'ntdp enable', 'ntdp enable'); put(c, 'ndp enable', 'ndp enable'); put(c, 'drop illegal-mac alarm', 'drop illegal-mac alarm'); child(c, 'dsdom', 'default', 'diffserv domain default'); }
    if (m.os === 'ar') put(c, 'drop illegal-mac alarm', 'drop illegal-mac alarm');
    const aaa = child(c, 'aaa', '1', 'aaa');
    for (const k of ['authentication-scheme default', 'authorization-scheme default', 'accounting-scheme default', 'domain default', 'domain default_admin']) put(aaa, k, k);
    if (m.os !== 'ce' && m.os !== 'ne') put(aaa, 'local-user admin', ['local-user admin password simple admin', 'local-user admin service-type http'], { pass: 'admin', cipher: 'simple', svc: ['http'], lv: 0 });
    if (m.kind === 'switch' || m.kind === 'ac') child(c, 'if', 'Vlanif1', 'interface Vlanif1');
    for (const p of d.ports) { const n = child(c, 'if', p.name, 'interface ' + p.name); if (m.commit && p.t !== 'MEth') put(n, 'shutdown', 'shutdown'); }
    child(c, 'if', 'NULL0', 'interface NULL0');
    if (m.fw) {
      const z = (id, pri, ifs) => { const n = child(c, 'zone', id, m.os === 'usg5' ? `firewall zone ${id}` : `firewall zone ${id}`); put(n, 'set priority', 'set priority ' + pri, { v: pri }); for (const i of ifs) put(n, 'add interface ' + i, 'add interface ' + i, { if: i }); };
      z('local', 100, []); z('trust', 85, ['GigabitEthernet0/0/0']); z('untrust', 5, []); z('dmz', 50, []);
      const g0 = c.s['if GigabitEthernet0/0/0']; put(g0, 'ip address', 'ip address 192.168.0.1 255.255.255.0', { ip: parse4('192.168.0.1'), l: 24 });
      if (m.os === 'usg6') { for (const s of ['http', 'https', 'ping', 'ssh', 'snmp', 'telnet']) put(g0, 'service-manage ' + s, `service-manage ${s} permit`, { v: 'permit' }); child(c, 'secpolicy', '1', 'security-policy'); }
    }
    if (m.os === 'ac') child(c, 'wlan', '1', 'wlan');
    child(c, 'uicon', '1', 'user-interface con 0'); child(c, 'uivty', '1', m.kind === 'router' ? 'user-interface vty 0 4' : 'user-interface vty 0 4');
    return c;
  }
  text(d, c = d.cfg) { return configText(c, { ver: d.m.os === 'ar' ? `[${d.m.rel}]` : `!Software Version ${d.m.rel}`, pad: d.m.os === 'ar' ? ' ' : '' }); }

  // ---------------------------------------------------------------- cables
  plug(a, b, o = {}) {
    if (!a || !b || a === b || a.dev === b.dev || a.link || b.link) return null;
    const kind = cableFor(a, b); if (!kind) return null;
    const l = { id: o.id || 'l' + uid++, a, b, kind, color: o.color ?? null, sfpT: kind === 'copper' }; a.link = b.link = l; this.links.push(l); this.touch(); this.emit('link', l);
    return l;
  }
  unplug(p) { const l = p.link; if (!l) return; l.a.link = l.b.link = null; this.links = this.links.filter(x => x !== l); this.touch(); this.emit('unlink', l); }
  freePort(d, pred = () => true) { return d.ports.find(p => !p.link && p.media !== 'radio' && p.t !== 'MEth' && pred(p)) || null; }

  // ---------------------------------------------------------------- power
  running(d) { return d.on && this.now() >= d.bootEnd; }
  booting(d) { return d.on && this.now() < d.bootEnd; }
  start(d, fast = false) {
    if (d.on) return; d.on = true; d.epoch++; d.rt = freshRt(); const t = fast ? 0 : d.cfg ? this.boot : d.kind === 'ap' ? this.boot * .8 : this.boot * .25;
    d.bootAt = this.now(); d.bootEnd = this.now() + t; d.upSince = d.bootEnd; this.touch(); this.emit('power', d);
  }
  // power off: what was not saved is lost, as on a real device
  stop(d) { if (!d.on) return; d.on = false; d.epoch++; d.rt = freshRt(); d.seen = null; if (d.cfg) d.cfg = d.saved ? copy(d.saved) : this.factory(d); this.touch(); this.emit('power', d); }
  reboot(d) { this.stop(d); this.start(d); }
  unsaved(d) { return !!d.cfg && this.text(d).join('\n') !== this.text(d, d.saved || this.factory(d)).join('\n'); }
  save(d) { d.saved = copy(d.cfg); d.savedAt = Date.now(); this.emit('saved', d); }

  // ---------------------------------------------------------------- convergence
  sync() {
    planned(this); if (this.mail?.length && !this.dirty && !this.busy) deliver(this);
    const sig = this.devices.map(d => (this.running(d) ? 1 : 0)).join('');
    if (!this.dirty && sig === this.runSig) return;
    this.runSig = sig; this.dirty = false; this.gen++; this.busy = true;
    for (let k = 0; k < 4; k++) {
      this.converge(); const ch = dhcpClients(this), dm = dampen(this); if (!nac(this) && !ch && !dm) break; this.dirty = false;
    }
    mcast(this); if (hasLoad(this) || this.qos?.flows.length) load(this); this.busy = false; this.events(); ipConflicts(this, flood); deliver(this); this.emit('sync');
  }
  converge() {
    for (const d of this.devices) { d.mon = null; if (d.ifs) d.blk = null; }
    for (let k = 0; k < 60; k++) { buildIfs(this); if (monitorLink(this)) continue; dynamicVlans(this); rings(this); if (spanningTree(this)) continue; this.fcache.clear(); if (!loopGuard(this)) break; }
    this.fcache.clear();
    for (const d of this.devices) { d.fib = null; d.act = []; d.vrf = new Map(); d.tunnelStas = []; }
    pppLinks(this); this.nqaUp = (d, id) => nqaUp(this, d, id); this.bfdUp = (d, id) => bfdUp(this, d, id); this.ipLinkUp = (d, id) => ipLinkUp(this, d, id);
    let prev = '', wl = '', vx = '', pws = '';
    for (let k = 0; k < 12; k++) {
      const v2 = vxlan(this); if (v2 !== vx) { vx = v2; this.fcache.clear(); } const pw = l2vpn(this); if (pw !== pws) { pws = pw; this.fcache.clear(); }
      l3Up(this); pppoe(this); l2tp(this); owners(this); const hs = hrp(this); vrrp(this);
      const ws = this.devices.map(d => (d.assoc ? d.assoc.ap.id + d.assoc.vlan + d.assoc.mode : d.state || '')).join();
      if (k) { wlan(this); const w2 = this.devices.map(d => (d.assoc ? d.assoc.ap.id + d.assoc.vlan + d.assoc.mode : d.state || '')).join(); if (w2 !== wl) { wl = w2; this.fcache.clear(); l3Up(this); owners(this); vrrp(this); } } void ws;
      ra(this);
      const P = [ospf(this), ospf(this, 6), isis(this), isis(this, 6), rip(this), rip(this, 6)], extra = new Map();
      for (const l of P) for (const p of l) (extra.get(p.d) || extra.set(p.d, []).get(p.d)).push(...p.routes);
      const live = this.devices.filter(d => d.ifs && this.running(d) && d.kind !== 'hub'), base = new Map();
      for (const d of live) { base.set(d, [...directRoutes(d), ...staticRoutes(this, d), ...(extra.get(d) || [])]); if (!d.fib || !d.bgpKeep) select(d, base.get(d).map(r => ({ ...r }))); }
      const more = new Map(); for (const b of bgp(this)) (more.get(b.d) || more.set(b.d, []).get(b.d)).push(...b.routes); for (const [d, l] of more) select(d, [...base.get(d), ...l].map(r => ({ ...r }))); this.lspc = new Map();
      const sig = live.map(d => [d.act, ...[...d.vrf.values()].map(x => x.act)].flat().map(r => `${r.d}/${r.l}${r.proto}${r.cost}${r.nh?.map(n => (n.ip ?? '') + '' + n.rif?.name)}`).sort().join() + [...d.ifs.values()].map(r => (r.up ? 1 : 0)).join('') + (d.vrrp || []).map(v => v.st).join()).join('|') + wl + vx + hs + pws;
      if (sig === prev && k > 1) break; prev = sig;
    }
  }
  hostIps() { const s = new Set(); for (const d of this.devices) if ((d.kind === 'host' || d.kind === 'cloud') && this.running(d) && !d.host.dhcp && d.host.ip) s.add(d.host.ip); return s; }
  vpnPath(d, rt) { return vpnPath(this, d, rt); }
  owner(ip) { for (const d of this.devices) if (d.own?.has(ip)) return d; return null; }

  // ---------------------------------------------------------------- console messages of a device
  log(d, mod, lv, name, msg) { if (this.mail !== null) queue(this, { d, mod, lv, name, msg, t: Date.now() }); this.emit('log', { d, mod, lv, name, msg, t: Date.now() }); (d.logbuf ??= []).push({ mod, lv, name, msg, t: Date.now() }); if (d.logbuf.length > 200) d.logbuf.shift(); }
  events() {
    for (const d of this.devices) {
      if (!d.cfg || !d.ifs) continue; const run = this.running(d), was = d.seen, now = { if: {}, ospf: {}, bgp: {}, vrrp: {}, epoch: d.epoch };
      for (const r of d.ifs.values()) if (!['null', 'loop'].includes(r.kind)) { now.if[r.name] = (r.port && r.kind !== 'sub' ? r.port.up : r.up) ? 1 : 0; now.if[r.name + '#'] = !r.l2 && r.up && r.ip.length ? 1 : 0; }
      for (const p of d.ospf || []) for (const i of p.ifs) for (const n of i.nbr) if (n.state === 'Full') now.ospf[n.j.me] = p.pid;
      if (d.bgp) for (const s of d.bgp.sess.values()) if (s.st === 'Established') now.bgp[s.p.ip] = 1;
      for (const v of d.vrrp || []) now.vrrp[v.r.name + '|' + v.g.vid] = v.st;
      d.seen = now; if (!run || !was || was.epoch !== now.epoch) continue;
      const ip = a => [24, 16, 8, 0].map(s => (a >>> s) & 255).join('.');
      for (const k of new Set([...Object.keys(was.if), ...Object.keys(now.if)])) if ((was.if[k] || 0) !== (now.if[k] || 0)) {
        const up = now.if[k] ? 'UP' : 'DOWN';
        if (k.endsWith('#')) this.log(d, 'IFNET', 4, 'LINK_STATE', `The line protocol IP on the interface ${k.slice(0, -1)} has entered the ${up} state.`);
        else this.log(d, 'IFPDT', 4, 'IF_STATE', `Interface ${k} has turned into ${up} state.`);
      }
      for (const k of Object.keys(now.ospf)) if (!was.ospf[k]) this.log(d, 'OSPF', 4, 'NBR_CHANGE_E', `Neighbor changes event: neighbor status changed. (ProcessId=${now.ospf[k]}, NeighborAddress=${ip(+k)}, NeighborEvent=LoadingDone, NeighborPreviousState=Loading, NeighborCurrentState=Full)`);
      for (const k of Object.keys(was.ospf)) if (!now.ospf[k]) this.log(d, 'OSPF', 3, 'NBR_DOWN_REASON', `Neighbor state leaves full or changed to Down. (ProcessId=${was.ospf[k]}, NeighborAddress=${ip(+k)}, NeighborEvent=KillNbr, NeighborPreviousState=Full, NeighborCurrentState=Down)`);
      for (const k of Object.keys(now.bgp)) if (!was.bgp[k]) this.log(d, 'BGP', 3, 'STATE_CHG_UPDOWN', `The status of the peer ${ip(+k)} changed from OPENCONFIRM to ESTABLISHED. (InstanceName=Public, StateChangeReason=Up)`);
      for (const k of Object.keys(was.bgp)) if (!now.bgp[k]) this.log(d, 'BGP', 3, 'STATE_CHG_UPDOWN', `The status of the peer ${ip(+k)} changed from ESTABLISHED to IDLE. (InstanceName=Public, StateChangeReason=Hold Timer Expired)`);
      for (const k of Object.keys(now.vrrp)) if (was.vrrp[k] && was.vrrp[k] !== now.vrrp[k]) { const [i, v] = k.split('|'); this.log(d, 'VRRP', 4, 'STATEWARNINGEXTEND', `Virtual Router state ${was.vrrp[k].toUpperCase()} changed to ${now.vrrp[k].toUpperCase()}. (Interface=${i}, VrId=${v}, InetType=IPv4)`); }
    }
  }
  ipsecUp(d, n, q) { (d.rt.sa ??= {})[n.id] = { q: q.d.id, t: this.now(), local: q.local, remote: q.remote }; (q.d.rt.sa ??= {})[q.n.id] = { q: d.id, t: this.now(), local: q.remote, remote: q.local }; }
  loops() { this.sync(); return loops(this); }

  // what the user interface and the tests call
  ping(d, ip, o) { this.sync(); return ping(this, d, ip, o); }
  connect(d, ip, port, o) { this.sync(); return connect(this, d, ip, port, o); }
  trace(d, ip, max, o) { this.sync(); return trace(this, d, ip, max, o); }
  send(d, p, o) { this.sync(); return send(this, d, p, o); }
}
export const newServices = () => ({ dns: { on: false, rec: [] }, http: { on: false, port: 80, page: '<!DOCTYPE html>\n<html>\n<head><meta charset="UTF-8"><title>Server</title></head>\n<body>\n<h1>Welcome to the lab server!</h1>\n</body>\n</html>' }, ftp: { on: false, files: { 'readme.txt': 'NetQuest Lab FTP server' } }, tftp: { on: false } });
export { peer, has, get, kids, macNum };
