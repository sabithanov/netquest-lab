// Every command of every table is built from its own grammar and run on a device of a fitting kind: nothing may crash,
// and what lands in the configuration must be readable again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Lab } from './helper.mjs';
import { CMDS, Vrp, loadConfig } from '../js/engine/index.js';
import { closure } from '../js/engine/grammar.js';

const V = { ip: '10.1.2.3', mask: '24', masklen: '24', wild: '0.0.0.255', wildfull: '0.0.0.255', ip6: '2001:DB8::1', ip6p: '2001:DB8::1/64', ipp: '10.1.2.0/24', area: '1', mac: '00e0-fc12-3456', time: '08:00', hms: '08:00:00', word: 'abc', text: 'some text', vlans: '10 to 12', int: '5', asn: '65001', comm: '100:1' };
const byName = { p: 'Secret@11', k: 'Secret@11', q: '5', v: 'abc', re: '^100$', u: 'user1', sa: 'www', sb: '99', da: 'telnet', db: '100', g: undefined };
function lines(c, ifn, all) {                                                    // several texts per command: every branch once
  const out = [], n = c.nfa;
  const walk = (s, words, depth, seen) => { if (out.length >= all || depth > 16) return; const { edges, end } = closure(n, s); if (end) out.push(words.join(' ')); const mix = [...edges].sort(() => 0); for (const g of mix) { const key = s + '>' + g.to; if (seen.has(key)) continue; const w = g.lit ?? (g.type === 'range' ? String(Math.min(g.hi, Math.max(g.lo, g.par === 'pref' ? 70 : g.lo + (g.par === 'v' && g.hi > 4096 ? 4096 : 1)))) : g.type === 'if' ? ifn : g.type === 'word' && byName[g.par] !== undefined ? byName[g.par] : V[g.type]); walk(g.to, [...words, w], depth + 1, new Set([...seen, key])); } };
  walk(n.s, [], 0, new Set()); return out;
}
const open = { if: ['interface g0/0/1', 'interface vlanif 10', 'interface eth-trunk 1', 'interface tunnel0/0/1', 'interface dialer 1', 'interface s0/0/0', 'interface g0/0/1.10'], vlan: ['vlan 10'], ospf: ['ospf 1'], area: ['ospf 1\narea 1'], ospfv3: ['ospfv3 1'], area6: ['ospfv3 1\narea 1'], isis: ['isis 1'], rip: ['rip 1'], ripng: ['ripng 1'], bgp: ['bgp 100\npeer 10.1.2.3 as-number 200'], af4: ['bgp 100\npeer 10.1.2.3 as-number 200\nipv4-family unicast'], region: ['stp region-configuration'], acl: ['acl 2001', 'acl 3001', 'acl 4001'], aaa: ['aaa'], scheme: ['aaa\nauthentication-scheme s1'], domain: ['aaa\ndomain d1'], uicon: ['user-interface con 0'], uivty: ['user-interface vty 0 4'], pool: ['ip pool abc'], routepol: ['route-policy abc permit node 10'], classifier: ['traffic classifier abc'], behavior: ['traffic behavior abc'], tpolicy: ['traffic policy abc'], pg: ['port-group abc\ngroup-member g0/0/1 to g0/0/2'], ipsecprop: ['ipsec proposal abc'], ikeprop: ['ike proposal 5'], ikepeer: ['ike peer abc'], ipsecpol: ['ipsec policy abc 10 manual'], zone: ['firewall zone name abc\nset priority 60'], secpolicy: ['security-policy'], secrule: ['security-policy\nrule name abc'], natpolicy: ['nat-policy'], natrule: ['nat-policy\nrule name abc'], izpolicy: ['policy interzone trust untrust outbound'], izrule: ['policy interzone trust untrust outbound\npolicy 1'], natizone: ['nat-policy interzone trust untrust outbound'], addrset: ['ip address-set abc type object'], natgroup: ['nat address-group abc 0'], wlan: ['wlan'], apgroup: ['wlan\nap-group name abc'], apid: ['wlan\nap-id 0 ap-mac 00e0-fc12-3456'], secprof: ['wlan\nsecurity-profile name abc'], ssidprof: ['wlan\nssid-profile name abc'], vapprof: ['wlan\nvap-profile name abc'], regprof: ['wlan\nregulatory-domain-profile name abc'], bfd: ['bfd'], bfds: ['bfd\nquit\nbfd abc bind peer-ip 10.1.2.3'], nqa: ['nqa test-instance abc abc'], dhcpgroup: ['dhcp server group abc'], sys: [''], user: [''], cfg: ['ospf 1'], any: [''] };
const skip = /^(reboot|quit|return|save|system-view|reset saved|delete|ftp|telnet|stelnet|tftp|undo interface|run|vlan batch|port-group|.*<line)/;

export const every = models => test('no command crashes: ' + models.join(', '), () => {
  let n = 0, refused = 0; const crash = [], reload = [];
  for (const model of models) {
    const L = new Lab(); L.add(model, 'X'); L.add('AR2220', 'Y'); const x = L.net.byName('X'); L.net.plug(L.net.freePort(x), L.net.port(L.net.byName('Y'), 'GE0/0/0')); { const s = new Vrp(L.net, x); s.ready = true; s.quiet = true; s.out = () => {}; for (const q of 'system-view\nipv6\ndhcp enable\nvlan 10\nquit\nacl 3000\nquit\ntraffic policy abc\nquit\nip pool abc\nquit\ninterface eth-trunk 5\nquit'.split('\n')) { const g = s.run(q); while (!g.next('y').done); } if (s.cand) { x.cfg = structuredClone(s.cand); } } const base = structuredClone(x.cfg);
    for (const c of CMDS) {
      if (c.auto || skip.test(c.p)) continue; const v = c.v.find(q => open[q]) || c.v[0]; if (!open[v]) continue;
      for (const pre of open[v]) for (const l of lines(c, pre.match(/interface (\S+(?: \d+)?)$/)?.[1]?.replace(' ', '') || (model === 'CE6800' ? 'ge1/0/1' : model === 'NE40E' ? 'e3/0/1' : 'g0/0/1'), 14)) {
        x.cfg = structuredClone(base); x.epoch++; const s = new Vrp(L.net, x); s.ready = true; s.quiet = true; s.out = () => {}; let step = '';
        const go = t => { for (const q of t.split('\n')) { step = q; const g = s.run(q); let r = g.next(), k = 0; while (!r.done && k++ < 60) r = g.next(typeof r.value === 'object' ? 'y' : undefined); } };
        try { if (v !== 'user') { go('system-view'); if (pre) go(pre); } if (c.when && !c.when(s)) continue; go(l); n++; if (s.failed) refused++; if (v !== 'user' && !/^display|^ping|^tracert/.test(l) && !s.failed) { s.commit?.(); L.net.sync(); const a = L.net.text(x).join('\n'), bad = loadConfig(L.net, x, a), b = L.net.text(x).join('\n'); if (bad.length) reload.push(`${model} [${v}] ${l} -> ${JSON.stringify(bad[0])}`); else if (a !== b) reload.push(`${model} [${v}] ${l}: text differs`); } }
        catch (e) { crash.push(`${model} [${v}] ${step}: ${e.message} ${(e.stack || '').split('\n')[1]?.trim()}`); }
      }
    }
  }
  console.log(`${n} command lines, ${refused} refused, ${crash.length} crashes, ${reload.length} not reloadable, ${CMDS.length} forms`);
  assert.deepEqual([...new Set(crash)].slice(0, 40), []); assert.deepEqual([...new Set(reload)].slice(0, 40), []);
});
