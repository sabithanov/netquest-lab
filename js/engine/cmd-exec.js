// Commands that do something at once: moving between views, save, reboot, ping, tracert, telnet, files, reset.
import { remoteAaa } from './aaa.js';
import { userOk } from './mgmt.js';
import { acl } from './l3.js';
import { def, Vrp } from './vrp.js';
import { put, del, get, has, kids, list, configText, copy } from './config.js';
import { strIp, str4 } from './ip.js';
import { ping, trace, connect } from './l3.js';
import { resolve } from './services.js';
import { cipher, pwEq } from './cmd-config.js';

const AR = s => s.d.m.os === 'ar', CM = s => !!s.d.m.commit;
const pad = (t, n) => String(t).padEnd(n);

def('user', 'system-view', s => { s.p('Enter system view, return user view with Ctrl+Z.'); s.begin(); s.view = { k: 'sys' }; });
def('user', 'system-view immediately', s => { s.p('Enter system view, return user view with return command.'); s.begin(); s.now = true; s.view = { k: 'sys' }; }, { when: CM });
def('user', 'quit', s => { s.leave = true; if (s.via === 'console') { s.p('  Configuration console exit, please press any key to log on'); s.ready = false; s.leave = false; } });
function* leaveCand(s, to) {
  if (s.dirtyCand()) { const a = yield* s.ask('Warning: Uncommitted configurations found. Are you sure to commit them before exiting? [Y(yes)/N(no)/C(cancel)]:'); if (/^\s*c/i.test(a)) return; if (/^\s*n/i.test(a)) s.cand = null; else s.commit(); }
  s.cand = null; to();
}
def('cfg', 'quit', s => { if (s.view.k === 'sys' && s.cand) return leaveCand(s, () => { s.view = { k: 'user' }; }); s.up(); });
def('cfg', 'return', s => { if (s.cand) return leaveCand(s, () => { s.view = { k: 'user' }; }); s.view = { k: 'user' }; });
def('cfg', 'commit [description <x:text>]', s => { if (!s.dirtyCand()) { s.p('Info: No configurations to commit.'); return; } s.commit(); }, { when: CM });
def('cfg', 'clear configuration candidate', s => { s.cand = copy(s.d.cfg); s.candCh = false; s.view = { k: 'sys' }; }, { when: CM });

// ---------------------------------------------------------------- save, reboot, files
function* save(s) {
  if (s.dirtyCand()) s.p('Warning: There are uncommitted configurations; they are not saved.');
  if (AR(s)) {
    s.p('  The current configuration will be written to the device. '); if (!(yield* s.yes('  Are you sure to continue? (y/n)[n]:'))) return;
    s.p('  It will take several minutes to save configuration file, please wait.......'); yield 500; s.net.save(s.d); s.p('  Configuration file had been saved successfully'); s.p('  Note: The configuration file will take effect after being activated'); return;
  }
  s.p(CM(s) ? 'Warning: The current configuration will be written to the device.' : 'The current configuration will be written to the device.'); if (!(yield* s.yes('Are you sure to continue?[Y/N]'))) return;
  s.p('Now saving the current configuration to the slot 0.'); yield 400; s.net.save(s.d); s.p('Save the configuration successfully.');
}
def('any', 'save [all] [<f:word>]', s => save(s)); def('any', 'save logfile', s => s.p('Info: Save logfile successfully.'));
def('user', 'reboot [fast]', function* (s, a) {
  s.p('Info: The system is now comparing the configuration, please wait.'); yield 200;
  if (!a.fast) { if (s.net.unsaved(s.d)) { if (yield* s.yes('Warning: All the configuration will be saved to the configuration file for the next startup:, Continue?[Y/N]:')) { s.net.save(s.d); s.p('Now saving the current configuration to the slot 0.'); yield 300; s.p('Save the configuration successfully.'); } } if (!(yield* s.yes('System will reboot! Continue?[Y/N]:'))) return; }
  s.p('Info: system is rebooting ,please wait...'); yield 200; s.net.reboot(s.d);
});
def('user', 'reset saved-configuration', function* (s) { if (yield* s.yes('Warning: The action will delete the saved configuration in the device.\nThe configuration will be erased to reconfigure. Continue? [Y/N]:')) { s.d.saved = null; s.p('Warning: Now clearing the configuration in the device.'); yield 300; s.p('Info: Succeeded in clearing the configuration in the device.'); } });
def('user', 'startup saved-configuration <f:word>', (s, a) => { s.p('Info: Succeeded in setting the configuration for booting system.'); s.d.startup = a.f; }); def('user', 'startup system-software <f:word>', s => s.note('startup system-software'));
export function files(d, save) {
  const l = [{ n: d.m.os === 'ar' ? 'ar2220-' + d.m.rel.toLowerCase() + '.cc' : (d.m.fam || d.m.full).toLowerCase() + '-' + d.m.rel.toLowerCase() + '.cc', s: 126352384 }, { n: 'portalpage.zip', s: 121802 }, { n: 'statemach.efs', s: 2263 }];
  if (d.saved) l.push({ n: 'vrpcfg.zip', s: save(d.saved).join('\n').length, t: d.savedAt }); for (const [n, v] of Object.entries(d.flash || {})) l.push({ n, s: v.length, t: Date.now() }); return l;
}
const cfgT = s => c => configText(c);
def('user', 'dir [<f:word>]', s => {
  s.p('Directory of flash:/'); s.p(''); s.p('  Idx  Attr     Size(Byte)  Date        Time(LMT)  FileName '); files(s.d, cfgT(s)).forEach((f, i) => { const t = new Date(f.t || 1652345678000); s.p(`${String(i).padStart(5)}  -rw-  ${String(f.s).toLocaleString().padStart(12)}  ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][t.getMonth()]} ${String(t.getDate()).padStart(2, '0')} ${t.getFullYear()} ${t.toTimeString().slice(0, 8)}   ${f.n} `); }); s.p(''); s.p('1,090,732 KB total (784,464 KB free)');
});
def('user', 'more <f:word>', (s, a) => { if (/vrpcfg/.test(a.f) && s.d.saved) for (const l of s.net.text(s.d, s.d.saved)) s.p(l); else if (s.d.flash?.[a.f] !== undefined) s.p(s.d.flash[a.f]); else s.err('File can not be found.'); });
def('user', 'delete [/unreserved] [/force] <f:word>', function* (s, a) { const have = s.d.flash?.[a.f] !== undefined || (a.f === 'vrpcfg.zip' && s.d.saved); if (!have) { s.err('File can not be found.'); return; } if (yield* s.yes(`Delete flash:/${a.f}?[Y/N]:`)) { if (a.f === 'vrpcfg.zip') s.d.saved = null; else delete s.d.flash[a.f]; s.p('Info: Deleting file flash:/' + a.f + '...succeeded.'); } });
def('user', 'copy <a:word> <b:word>', (s, a) => { const src = s.d.flash?.[a.a] ?? (a.a === 'vrpcfg.zip' && s.d.saved ? configText(s.d.saved).join('\n') : null); if (src === null || src === undefined) { s.err('The source file does not exist.'); return; } (s.d.flash ??= {})[a.b] = src; s.p(`Info: Copied file flash:/${a.a} to flash:/${a.b}...Done.`); }); def('user', 'rename <a:word> <b:word>', (s, a) => { if (s.d.flash?.[a.a] === undefined) { s.err('The source file does not exist.'); return; } s.d.flash[a.b] = s.d.flash[a.a]; delete s.d.flash[a.a]; s.p('Info: Rename file succeeded.'); }); def('user', 'pwd', s => s.p('flash:'));

// ---------------------------------------------------------------- terminal
def('user', 'terminal {monitor|logging|debugging|trapping}', s => { s.mon = true; s.p('Info: Current terminal monitor is on.'); }); def('user', 'undo terminal {monitor|logging|debugging|trapping}', s => { s.mon = false; s.p('Info: Current terminal monitor is off.'); });
def('any', 'screen-length <n:0-512> temporary', (s, a) => { s.pageLen = a.n; s.p('Info: The configuration takes effect on the current user terminal interface only.'); }); def('any', 'undo screen-length temporary', s => { s.pageLen = 24; }); def('user', 'language-mode {chinese|english}', function* (s) { if (yield* s.yes('Change language mode, confirm? [Y/N]:')) s.p('Info: The device output stays in English.'); }); def('user', 'super [<l:0-15>]', s => s.p('Now user privilege is level 15.'));
const ck = (s, a, t) => { put(s.d.cfg, 'clock timezone', t, { n: a.n, add: !!a.add, off: a.t }); }; for (const v of ['user', 'sys']) { def(v, 'clock timezone <n:word> {add|minus} <t:hms>', ck); def(v, 'clock timezone <n:word> {add|minus} <h:0-13>', (s, a) => put(s.d.cfg, 'clock timezone', `clock timezone ${a.n} ${a.add ? 'add' : 'minus'} ${String(a.h).padStart(2, '0')}:00:00`, { n: a.n, add: !!a.add, off: a.h + ':00:00' })); }
def('user', 'undo clock timezone', s => { del(s.d.cfg, 'clock timezone'); }); def('user', 'clock datetime <t:hms> <d:word>', (s, a) => { const x = Date.parse(`${a.d.replace(/\//g, '-')}T${a.t.padStart(8, '0')}`); if (Number.isNaN(x)) { s.err("Error: Wrong parameter found at '^' position."); return; } s.d.clk = x - Date.now(); }); def('user', 'clock daylight-saving-time <x:text>', (s, a, t) => s.note(t));

// ---------------------------------------------------------------- ping, tracert
export const whyRu = r => r;
function* doPing(s, a) {
  const d = s.d; s.net.sync(); let dst = a.ip ?? a.ip6, name = null;
  if (a.host !== undefined) { const r = resolve(s.net, d, a.host); if (r.why) { yield 400; s.err(`Error: Unknown host ${a.host}.`); return; } dst = r.ip; name = a.host; }
  if (a.vpn && !d.cfg.s['vpn ' + a.vpn]) { s.err('The VPN instance does not exist.'); return; }
  if (a.src !== undefined && !(a.vpn ? d.vown.get(a.vpn) : d.own)?.has(a.src)) { s.err('Error: The source address does not belong to this device.'); return; }
  const n = a.c ?? 5, size = a.s ?? 56, T = strIp(dst); s.p(name ? `  PING ${name} (${T}): ${size}  data bytes, press CTRL_C to break` : `  PING ${T}: ${size}  data bytes, press CTRL_C to break`); const tm = []; let last = null;
  for (let k = 1; k <= n; k++) {
    s.net.sync(); const r = ping(s.net, d, dst, { src: a.src, ttl: a.h, vpn: a.vpn, via: a.if ? d.ifs.get(a.if) : undefined, dscp: a.tos !== undefined ? a.tos >> 2 : undefined }); last = r; s.net.emit('packet', { from: d, r, kind: 'icmp' });
    if (r.ok) { const far = r.out?.hops?.length || 1, ms = r.dev.kind === 'cloud' && !r.dev.own.has(dst) ? 60 + (k * 13) % 40 : (k === 1 ? 20 : 0) + 10 * far + (k * 7) % 10; tm.push(ms); yield k === 1 ? 150 : 220; s.p(`    Reply from ${T}: bytes=${size} Sequence=${k} ttl=${r.ttl} time=${ms} ms`); } else { yield 700; s.p('    Request time out'); }
  }
  s.p(''); s.p(`  --- ${name || T} ping statistics ---`); s.p(`    ${n} packet(s) transmitted`); s.p(`    ${tm.length} packet(s) received`); s.p(`    ${((n - tm.length) / n * 100).toFixed(2)}% packet loss`); if (tm.length) s.p(`    round-trip min/avg/max = ${Math.min(...tm)}/${Math.round(tm.reduce((x, y) => x + y, 0) / tm.length)}/${Math.max(...tm)} ms`); s.p('');
  if (!tm.length && last) s.net.emit('fail', { d, dst, r: last });
}
const PO = '(-c <c:1-1000>|-s <s:20-9600>|-a <src:ip>|-t <t:0-65535>|-m <m:1-10000>|-i <if:if>|-h <h:1-255>|-n|-q|-f|-d|-r|-v|-vpn-instance <vpn:word>|-tos <tos:int>)*';
def('any', `ping [ip] ${PO} <ip:ip>`, doPing); def('any', `ping [ip] ${PO} <host:word>`, (s, a) => (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(a.host) && /[a-z]/i.test(a.host) || s.cfg.e['ip host ' + a.host] ? doPing(s, a) : void s.err(`Error: Wrong parameter found: ${a.host}`)));
def('any', 'ping ipv6 (-c <c:1-1000>|-s <s:20-9600>|-a <src:ip6>|-m <m:int>|-vpn-instance <vpn:word>)* <ip6:ip6> [-i <if:if>]', doPing);
function* doTrace(s, a) {
  const d = s.d; s.net.sync(); let dst = a.ip ?? a.ip6; if (a.host !== undefined) { const r = resolve(s.net, d, a.host); if (r.why) { s.err(`Error: Unknown host ${a.host}.`); return; } dst = r.ip; } const T = strIp(dst);
  s.p(` traceroute to  ${T}(${T}), max hops: ${a.m ?? 30} ,packet length: 40,press CTRL_C to break `); s.p(''); let k = 0;
  for (const h of trace(s.net, d, dst, a.m ?? 30, { src: a.src, vpn: a.vpn })) { k++; if (h.ip === null) { yield 900; s.p(` ${k}  *  *  * `); } else { yield 250; s.p(` ${k} ${strIp(h.ip)} ${10 * k + (k * 7) % 20} ms  ${10 * k + (k * 3) % 10} ms  ${10 * k + (k * 5) % 10} ms `); } }
}
def('any', 'tracert (-a <src:ip>|-m <m:1-255>|-f <f:int>|-p <p:int>|-q <q:int>|-w <w:int>|-vpn-instance <vpn:word>|-name)* <ip:ip>', doTrace); def('any', 'tracert <host:word>', (s, a) => doTrace(s, a)); def('any', 'tracert ipv6 (-a <src:ip6>|-m <m:1-255>)* <ip6:ip6>', doTrace);

// ---------------------------------------------------------------- telnet, SSH
export function vtyCheck(net, d, svc) {                                           // may somebody log in to this device?
  const c = d.cfg, v = c.s['uivty 1'], in_ = get(v, 'protocol inbound')?.v || (d.m.os === 'ce' ? 'ssh' : ['usg6'].includes(d.m.os) ? 'ssh' : 'telnet'), mode = get(v, 'authentication-mode')?.v || (get(v, 'set authentication password') ? 'password' : null);
  if (svc === 'telnet') { const on = has(c, 'telnet server enable') || (!has(c, 'undo telnet server enable') && ['ar', 'sw'].includes(d.m.os)); if (!on) return { why: 'refused' }; }
  else { if (!has(c, 'stelnet server enable')) return { why: 'refused' }; if (!has(c, '$key rsa') && !has(c, '$key dsa') && !has(c, '$key ecc')) return { why: 'nokey' }; }
  if (in_ !== 'all' && in_ !== svc) return { why: 'proto' }; if (!mode) return { why: 'noauth' }; if (svc === 'ssh' && mode !== 'aaa') return { why: 'noaaa' };
  return { mode, v };
}
export function login(d, svc, mode, u, p, net) {
  const v = d.cfg.s['uivty 1'], lv0 = get(v, 'user privilege level')?.v ?? 0; if (mode === 'none') return { ok: true, lv: lv0 };
  if (mode === 'password') { const x = get(v, 'set authentication password'); return x && pwEq(x.v, p) ? { ok: true, lv: lv0 } : { ok: false }; }
  if (net) { const r = remoteAaa(net, d, u, p); if (r) return r.ok ? { ok: true, lv: r.lv ?? 15, by: r.by } : { ok: false, by: r.by }; }
  const x = get(d.cfg.s['aaa 1'], 'local-user ' + u); if (!x || !pwEq(x.pass, p) || !userOk(d, x) || !(x.svc || []).includes(svc)) return { ok: false };
  if (svc === 'ssh') { const q = get(d.cfg, 'ssh user ' + u), df = get(d.cfg, 'ssh authentication-type default'); const t = q?.auth || (df ? (df.all ? 'all' : 'password') : null); if (!['password', 'all', 'password-rsa'].includes(t)) return { ok: false, why: 'sshuser' }; if (q?.svc && !['stelnet', 'all'].includes(q.svc)) return { ok: false, why: 'sshsvc' }; }
  return { ok: true, lv: x.lv ?? 0 };
}
// used by VRP devices and by the PCs
export function* remote(s, net, d, dst, svc, o = {}) {
  const T = str4(dst), vrp = o.vrp !== false, port = o.port ?? (svc === 'telnet' ? 23 : 22); net.sync(); const cs = d.cfg && get(d.cfg, `${svc === 'telnet' ? 'telnet' : 'ssh'} client-source`)?.if, src = o.src ?? (cs ? d.ifs.get(cs)?.ip[0]?.a : undefined);
  if (vrp && svc === 'telnet') { s.p('  Press CTRL_] to quit telnet mode'); s.p(`  Trying ${T} ...`); } else if (vrp) { s.p(`Trying ${T} ...`); s.p('Press CTRL+K to abort'); }
  const t = connect(net, d, dst, port, { src }); net.emit('packet', { from: d, r: t, kind: svc }); yield 300;
  const bad = m => { s.err(vrp ? (svc === 'telnet' ? "  Error: Can't connect to the remote host" : 'Error: Failed to connect to the remote host.') : `${svc}: connect to host ${T}: ${m}`); };
  if (!t.ok) { yield 900; bad('Connection timed out'); net.emit('fail', { d, dst, r: t }); return null; } const r = t.dev; if (!r.cfg) { bad('Connection refused'); return null; }
  if ((get(r.cfg, `${svc} server port`)?.v ?? (svc === 'telnet' ? 23 : 22)) !== port) { bad('Connection refused'); return null; } const sa = get(r.cfg, `${svc} server acl`)?.x; if (sa && acl(r, sa, { src: t.src, dst, proto: 'tcp', dp: port }) !== 'permit') { bad('Connection refused'); return null; }
  const c = vtyCheck(net, r, svc); if (c.why) { if (c.why === 'refused') { bad('Connection refused'); return null; } if (vrp) s.p(`  Connected to ${T} ...`); yield 200; s.err(vrp ? '  Error: The remote host closed the connection.' : `Connection closed by ${T}`); s.hint?.(c.why, r); return null; }
  s.p(vrp ? `${svc === 'telnet' ? '  ' : ''}Connected to ${T} ...` : ''); let user = o.user, ok = null;
  if (svc === 'ssh') { if (user === undefined) user = yield* s.ask('Please input the username:'); const kn = (d.known ??= {}); if (!kn[T]) { if (vrp) { if (!has(d.cfg, 'ssh client first-time enable')) { s.err("Error: Failed to verify the server's public key."); s.p('Please run the command "ssh client first-time enable"to enable the first-time access function and try again.'); return null; } s.p('The server is not authenticated. Continue to access it? (y/n)[n]:y'); s.p("Save the server's public key? (y/n)[n]:y"); s.p(`The server's public key will be saved with the name ${T}. Please wait...`); yield 300; } kn[T] = true; } }
  if (c.mode === 'none') ok = { ok: true, ...login(r, svc, 'none') };
  for (let k = 0; !ok && k < 3; k++) {
    if (svc === 'telnet' && k === 0) { s.p(''); s.p('Login authentication'); s.p(''); s.p(''); } let u = user;
    if (c.mode === 'aaa' && svc === 'telnet') u = yield* s.ask('Username:'); const p = yield* s.ask(svc === 'ssh' ? (vrp ? 'Enter password:' : `${u}@${T}'s password:`) : 'Password:', true); const x = login(r, svc, c.mode, u, p, net); if (x.ok) { ok = x; user = u; } else { yield 300; s.err(svc === 'ssh' && !vrp ? 'Permission denied, please try again.' : c.mode === 'aaa' ? 'Error: Local authentication is rejected' : 'Error: Failed to authenticate.'); }
  }
  if (!ok) { s.p(vrp ? '  The connection was closed by the remote host' : `${user}@${T}: Permission denied.`); return null; }
  const v = new Vrp(net, r, { via: svc, from: t.src, user, level: ok.lv }); s.p('Info: The max number of VTY users is 5, and the number'); s.p('      of current VTY users on line is 1.'); s.p(`      The current login time is ${new Date().toISOString().slice(0, 19).replace('T', ' ')}.`); s.push?.(v); net.emit('login', { d: r, svc, from: d }); const ae = get(r.cfg.s['uivty 1'], 'auto-execute command')?.x; if (ae) { v.out = x => s.out?.(x); const g = v.run(ae); let q = g.next(); while (!q.done && !q.value?.ask) { yield q.value; q = g.next(); } }
  return v;
}
def('user', 'telnet [-a <src:ip>] <ip:ip> [<port:int>]', function* (s, a) { if (a.src !== undefined && !s.d.own.has(a.src)) { s.err('Error: The source address does not belong to this device.'); return; } yield* remote(s, s.net, s.d, a.ip, 'telnet', { src: a.src, port: a.port }); });
def('user sys', 'stelnet [-a <src:ip>] <ip:ip> [<port:int>]', function* (s, a) { yield* remote(s, s.net, s.d, a.ip, 'ssh', { src: a.src, port: a.port }); });
def('user sys', '{ssh|sftp|scp} <x:text>', (s, a, t) => { s.out?.(`[NetQuest Lab] "${t}": use "stelnet <address>" for SSH; SFTP and SCP are not simulated.`, 'note'); });

// ---------------------------------------------------------------- FTP and TFTP clients
function srvFiles(d) { return d.host?.svc?.ftp?.files || (d.flash ??= {}); }
def('user', 'ftp <ip:ip> [<port:int>]', function* (s, a) {
  const T = str4(a.ip); s.net.sync(); s.p(`Trying ${T} ...`); s.p('Press CTRL+K to abort'); const t = connect(s.net, s.d, a.ip, 21); s.net.emit('packet', { from: s.d, r: t, kind: 'ftp' }); yield 400;
  const on = t.ok && (t.dev.host?.svc?.ftp?.on || (t.dev.cfg && has(t.dev.cfg, 'ftp server enable'))); if (!on) { s.err('Error: Failed to connect to the remote host.'); return; }
  s.p(`Connected to ${T}.`); s.p('220 FtpServerTry FtpD for free'); const u = yield* s.ask(`User(${T}:(none)):`), p = yield* s.ask('Enter password:', true); s.p('331 Password required for ' + (u || 'anonymous') + '.');
  if (t.dev.cfg) { const x = get(t.dev.cfg.s['aaa 1'], 'local-user ' + u); if (!x || !pwEq(x.pass, p) || !(x.svc || []).includes('ftp')) { s.err('530 Login incorrect.'); return; } } s.p('230 User logged in.'); const R = () => (t.dev.cfg ? { ...srvFiles(t.dev), ...(t.dev.saved ? { 'vrpcfg.zip': configText(t.dev.saved).join('\n') } : {}) } : srvFiles(t.dev));
  for (;;) {
    const l = (yield* s.ask(`[${s.sysname()}-ftp]`)).trim(), w = l.split(/\s+/), c = w[0].toLowerCase(); if (!l) { if (s.quiet) return; continue; } if (/^(bye|quit|q|close|disconnect)$/.test(c)) { s.p('221 Goodbye.'); return; }
    if (!s.net.running(t.dev)) { s.err('Error: The connection was closed.'); return; }
    if (c === '?' || c === 'help') s.p('  dir  ls  get <file> [name]  put <file> [name]  delete <file>  bye'); else if (c === 'dir' || c === 'ls') { s.p('200 Port command okay.'); s.p('150 Opening ASCII mode data connection for *.'); for (const [n, v] of Object.entries(R())) s.p(c === 'ls' ? n : `-rwxrwxrwx  1        nogroup  ${pad(v.length, 8)} ${new Date().toDateString().slice(4)}  ${n}`); s.p('226 Transfer finished successfully. Data connection closed.'); }
    else if (c === 'get') { const v = R()[w[1]]; if (v === undefined) { s.err('550 File not found.'); continue; } s.p('150 Opening BINARY mode data connection.'); yield 300; if (/^vrpcfg/.test(w[2] || w[1])) s.d.flash = { ...s.d.flash, ['remote-' + w[1]]: v }; else (s.d.flash ??= {})[w[2] || w[1]] = v; s.p('226 Transfer finished successfully. Data connection closed.'); s.p(`FTP: ${v.length} byte(s) received in 0.300 second(s).`); }
    else if (c === 'put') { const v = s.d.flash?.[w[1]] ?? (w[1] === 'vrpcfg.zip' && s.d.saved ? configText(s.d.saved).join('\n') : undefined); if (v === undefined) { s.err('Error: The local file does not exist.'); continue; } s.p('150 Opening BINARY mode data connection.'); yield 300; srvFiles(t.dev)[w[2] || w[1]] = v; s.p('226 Transfer finished successfully. Data connection closed.'); s.p(`FTP: ${v.length} byte(s) sent in 0.300 second(s).`); s.net.emit('files', t.dev); }
    else if (c === 'delete') { if (srvFiles(t.dev)[w[1]] === undefined) s.err('550 File not found.'); else { delete srvFiles(t.dev)[w[1]]; s.p('250 File deleted.'); } } else if (/^(binary|ascii|passive|cd|pwd|verbose)$/.test(c)) s.p('200 Command okay.'); else s.err("Error: Unrecognized command found at '^' position.");
  }
});
def('user', 'tftp <ip:ip> {get|put} <f:word> [<g:word>]', function* (s, a) {
  s.net.sync(); const t = connect(s.net, s.d, a.ip, 69, { proto: 'udp' }); s.net.emit('packet', { from: s.d, r: t, kind: 'tftp' }); s.p('Info: Transfer file in binary mode.'); yield 300;
  if (!t.ok || !(t.dev.host?.svc?.tftp?.on)) { yield 900; s.err('Error: The remote server does not respond.'); return; } const F = t.dev.host.svc.ftp.files;
  if (a.get) { if (F[a.f] === undefined) { s.err('Error: The file does not exist on the server.'); return; } s.p(`Downloading the file from the remote TFTP server. Please wait...`); yield 400; (s.d.flash ??= {})[a.g || a.f] = F[a.f]; s.p('TFTP: Downloading the file successfully.'); s.p(`      ${F[a.f].length} byte(s) received in 1 second.`); }
  else { const v = s.d.flash?.[a.f] ?? (a.f === 'vrpcfg.zip' && s.d.saved ? configText(s.d.saved).join('\n') : undefined); if (v === undefined) { s.err('Error: The local file does not exist.'); return; } s.p('Uploading the file to the remote TFTP server. Please wait...'); yield 400; F[a.g || a.f] = v; s.p('TFTP: Uploading the file successfully.'); s.p(`      ${v.length} byte(s) sent in 1 second.`); s.net.emit('files', t.dev); }
});

// ---------------------------------------------------------------- reset
def('user', 'reset arp {all|dynamic|interface <if:if>}', function* (s) { if (yield* s.yes('Warning: This operation will reset all static and dynamic ARP entries, and clear the configurations of all static ARP, continue?[Y/N]:')) s.d.rt.arp = {}; }); def('user', 'reset mac-address', s => { s.d.rt.mac = {}; }); def('user sys', 'undo mac-address [<x:text>]', s => { s.d.rt.mac = {}; });
def('user', 'reset nat session {all|<x:text>}', function* (s) { if (yield* s.yes('Warning:The current all NAT sessions will be deleted.\nAre you sure to continue?[Y/N]')) s.d.rt.nat = []; }); def('user', 'reset firewall session table [<x:text>]', s => { s.d.rt.fws.clear(); }); def('user', 'reset ospf [<p:1-65535>] {process|counters} [<x:text>]', function* (s, a) { if (a.process && !(yield* s.yes('Warning: The OSPF process will be reset. Continue? [Y/N]:'))) return; s.d.seen = null; s.net.touch(); });
def('user', 'reset bgp <x:text>', s => { if (s.d.seen) s.d.seen.bgp = {}; s.net.touch(); }); def('user', 'refresh bgp <x:text>', s => s.net.touch()); def('user', 'reset {isis|rip|vrrp|stp|counters|traffic|dhcp|ip|ike|ipsec|pppoe-server|logbuffer|recycle-bin|acl} [<x:text>]', (s, a) => { if (a.acl) s.d.rt.hits = {}; if (a.ip) s.d.rt.leases = []; if (a.logbuffer) s.d.logbuf = []; if (a.dhcp) s.d.rt.dhcps = null; s.net.touch(); });
def('sys user', 'run <x:text>', function* (s, a) { const v = s.view; s.view = { k: 'user' }; yield* s.run(a.x); if (s.view.k === 'user') s.view = v; });
export { ping, trace, has, kids, list, cipher };
