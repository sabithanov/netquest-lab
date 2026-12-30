import test from 'node:test';
import assert from 'node:assert/strict';
import { Lab } from './helper.mjs';
import { joinGroup, stream, received, IP } from '../js/engine/index.js';

const G = n => 'GigabitEthernet0/0/' + n, sys = 'system-view\n', yes = assert.match, g = IP.parse4('239.1.1.1');
// MCS - R1 - R2 - R3 - PC1 (through a switch); R2 has the rendezvous point
function lab(mode) {
  const L = new Lab(); for (const n of ['R1', 'R2', 'R3']) L.add('AR2220', n); L.add('S5700', 'SW'); L.add('MCS', 'MCS1', { host: { ip: IP.parse4('10.0.1.10'), l: 24, gw: IP.parse4('10.0.1.1') } }); for (const i of [1, 2]) L.add('PC', 'PC' + i, { host: { ip: IP.parse4('10.0.3.1' + i), l: 24, gw: IP.parse4('10.0.3.3') } });
  L.link('MCS1', 'Ethernet0/0/0', 'R1', G(0)); L.link('R1', G(1), 'R2', G(0)); L.link('R2', G(1), 'R3', G(0)); L.link('R3', G(1), 'SW', G(24)); L.link('SW', G(1), 'PC1', 'Ethernet0/0/1'); L.link('SW', G(2), 'PC2', 'Ethernet0/0/1');
  const ifs = { R1: [['g0/0/0', '10.0.1.1'], ['g0/0/1', '10.0.12.1']], R2: [['g0/0/0', '10.0.12.2'], ['g0/0/1', '10.0.23.2'], ['lo0', '2.2.2.2']], R3: [['g0/0/0', '10.0.23.3'], ['g0/0/1', '10.0.3.3']] };
  for (const [n, l] of Object.entries(ifs)) L.ok(n, `${sys}sysname ${n}\nmulticast routing-enable\nospf 1\nquit\n${l.map(([i, a]) => `int ${i}\nip add ${a} ${i === 'lo0' ? 32 : 24}\nospf enable 1 area 0\npim ${mode}`).join('\n')}${n === 'R3' ? '\nigmp enable' : ''}`);
  return L;
}
const got = L => received(L.net, L.net.byName('PC1'))[0];

test('PIM-DM and PIM-SM: neighbours, BSR and RP, IGMP, trees, reasons of silence', () => {
  let L = lab('dm'); const pc = L.net.byName('PC1'), src = L.net.byName('MCS1'); stream(L.net, src, g, true); joinGroup(L.net, pc, g, true); assert.ok(got(L).ok, JSON.stringify(got(L))); yes(L.run('R2', 'dis pim neighbor'), /Total Number of Neighbors = 2/); yes(L.run('R2', 'dis pim rou'), /\(10\.0\.1\.10, 239\.1\.1\.1\)[\s\S]*pim-dm[\s\S]*Upstream interface: GigabitEthernet0\/0\/0[\s\S]*1: GigabitEthernet0\/0\/1/); yes(L.run('R3', 'dis igmp group'), /239\.1\.1\.1\s+10\.0\.3\.11/); assert.equal(received(L.net, L.net.byName('PC2')).length, 0);
  L.ok('R3', 'int g0/0/1\nundo igmp enable'); assert.equal(got(L).why, 'noigmp'); L.ok('R3', 'igmp enable'); assert.ok(got(L).ok);
  L = lab('sm'); const p2 = L.net.byName('PC1'); stream(L.net, L.net.byName('MCS1'), g, true); joinGroup(L.net, p2, g, true); assert.equal(got(L).why, 'norp'); L.ok('R2', 'quit\npim\nc-bsr lo0\nc-rp lo0'); assert.ok(got(L).ok, JSON.stringify(got(L)));
  yes(L.run('R3', 'dis pim rp-info'), /RP: 2\.2\.2\.2/); yes(L.run('R1', 'dis pim bsr-info'), /Elected BSR Address: 2\.2\.2\.2/); yes(L.run('R3', 'dis pim rou'), /\(\*, 239\.1\.1\.1\)[\s\S]*RP: 2\.2\.2\.2[\s\S]*Flag: WC[\s\S]*Protocol: igmp/); yes(L.run('R2', 'dis multicast rou'), /\(10\.0\.1\.10, 239\.1\.1\.1\)/);
  L.ok('R2', 'undo c-bsr\nundo c-rp'); assert.equal(got(L).why, 'norp'); for (const n of ['R1', 'R2', 'R3']) L.ok(n, `${n === 'R2' ? '' : 'quit\npim\n'}static-rp 2.2.2.2`); assert.ok(got(L).ok); L.ok('R2', 'int g0/0/1\nundo pim sm'); assert.ok(!got(L).ok);
  L.ok('SW', `${sys}igmp-snooping enable\nvlan 1\nigmp-snooping enable`); yes(L.run('SW', 'dis igmp-snooping port-info'), /239\.1\.1\.1[\s\S]*GigabitEthernet0\/0\/1/); joinGroup(L.net, p2, g, false); assert.equal(received(L.net, p2).length, 0);
});
