// The user's lab file, imported from the .topo and configured step by step like the public lab guide:
// VLAN, LACP, MSTP, VRRP, OSPF, DHCP relay, NAT, SSH, DNS + HTTP, FTP, TFTP, WLAN.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Lab } from './helper.mjs';
import { importTopo, Net } from '../js/engine/index.js';

const xml = fs.readFileSync(new URL('../labs/Final_Laboratory_NetworkTopology_v1.topo', import.meta.url), 'utf8');
function lab() { const L = new Lab(); const r = importTopo(xml, 'final', { now: () => L.t, boot: 0 }); L.net = r.net; L.meta = r.meta; L.warn = r.warn; for (const d of L.net.devices) L.net.start(d, true); return L; }
const cable = (n, a, pa, b, pb) => n.links.some(l => [[l.a, l.b], [l.b, l.a]].some(([x, y]) => x.dev.name === a && x.name === pa && y.dev.name === b && y.name === pb));

test('the .topo file: every device, cable, port, note and shape', () => {
  const L = lab(), n = L.net; assert.equal(n.devices.length, 23); assert.equal(n.links.length, 25); assert.deepEqual(L.warn, []);
  const G = 'GigabitEthernet0/0/', E = 'Ethernet0/0/';
  for (const c of [['EdgeR1', G + 0, 'C1', G + 0], ['EdgeR1', G + 1, 'internet', G + 1], ['EdgeR1', G + 2, 'D3', E + 0], ['C1', G + 1, 'D1', G + 5], ['C1', G + 2, 'D2', G + 5], ['A1', G + 1, 'D1', G + 1], ['A1', G + 2, 'D2', G + 2], ['A2', G + 1, 'D2', G + 1], ['A2', G + 2, 'D1', G + 2], ['D1', G + 3, 'D2', G + 3], ['D1', G + 4, 'D2', G + 4], ['A1', E + 22, 'AP1', G + 0], ['A2', E + 22, 'AP2', G + 0], ['A1', E + 1, 'PC1', E + 1], ['A1', E + 2, 'PC2', E + 1], ['A1', E + 3, 'HTTP Client', E + 0], ['A2', E + 1, 'PC3', E + 1], ['A2', E + 2, 'PC4', E + 1], ['AC1', G + 1, 'D1', G + 24], ['AC1', G + 2, 'D2', G + 24], ['D3', E + 1, 'HTTP Server', E + 0], ['D3', E + 2, 'DNS Server', E + 0], ['D3', E + 3, 'FTP Server', E + 0], ['D3', E + 4, 'Bridge', G + 1], ['D3', E + 5, 'DHCP Server', G + 0]]) assert.ok(cable(n, ...c), c.join(' '));
  assert.ok(L.meta.notes.length >= 30); assert.equal(L.meta.shapes.length, 5); assert.equal(n.byName('internet').host.ip, 0xc0a88901); assert.ok(L.net.byName('PC1').host.dhcp);
});

test('the whole laboratory, configured by typing', () => {
  const L = lab(), acc = n => `undo terminal monitor
    system-view
    sysname ${n}
    vlan batch 111 112 50
    vlan 111
    description Service VLAN
    quit
    vlan 112
    description Service VLAN
    quit
    vlan 50
    description MGMT VLAN
    quit
    interface Ethernet0/0/1
    port link-type access
    port default vlan 111
    quit
    interface Ethernet0/0/3
    port link-type access
    port default vlan 111
    quit
    interface Ethernet0/0/2
    port link-type access
    port default vlan 112
    quit
    interface g0/0/1
    port link-type trunk
    port trunk allow-pass vlan 111 112 50
    quit
    interface g0/0/2
    port link-type trunk
    port trunk allow-pass vlan 111 112 50
    quit
    stp region-configuration
    region-name HQ1
    revision-level 1
    instance 1 vlan 111
    instance 2 vlan 112
    instance 3 vlan 50
    active region-configuration
    check region-configuration
    quit`;
  L.ok('A1', acc('A1')); L.ok('A2', acc('A2'));
  const dist = (n, k) => `undo terminal monitor
    system-view
    sysname ${n}
    vlan batch 111 112 50
    interface g0/0/1
    port link-type trunk
    port trunk allow-pass vlan 111 112 50
    quit
    interface g0/0/2
    port link-type trunk
    port trunk allow-pass vlan 111 112 50
    quit
    interface Eth-Trunk 1       // Create Eth-Trunk
    port link-type trunk
    port trunk allow-pass vlan 111 112 50
    mode lacp-static
    quit
    interface g0/0/3
    eth-trunk 1
    quit
    interface g0/0/4
    eth-trunk 1
    quit
    stp region-configuration
    region-name HQ1
    revision-level 1
    instance 1 vlan 111
    instance 2 vlan 112
    instance 3 vlan 50
    active region-configuration
    quit
    stp instance 1 root ${k === 1 ? 'primary' : 'secondary'}
    stp instance 3 root ${k === 1 ? 'primary' : 'secondary'}
    stp instance 2 root ${k === 1 ? 'secondary' : 'primary'}
    interface vlanif 111
    ip address 172.16.111.${k} 24
    vrrp vrid 111 virtual-ip 172.16.111.254
    ${k === 1 ? 'vrrp vrid 111 priority 105' : 'quit'}
    interface vlanif 112
    ip address 172.16.112.${k} 24
    vrrp vrid 112 virtual-ip 172.16.112.254
    ${k === 2 ? 'vrrp vrid 112 priority 105' : 'quit'}
    interface vlanif 50
    ip address 10.1.50.${k} 24
    vrrp vrid 50 virtual-ip 10.1.50.254
    ${k === 1 ? 'vrrp vrid 50 priority 105' : 'quit'}
    vlan ${k * 4}
    quit
    interface GigabitEthernet0/0/5
    port link-type access
    port default vlan ${k * 4}
    interface vlanif ${k * 4}
    ip address 10.1.1.${102 + k * 4} 30
    quit
    interface Loopback 50
    ip address 50.${2 + k}.${2 + k}.${2 + k} 32
    quit
    ospf 1 router-id 50.${2 + k}.${2 + k}.${2 + k}
    area 0
    network 10.1.1.${100 + k * 4} 0.0.0.3
    network 172.16.111.0 0.0.0.255
    network 172.16.112.0 0.0.0.255
    network 10.1.50.0 0.0.0.255
    network 50.${2 + k}.${2 + k}.${2 + k} 0.0.0.0
    quit
    quit`;
  L.ok('D1', dist('D1', 1)); L.ok('D2', dist('D2', 2));
  let o = L.run('D1', 'display eth-trunk 1'); assert.equal((o.match(/Selected/g) || []).length, 2, o); o = L.run('D1', 'display vrrp brief'); assert.match(o, /111\s+Master[\s\S]*112\s+Backup|50\s+Master/); assert.match(L.run('D2', 'display vrrp brief'), /112\s+Master/);
  o = L.run('A1', 'display stp instance 1 brief'); assert.match(o, /GigabitEthernet0\/0\/1\s+ROOT\s+FORWARDING/); assert.match(o, /GigabitEthernet0\/0\/2\s+ALTE\s+DISCARDING/); assert.match(L.run('A1', 'display stp instance 2 brief'), /GigabitEthernet0\/0\/2\s+ROOT/);
  L.ok('C1', `undo terminal monitor
    system-view
    sysname C1
    interface g0/0/0
    ip address 10.1.1.102 30
    quit
    interface g0/0/1
    ip address 10.1.1.105 30
    quit
    interface g0/0/2
    ip address 10.1.1.109 30
    quit
    interface Loopback 50
    ip address 50.2.2.2 32
    quit
    ospf 1 router-id 50.2.2.2
    area 0
    network 10.1.1.100 0.0.0.3
    network 10.1.1.104 0.0.0.3
    network 10.1.1.108 0.0.0.3
    network 50.2.2.2 0.0.0.0
    quit
    quit`);
  L.ok('EdgeR1', `undo terminal monitor
    system-view
    sysname EdgeR1
    interface g0/0/0
    ip address 10.1.1.101 30
    quit
    interface g0/0/2
    ip address 172.16.128.1 24
    quit
    interface g0/0/1
    ip address 192.168.137.254 24
    quit
    interface Loopback 50
    ip address 50.1.1.1 32
    quit
    ospf 1 router-id 50.1.1.1
    area 0
    network 10.1.1.100 0.0.0.3
    network 172.16.128.0 0.0.0.255
    network 50.1.1.1 0.0.0.0
    quit
    quit`);
  L.ok('DHCP Server', `undo terminal monitor
    system-view
    sysname DHCP
    interface g0/0/0
    ip address 172.16.128.67 24
    quit
    interface Loopback 50
    ip address 50.5.5.5 32
    quit
    ospf 1 router-id 50.5.5.5
    area 0
    network 172.16.128.0 0.0.0.255
    network 50.5.5.5 0.0.0.0
    quit
    quit
    dhcp enable
    ip pool VLAN111
    network 172.16.111.0 mask 24
    gateway-list 172.16.111.254
    dns-list 8.8.8.8
    excluded-ip-address 172.16.111.1 172.16.111.10
    excluded-ip-address 172.16.111.251 172.16.111.253
    lease day 5
    quit
    ip pool VLAN112
    network 172.16.112.0 mask 24
    gateway-list 172.16.112.254
    dns-list 172.16.128.53
    excluded-ip-address 172.16.112.1 172.16.112.10
    excluded-ip-address 172.16.112.251 172.16.112.253
    lease day 5
    quit
    interface g0/0/0
    dhcp select global
    quit`);
  assert.match(L.run('EdgeR1', 'display ospf peer brief'), /Full[\s\S]*Full/); assert.match(L.run('D1', 'display ospf peer brief'), /Full/);
  for (const n of ['D1', 'D2']) L.ok(n, 'dhcp enable\ninterface vlanif 111\ndhcp select relay\ndhcp relay server-ip 172.16.128.67\nquit\ninterface vlanif 112\ndhcp select relay\ndhcp relay server-ip 172.16.128.67\nquit');
  assert.match(L.run('PC1', 'ipconfig'), /172\.16\.111\.2[0-5]\d[\s\S]*172\.16\.111\.254/); assert.match(L.run('PC2', 'ipconfig'), /172\.16\.112\.\d+[\s\S]*172\.16\.112\.254/); assert.match(L.run('PC4', 'ipconfig /renew'), /172\.16\.112\.\d+/); assert.match(L.run('DHCP Server', 'display ip pool name VLAN111 used'), /Used/); assert.match(L.run('DHCP Server', 'display dhcp server statistics'), /Dhcp Offer\s+: [1-9]/);
  // NAT
  assert.ok(L.sees('EdgeR1', '192.168.137.1')); assert.ok(!L.sees('EdgeR1', '8.8.8.8')); L.ok('EdgeR1', 'ip route-static 0.0.0.0 0.0.0.0 192.168.137.1\nospf 1\ndefault-route-advertise\nquit'); assert.ok(L.sees('EdgeR1', '8.8.8.8')); assert.match(L.run('C1', 'display ip routing-table'), /0\.0\.0\.0\/0\s+O_ASE\s+150\s+1/); assert.match(L.run('C1', 'display ospf routing'), /0\.0\.0\.0\/0\s+1\s+Type2/);
  assert.ok(!L.sees('PC1', '8.8.8.8'), 'no NAT yet'); L.ok('EdgeR1', 'acl 2000\nrule permit source 172.16.111.0 0.0.0.255\nrule permit source 172.16.112.0 0.0.0.255\nquit\nint g0/0/1\nnat outbound 2000\nquit'); for (const p of ['PC1', 'PC2', 'PC3', 'PC4']) assert.ok(L.sees(p, '8.8.8.8'), p); assert.ok(L.sees('PC1', 'google.com')); assert.match(L.run('EdgeR1', 'display nat session all verbose'), /New SrcAddr\s+: 192\.168\.137\.254/); assert.match(L.run('EdgeR1', 'display nat outbound'), /easyip/);
  // management VLAN, SSH and telnet
  for (const [n, a] of [['A1', 101], ['A2', 102]]) L.ok(n, `interface vlanif 50\nip address 10.1.50.${a} 24\nquit\nip route-static 0.0.0.0 0.0.0.0 10.1.50.254`); for (const a of ['10.1.50.102', '50.3.3.3', '50.4.4.4', '50.2.2.2', '50.1.1.1', '50.5.5.5']) assert.ok(L.sees('A1', a), 'A1 -> ' + a);
  L.ok('D1', 'stelnet server enable\ntelnet server enable\nrsa local-key-pair create\n2048\naaa\nlocal-user student password cipher Huawei@123\nlocal-user student privilege level 15\nlocal-user student service-type terminal ssh telnet\nquit\nssh user student authentication-type password\nssh user student service-type stelnet\nuser-interface vty 0 4\nauthentication-mode aaa\nprotocol inbound all\nquit');
  o = L.run('A1', 'ssh client first-time enable\nstelnet 50.3.3.3\nstudent\nHuawei@123'); assert.match(o, /current VTY/); assert.equal(L.term('A1').prompt, '<D1>'); L.run('A1', 'quit'); L.run('A1', 'return\ntelnet 50.3.3.3\nstudent\nHuawei@123'); assert.equal(L.term('A1').prompt, '<D1>'); L.run('A1', 'quit'); assert.equal(L.term('A1').prompt, '<A1>');
  // servers
  L.run('DNS Server', 'ip 172.16.128.53 24 172.16.128.1\ndnsserver add lab.local 172.16.128.80\ndnsserver start'); L.run('HTTP Server', 'ip 172.16.128.80 24 172.16.128.1\nhttpserver start'); L.run('FTP Server', 'ip 172.16.128.21 24 172.16.128.1\nftpserver start'); L.run('HTTP Client', 'ip 172.16.111.10 24 172.16.111.254\ndns 172.16.128.53'); assert.match(L.run('HTTP Client', 'http http://lab.local'), /200 OK/);
  L.ok('EdgeR1', 'return\nsave\ny'); o = L.run('EdgeR1', 'ftp 172.16.128.21\n\n\nput vrpcfg.zip\ndir\nbye'); assert.match(o, /vrpcfg\.zip/); assert.equal(L.term('EdgeR1').prompt, '<EdgeR1>'); assert.ok(L.sees('EdgeR1', '172.16.128.69')); assert.match(L.run('EdgeR1', 'tftp 172.16.128.69 get f1.conf\ndir'), /successfully[\s\S]*f1\.conf/);
  // wireless
  for (const n of ['A1', 'A2']) L.ok(n, (n === 'A1' ? 'system-view\n' : '') + 'vlan batch 43 100 200\ninterface e0/0/22\nport link-type trunk\nport trunk pvid vlan 43\nport trunk allow-pass vlan 43 100 200\ninterface g0/0/1\nport trunk allow-pass vlan 43 100 200\ninterface g0/0/2\nport trunk allow-pass vlan 43 100 200\nquit');
  for (const n of ['D1', 'D2']) L.ok(n, `vlan batch 43 100 200\ninterface g0/0/1\nport trunk allow-pass vlan 43 100 200\ninterface g0/0/2\nport trunk allow-pass vlan 43 100 200\ninterface g0/0/24\nport link-type trunk\nport trunk allow-pass vlan 43 100 200\ninterface eth-trunk 1\nport trunk allow-pass vlan 43 100 200${n === 'D1' ? '\ninterface vlanif 100\nip address 192.168.100.254 24\nquit\ninterface vlanif 200\nip address 192.168.200.254 24\nquit\nip pool VLAN100\nnetwork 192.168.100.0 mask 24\ngateway-list 192.168.100.254\ndns-list 8.8.8.8\nexcluded-ip-address 192.168.100.1 192.168.100.10\ninterface vlanif 100\ndhcp select global\nip pool VLAN200\nnetwork 192.168.200.0 mask 24\ngateway-list 192.168.200.254\ninterface vlanif 200\ndhcp select global\nospf 1\narea 0\nnetwork 192.168.100.0 0.0.0.255\nnetwork 192.168.200.0 0.0.0.255\nreturn' : ''}`);
  const m = n => L.net.byName(n).mac.replace(/-/g, '').toUpperCase().replace(/(....)(?!$)/g, '$1-');
  L.ok('AC1', `system-view
    sysname AC1
    vlan batch 43 100 200
    interface g0/0/1
    port link-type trunk
    port trunk allow-pass vlan 43 100 200
    interface g0/0/2
    port link-type trunk
    port trunk allow-pass vlan 43 100 200
    interface vlanif 43
    ip address 10.1.43.254 24
    description Default Gateway for APs
    quit
    capwap source interface Vlanif 43
    dhcp enable
    ip pool AP
    network 10.1.43.0 mask 24
    gateway-list 10.1.43.254
    option 43 sub-option 2 ip-address 10.1.43.254
    excluded-ip-address 10.1.43.1 10.1.43.100
    excluded-ip-address 10.1.43.201 10.1.43.253
    lease day 5
    interface vlanif 43
    dhcp select global
    wlan
    regulatory-domain-profile name default
    country-code kz
    quit
    security-profile name WLAN-Staff
    security wpa-wpa2 psk pass-phrase Huawei@123 aes
    quit
    security-profile name WLAN-Guest
    security wpa-wpa2 psk pass-phrase Huawei@123 aes
    quit
    ssid-profile name WLAN-Staff
    ssid Staff-WiFi
    quit
    ssid-profile name WLAN-Guest
    ssid Guest-WiFi
    quit
    vap-profile name VAP-Staff
    forward-mode direct-forward
    service-vlan vlan-id 100
    ssid-profile WLAN-Staff
    security-profile WLAN-Staff
    quit
    vap-profile name VAP-Guest
    forward-mode direct-forward
    service-vlan vlan-id 200
    ssid-profile WLAN-Guest
    security-profile WLAN-Guest
    quit
    ap-group name ap-group1
    regulatory-domain-profile default
    vap-profile VAP-Staff wlan 1 radio all
    vap-profile VAP-Guest wlan 2 radio all
    quit
    ap auth-mode mac-auth
    ap-id 0 ap-mac ${m('AP1')}
    ap-name AP1
    ap-group ap-group1
    y
    quit
    ap-id 1 ap-mac ${m('AP2')}
    ap-name AP2
    ap-group ap-group1
    y
    quit`);
  assert.match(L.run('AC1', 'display ap all'), /nor\s+: normal\s+\[2\]/);
  Object.assign(L.net.byName('STA1').host, { ssid: 'Staff-WiFi', key: 'Huawei@123', dhcp: true }); Object.assign(L.net.byName('STA2').host, { ssid: 'Guest-WiFi', key: 'Huawei@123', dhcp: true }); L.net.touch();
  assert.match(L.run('STA1', 'ipconfig'), /192\.168\.100\.\d+/); assert.match(L.run('STA2', 'ipconfig'), /192\.168\.200\.\d+/); assert.ok(L.sees('STA1', '50.1.1.1')); assert.ok(L.sees('STA1', '192.168.200.254')); assert.match(L.run('AC1', 'display station all'), /Staff-WiFi/); L.net.byName('STA1').host.key = 'wrong'; L.net.touch(); assert.ok(!L.sees('STA1', '50.1.1.1'));
  // a cable falls out: the other gateway takes over
  L.net.stop(L.net.byName('D1')); assert.match(L.run('D2', 'display vrrp brief'), /111\s+Master/); assert.ok(L.sees('PC1', '8.8.8.8'), 'PC1 through D2');
});
void Net;
