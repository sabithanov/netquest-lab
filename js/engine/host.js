// End devices: the command prompt of a PC / Client / Server / STA, and their settings.
import { parse4, parseMask, str4, mask4, str6, strIp, net4, bcast4 } from './ip.js';
import { ping, trace, connect } from './l3.js';
import { dhcp, resolve, http } from './services.js';
import { remote } from './cmd-exec.js';
import { snmp, SNMP_WHY } from './mgmt.js';

const NIC = d => d.ports[0].name;
export const hostAddr = d => { const r = d.ifs?.get(NIC(d)); return r?.ip[0] || null; };
export const hostGw = d => (d.host.dhcp ? d.rt.dhcpc[NIC(d)]?.gw || 0 : d.host.gw);
export const hostDns = d => (d.host.dhcp ? d.rt.dhcpc[NIC(d)]?.dns || [] : [d.host.dns, d.host.dns2].filter(Boolean));
// static settings; returns null or what is wrong
export function setStatic(net, d, { ip, l, gw = 0, dns, dns2 }) {
  if (ip && (ip === net4(ip, l) || ip === bcast4(ip, l)) && l < 31) return 'network'; if (ip && gw && net4(gw, l) !== net4(ip, l)) return 'gateway';
  Object.assign(d.host, { dhcp: false, ip, l, gw }); if (dns !== undefined) d.host.dns = dns; if (dns2 !== undefined) d.host.dns2 = dns2; delete d.rt.dhcpc[NIC(d)]; net.touch(); net.emit('change', d); return null;
}
export function setDhcp(net, d) { d.host.dhcp = true; delete d.rt.dhcpc[NIC(d)]; net.touch(); net.emit('change', d); }

export class HostShell {
  constructor(net, d) { this.net = net; this.d = d; this.epoch = d.epoch; this.pageLen = 0; }
  get title() { return this.d.name; }
  get prompt() { return this.net.running(this.d) ? (this.d.m.wireless ? 'STA>' : this.d.model === 'Server' ? 'Server>' : this.d.model === 'Client' ? 'Client>' : 'PC>') : null; }
  dead() { return this.epoch !== this.d.epoch && (this.epoch = this.d.epoch, true); }
  p(t = '') { for (const l of String(t).split('\n')) this.out?.(l); }
  err(t) { this.failed = true; this.out?.(t, 'err'); }
  *ask(q, secret) { return yield { ask: q, secret }; }
  *yes() { return true; }
  welcome() { return ['Welcome to use PC Simulator!', '', 'Type ? for help.']; }
  complete(t) { const l = Object.keys(CMD).filter(k => k.startsWith(t.toLowerCase())); return t && l.length ? l.map(k => k + ' ') : null; }
  help() { this.p('  ipconfig [/renew | /release]     address of this computer'); this.p('  ping <ip | name> [-c n] [-s size] [-t]   test the connection'); this.p('  ping <ipv6> -6                   IPv6'); this.p('  tracert <ip | name>              the way to a host'); this.p('  arp -a                           ARP cache'); this.p('  ip <address> <mask> [gateway]    static address'); this.p('  dhcp                             take the address from a DHCP server'); this.p('  dns <address>                    DNS server'); this.p('  nslookup <name>   http <url>   ftp <ip>   telnet <ip>   ssh <user@ip>'); if (this.d.model === 'Server') { this.p('  dnsserver {start | stop | add <name> <ip> | del <name> | list}'); this.p('  httpserver {start | stop}   ftpserver {start | stop}   tftpserver {start | stop}'); } this.p('  cls                              clear the screen'); }
  *run(line) { const w = line.trim().split(/\s+/).filter(Boolean); if (!w.length || !this.net.running(this.d)) return; this.net.sync(); const c = w[0].toLowerCase(), f = CMD[c]; if (!f) { this.err('Invalid command. Type ? for help.'); return; } const g = f(this, w.slice(1), line); if (g?.next) yield* g; }
}

const NAME = { nodns: 'no DNS server is set', dnspath: 'the DNS server does not answer', dnsstopped: 'the DNS service is stopped on the server', noname: 'the name is unknown to the DNS server' };
function* pingCmd(s, w) {
  const d = s.d, a = { n: 5, size: 32 }; let t = null; for (let i = 0; i < w.length; i++) { if (w[i] === '-c' || w[i] === '-n') a.n = Math.min(100, +w[++i] || 5); else if (w[i] === '-s' || w[i] === '-l') a.size = +w[++i] || 32; else if (w[i] === '-t') a.n = 100; else if (w[i][0] !== '-') t = w[i]; }
  if (!t) { s.err('Usage: ping <address>'); return; } let dst = parse4(t); if (dst === null && t.includes(':')) { const { parse6 } = yield* mod(); dst = parse6(t); } if (dst === null) { const r = resolve(s.net, d, t); if (r.why) { s.err(`host ${t} unreachable`); s.err(`(${NAME[r.why] || r.why})`); return; } dst = r.ip; }
  const T = strIp(dst); s.p(''); s.p(`Ping ${T}: ${a.size} data bytes, Press Ctrl_C to break`); const tm = []; let last = null;
  for (let k = 1; k <= a.n; k++) {
    s.net.sync(); const r = ping(s.net, d, dst); last = r; s.net.emit('packet', { from: d, r, kind: 'icmp' });
    if (r.ok) { const ms = r.dev.kind === 'cloud' && !r.dev.own.has(dst) ? 90 + (k * 17) % 70 : 16 * Math.min(4, Math.max(1, r.out?.hops?.length || 1)) + (k * 15) % 32; tm.push(ms); yield k === 1 ? 150 : 260; s.p(`From ${T}: bytes=${a.size} seq=${k} ttl=${r.ttl} time=${ms} ms`); }
    else if (r.dir === 'out' && r.dev === d && ['noroute', 'arp', 'nosrc'].includes(r.why)) { yield 500; const me = hostAddr(d); s.p(r.why === 'nosrc' || !me ? 'Request timeout!' : `From ${str4(me.a)}: Destination host unreachable`); } else { yield 700; s.p('Request timeout!'); }
  }
  s.p(''); s.p(`--- ${T} ping statistics ---`); s.p(`  ${a.n} packet(s) transmitted`); s.p(`  ${tm.length} packet(s) received`); s.p(`  ${((a.n - tm.length) / a.n * 100).toFixed(2)}% packet loss`); if (tm.length) s.p(`  round-trip min/avg/max = ${Math.min(...tm)}/${Math.round(tm.reduce((x, y) => x + y, 0) / tm.length)}/${Math.max(...tm)} ms`); s.p(''); if (!tm.length && last) s.net.emit('fail', { d, dst, r: last });
}
function* mod() { return ip6; }
import * as ip6 from './ip.js';
function* tracertCmd(s, w) {
  if (!w[0]) { s.err('Usage: tracert <address>'); return; } let dst = parse4(w[0]); if (dst === null) { const r = resolve(s.net, s.d, w[0]); if (r.why) { s.err(`host ${w[0]} unreachable (${NAME[r.why] || r.why})`); return; } dst = r.ip; } s.p(''); s.p(`traceroute to ${str4(dst)}, 8 hops max`); s.p('(ICMP), press Ctrl+C to stop'); let k = 0;
  for (const h of trace(s.net, s.d, dst, 16)) { k++; if (h.ip === null) { yield 900; s.p(`${String(k).padStart(2)}    *  *  *`); } else { yield 250; s.p(`${String(k).padStart(2)}  ${str4(h.ip)}   ${15 * k + 1} ms  ${15 * k} ms  ${15 * k + 1} ms`); } } s.p('');
}
function ipcfg(s, all) {
  const d = s.d, a = hostAddr(d), g = hostGw(d), n = hostDns(d), r = d.ifs.get(NIC(d)); s.p(''); s.p('Link local IPv6 address...........: ' + str6(r.ip6.find(x => x.ll).a).toLowerCase()); const g6 = r.ip6.find(x => !x.ll); s.p('IPv6 address......................: ' + (g6 ? `${str6(g6.a).toLowerCase()} / ${g6.l}` : ':: / 128')); s.p('IPv6 gateway......................: ' + (d.host.gw6 || d.rt.ra?.gw ? str6(d.host.gw6 || d.rt.ra.gw).toLowerCase() : '::')); s.p('IPv4 address......................: ' + (a ? str4(a.a) : '0.0.0.0')); s.p('Subnet mask.......................: ' + (a ? str4(mask4(a.l)) : '0.0.0.0')); s.p('Gateway...........................: ' + (g ? str4(g) : '0.0.0.0')); s.p('Physical address..................: ' + d.mac.replace(/-/g, '').replace(/(..)(?!$)/g, '$1-').toUpperCase()); s.p('DNS server........................: ' + n.map(str4).join('\n                                    ')); const L = d.host.dhcp && d.rt.dhcpc[NIC(d)]; if (L && all) { s.p('DHCP server.......................: ' + str4(L.server ?? 0)); s.p('Lease ends........................: in ' + Math.max(0, Math.round((L.exp ?? L.t + 86400) - s.net.now())) + ' s'); for (const [k, v] of Object.entries(L.more || {})) s.p(`${({ nbns: 'NetBIOS name server', next: 'Next server', boot: 'Boot file', sname: 'Server name', suffix: 'DNS suffix', sip: 'SIP server', domain: 'Domain name' }[k] || k).padEnd(34, '.')}: ${v}`); } s.p('');
}
const WHY = { down: 'the cable is unplugged or the port is down', nobody: 'nobody is on this network segment', noserver: 'no DHCP server answered (is "dhcp select" configured on the interface of this VLAN?)', dhcpoff: 'DHCP is not enabled on the server or the relay (dhcp enable)', nopool: 'the server has no address pool for this network', full: 'the pool has no free addresses', relaypath: 'the DHCP relay cannot reach the server', relayback: 'the DHCP server has no route back to the relay', noselect: '"dhcp select global" is missing on the server interface', norelay: 'the relay has no server address (dhcp relay server-ip)', snooping: 'DHCP snooping blocks the server: its port is not trusted', snoopmax: 'DHCP snooping: the port, the VLAN or the switch already has the largest number of clients' };
export const dhcpWhy = WHY;
function* dhcpCmd(s) { const d = s.d; setDhcp(s.net, d); s.p('DHCP: DISCOVER ...'); yield 400; s.net.sync(); if (hostAddr(d)) { s.p('DHCP: OFFER, REQUEST, ACK'); s.p(`IPv4 address ${str4(hostAddr(d).a)}/${hostAddr(d).l}${hostGw(d) ? ', gateway ' + str4(hostGw(d)) : ''}`); } else { const r = dhcp(s.net, d.ifs.get(NIC(d))); s.err('DHCP failed: ' + (WHY[r.why] || r.why || 'no answer')); } }
function* httpCmd(s, w) { if (!w[0]) { s.err('Usage: http <address | name>'); return; } const r = http(s.net, s.d, w[0]); if (r.via || r.at) s.net.emit('packet', { from: s.d, r: r.via || r.at, kind: 'http' }); yield 300; if (!r.ok) { s.err('HTTP: ' + ({ path: `connection to ${str4(r.ip)} timed out`, refused: `connection refused by ${r.ip ? str4(r.ip) : ''} (the HTTP service is stopped)`, url: 'the address is not valid' }[r.why] || `${w[0]}: ${NAME[r.why] || r.why}`)); if (r.at) s.net.emit('fail', { d: s.d, dst: r.ip, r: r.at }); return; } s.p('HTTP/1.1 200 OK'); s.p('Server: ' + r.server); s.p('Auth: HUAWEI'); s.p('Cache-Control: private'); s.p('Content-Type: text/html'); s.p('Content-Length: ' + r.body.length); s.p(''); s.p(r.body); }
function* ftpCmd(s, w) {
  if (!w[0]) { s.err('Usage: ftp <address>'); return; } const n = resolve(s.net, s.d, w[0]); if (n.why) { s.err(`${w[0]}: ${NAME[n.why] || n.why}`); return; } const t = connect(s.net, s.d, n.ip, 21); s.net.emit('packet', { from: s.d, r: t, kind: 'ftp' }); yield 300; if (!t.ok) { s.err(`FTP: connection to ${str4(n.ip)} timed out`); return; } const f = t.dev.host?.svc?.ftp; if (!f?.on) { s.err(`FTP: connection refused by ${str4(n.ip)} (the FTP service is stopped)`); return; }
  s.p(`220 ${t.dev.name} FTP server ready`); s.p('230 Login successful (anonymous)'); for (const [k, v] of Object.entries(f.files)) s.p(`-rwxrwxrwx  1        nogroup  ${String(v.length).padEnd(8)} ${k}`); s.p('226 Directory send OK.');
}
const svc = (s, k, w, port) => { const v = s.d.host.svc?.[k]; if (!v) { s.err('This device has no such service.'); return; } if (w[0] !== 'start' && w[0] !== 'stop') { s.err(`Usage: ${k}server {start | stop}`); return; } v.on = w[0] === 'start'; s.p(`${k.toUpperCase()} server ${v.on ? `started (port ${port})` : 'stopped'}.`); s.net.emit('change', s.d); };
function* snmpCmd(s, w, op) {
  const v3 = w[0] === '-v3', v1 = w[0] === '-v1', a = w.slice(/^-v/.test(w[0] || '') ? 1 : 0), ip = parse4(a[v3 ? 1 : 0] || ''), who = a[v3 ? 0 : 1], ob = a[2]; if (ip === null || !who || op === 'set' && !a[3]) { s.err(`Usage: snmp${op} [-v1 | -v2c] <address> <community>${op === 'walk' ? '' : ' <object>'}${op === 'set' ? ' <value>' : ''}   or   snmp${op} -v3 <user> <address>`); return; }
  s.net.sync(); const r = snmp(s.net, s.d, ip, { ver: v3 ? 'v3' : v1 ? 'v1' : 'v2c', comm: who, user: who, set: op === 'set' }); if (r.t || r.at) s.net.emit('packet', { from: s.d, r: r.t || r.at, kind: 'snmp' }); yield 300; if (!r.ok) { s.err('SNMP: ' + SNMP_WHY[r.why]); return; }
  if (op === 'set') { const v = a.slice(3).join(' '), k = { sysname: 'sysname', syscontact: 'contact', syslocation: 'location' }[ob.toLowerCase()]; if (!k) { s.err('SNMP: the object is read-only'); return; } if (k === 'sysname') r.d.cfg.e.sysname = { ...r.d.cfg.e.sysname, t: 'sysname ' + v, a: { v } }; else r.d.cfg.e['snmp-agent sys-info ' + k] = { t: `snmp-agent sys-info ${k} ${v}`, a: { x: v }, n: 1e6 }; s.net.touch(); s.net.emit('change', r.d); s.p(`${ob} = ${v}`); return; }
  for (const [k, v] of r.tab) if (op === 'walk' || !ob || k.toLowerCase().startsWith(ob.toLowerCase())) s.p(`${k.padEnd(34)} = ${v}`);
}
const CMD = {
  '?': s => s.help(), help: s => s.help(), cls: s => s.out?.('\f', 'clear'), clear: s => s.out?.('\f', 'clear'), ping: pingCmd, tracert: tracertCmd, http: httpCmd, ftp: ftpCmd, dhcp: dhcpCmd,
  *ipconfig(s, w) { if (/^\/ren/.test(w[0] || '')) { yield* dhcpCmd(s); } else if (/^\/rel/.test(w[0] || '')) { delete s.d.rt.dhcpc[NIC(s.d)]; s.d.host.auto = false; s.net.touch(); s.net.sync(); s.d.host.auto = true; } ipcfg(s, /^\/all/.test(w[0] || '')); },
  arp(s) { s.p(''); s.p('Internet Address    Physical Address    Type'); for (const x of Object.values(s.d.rt.arp)) s.p(`${str4(x.ip).padEnd(20)}${x.mac.replace(/-/g, '').replace(/(..)(?!$)/g, '$1-').toUpperCase().padEnd(20)}dynamic`); s.p(''); },
  ip(s, w) { const ip = parse4(w[0] || ''), l = parseMask(w[1] || ''), gw = w[2] ? parse4(w[2]) : 0; if (ip === null || l === null || gw === null) { s.err('Usage: ip <address> <mask | prefix> [gateway]'); return; } const e = setStatic(s.net, s.d, { ip, l, gw }); if (e) { s.err(e === 'network' ? 'The address is the network or broadcast address of the subnet.' : 'The gateway is not in the subnet of the address.'); return; } s.p(`IPv4 address ${str4(ip)}/${l}${gw ? ', gateway ' + str4(gw) : ''} applied.`); },
  dns(s, w) { const a = parse4(w[0] || ''); if (a === null) { s.err('Usage: dns <address>'); return; } s.d.host.dns = a; s.net.touch(); s.p(`DNS server ${w[0]} applied.`); }, *nslookup(s, w) { if (!w[0]) { s.err('Usage: nslookup <name>'); return; } const r = resolve(s.net, s.d, w[0]); yield 200; if (r.why) { s.err(`*** Can't find ${w[0]}: ${NAME[r.why] || r.why}`); return; } s.p(`Server:  ${r.server ? str4(r.server) : '-'}`); s.p(''); s.p(`Name:    ${w[0]}`); s.p(`Address: ${str4(r.ip)}`); },
  *telnet(s, w) { const a = parse4(w[0] || ''); if (a === null) { s.err('Usage: telnet <address> [port]'); return; } yield* remote(s, s.net, s.d, a, 'telnet', { port: +w[1] || undefined }); }, *ssh(s, w) { const [u, h] = (w[0] || '').includes('@') ? w[0].split('@') : [undefined, w[0]], a = parse4(h || ''); if (a === null) { s.err('Usage: ssh user@address'); return; } yield* remote(s, s.net, s.d, a, 'ssh', { user: u, vrp: false, port: w[1] === '-p' ? +w[2] || undefined : undefined }); },
  snmpget: (s, w) => snmpCmd(s, w, 'get'), snmpwalk: (s, w) => snmpCmd(s, w, 'walk'), snmpset: (s, w) => snmpCmd(s, w, 'set'),
  traffic(s, w) { const g = s.d.host.gen?.[0]; if (w[0] === 'stop') { if (g) g.on = false; s.net.touch(); s.p('The stream is stopped.'); return; } if (w[0]) { const a = parse4(w[0]), m = +w[1]; if (a === null || !(m > 0)) { s.err('Usage: traffic <address> <Mbit/s> [dscp] | traffic stop'); return; } s.d.host.gen = [{ on: true, dst: a, kbps: m * 1000, size: 1000, dscp: +w[2] || 0 }]; s.net.touch(); s.net.sync(); } const f = s.net.qos?.flows.find(x => x.h === s.d); if (!f) { s.p('No stream is running.'); return; } s.p(`To ${strIp(f.dst)}: ${f.kbps / 1000} Mbit/s sent, ${Math.round(f.got / 10) / 100} Mbit/s arrive`); for (const x of f.drops) s.p(`  ${x.dev.name} ${x.port}: ${Math.round(x.kbps / 10) / 100} Mbit/s lost (${x.why})`); },
  dnsserver(s, w) { const v = s.d.host.svc?.dns; if (!v) { s.err('This device has no DNS service.'); return; } if (w[0] === 'start' || w[0] === 'stop') { v.on = w[0] === 'start'; s.p(`DNS server ${v.on ? 'started' : 'stopped'}.`); } else if (w[0] === 'add' && parse4(w[2] || '') !== null) { v.rec = v.rec.filter(x => x.n !== w[1]); v.rec.push({ n: w[1], ip: parse4(w[2]) }); s.p(`Record ${w[1]} -> ${w[2]} added.`); } else if (w[0] === 'del') v.rec = v.rec.filter(x => x.n !== w[1]); else if (w[0] === 'list') { for (const x of v.rec) s.p(`${x.n.padEnd(30)} A  ${str4(x.ip)}`); s.p(v.on ? '(running)' : '(stopped)'); } else s.err('Usage: dnsserver {start | stop | add <name> <ip> | del <name> | list}'); s.net.emit('change', s.d); },
  httpserver: (s, w) => svc(s, 'http', w, 80), ftpserver: (s, w) => svc(s, 'ftp', w, 21), tftpserver: (s, w) => svc(s, 'tftp', w, 69), hostname: s => s.p(s.d.name),
};
