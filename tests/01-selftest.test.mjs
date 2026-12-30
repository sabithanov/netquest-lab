// The self tests of the VR project's eNSP laptop (EnspSelfTest, 2, 3), ported.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Lab } from './helper.mjs';

const has = (s, x, m) => assert.ok(x instanceof RegExp ? x.test(s) : s.includes(x), (m || 'expected ' + x) + '\n' + s);
const no = (s, x, m) => assert.ok(!(x instanceof RegExp ? x.test(s) : s.includes(x)), (m || 'unexpected ' + x) + '\n' + s);

test('round 1: router, switch, PC, cloud, DHCP', () => {
  const L = new Lab(); L.add('AR2220', 'AR1'); L.add('S3700', 'LSW1'); L.add('PC', 'PC1'); L.add('Cloud', 'Cloud1', { host: { ip: 0x64000001, l: 24, internet: true } });
  L.link('AR1', 'GigabitEthernet0/0/0', 'LSW1', 'Ethernet0/0/1'); L.link('LSW1', 'Ethernet0/0/2', 'PC1', 'Ethernet0/0/1'); L.link('AR1', 'GigabitEthernet0/0/1', 'Cloud1', 'GigabitEthernet0/0/1');
  L.ok('AR1', `system-view
    sysname AR1
    interface GigabitEthernet0/0/0
    ip address 192.168.1.1 24
    quit
    interface g0/0/1
    ip address 100.0.0.2 255.255.255.0
    quit
    ip route-static 0.0.0.0 0 100.0.0.1
    return`);
  L.ok('LSW1', 'system-view\ninterface Ethernet0/0/2\nport link-type access\nquit\nreturn');
  L.run('PC1', 'ip 192.168.1.10 255.255.255.0 192.168.1.1'); has(L.run('PC1', 'ping 192.168.1.1'), 'bytes=32');
  L.ok('AR1', `system-view
    dhcp enable
    ip pool LAN
    gateway-list 192.168.1.1
    network 192.168.1.0 mask 255.255.255.0
    dns-list 8.8.8.8
    quit
    interface GigabitEthernet0/0/0
    dhcp select global
    return`);
  has(L.run('PC1', 'dhcp'), '192.168.1.254/24'); const p = L.run('AR1', 'ping 8.8.8.8'); has(p, 'bytes='); no(p, 'time out');
});

test('round 2: RIP, tracert, ARP, MAC, HTTP by name, Wi-Fi, telnet, firewall', () => {
  const L = new Lab(); for (const [m, n] of [['AR2220', 'AR1'], ['S3700', 'LSW1'], ['PC', 'PC1'], ['Router', 'R1'], ['Server', 'Server1'], ['Client', 'Client1'], ['USG5500', 'FW1'], ['PC', 'PCA'], ['PC', 'PCB']]) L.add(m, n);
  L.add('AP4030', 'AP1', { simple: { ssid: 'lab' }, x: 0, y: 0 }); L.add('STA', 'STA1', { x: 100, y: 0, host: { ssid: 'lab' } });
  L.link('AR1', 'g0/0/0'.replace('g', 'GE'), 'LSW1', 'Eth0/0/1'); L.link('LSW1', 'Eth0/0/2', 'PC1', 'Eth0/0/1'); L.link('AR1', 'GE0/0/2', 'R1', 'GE0/0/0'); L.link('R1', 'GE0/0/1', 'Server1', 'Eth0/0/0'); L.link('LSW1', 'Eth0/0/3', 'Client1', 'Eth0/0/0'); L.link('LSW1', 'Eth0/0/4', 'AP1', 'GE0/0/0'); L.link('PCA', 'Eth0/0/1', 'FW1', 'GE0/0/1'); L.link('PCB', 'Eth0/0/1', 'FW1', 'GE0/0/2');
  L.ok('AR1', 'system-view\nsysname AR1\ninterface GigabitEthernet0/0/0\nip address 192.168.1.1 24\nquit\ninterface GigabitEthernet0/0/2\nip address 10.0.12.1 24\nquit\nrip 1\nversion 2\nnetwork 10.0.0.0\nnetwork 192.168.1.0\nreturn');
  L.ok('R1', `system-view
    sysname R1
    interface GigabitEthernet0/0/0
    ip address 10.0.12.2 24
    quit
    interface GigabitEthernet0/0/1
    ip address 172.16.1.1 24
    quit
    rip 1
    version 2
    network 10.0.0.0
    network 172.16.0.0
    quit
    telnet server enable
    user-interface vty 0 4
    authentication-mode aaa
    quit
    aaa
    local-user admin password cipher Huawei@123
    local-user admin service-type telnet
    return`);
  L.run('Server1', 'ip 172.16.1.10 255.255.255.0 172.16.1.1\ndnsserver add www.lab.kz 172.16.1.10\ndnsserver start\nhttpserver start'); L.run('Client1', 'ip 192.168.1.20 24 192.168.1.1\ndns 172.16.1.10'); L.run('STA1', 'ip 192.168.1.30 24 192.168.1.1'); L.run('PC1', 'ip 192.168.1.10 24 192.168.1.1');
  has(L.run('PC1', 'ping 172.16.1.10'), 'bytes=32'); const tr = L.run('PC1', 'tracert 172.16.1.10'); has(tr, '192.168.1.1'); has(tr, '10.0.12.2'); has(tr, '172.16.1.10');
  has(L.run('AR1', 'display ip routing-table'), /172\.16\.1\.0\/24\s+RIP/); has(L.run('AR1', 'display arp'), '192.168.1.10'); has(L.run('LSW1', 'display mac-address'), 'dynamic'); has(L.run('Client1', 'http www.lab.kz'), '200 OK'); has(L.run('STA1', 'ping 192.168.1.1'), 'bytes=32');
  const t = L.run('AR1', 'telnet 10.0.12.2\nadmin\nHuawei@123\nsystem-view'); has(t, '<R1>', 'telnet'); assert.equal(L.term('AR1').prompt, '[R1]'); L.run('AR1', 'quit\nquit'); assert.equal(L.term('AR1').prompt, '<AR1>');
  L.ok('FW1', `system-view
    interface GigabitEthernet0/0/1
    ip address 10.1.1.1 24
    quit
    interface GigabitEthernet0/0/2
    ip address 10.2.2.1 24
    quit
    firewall zone trust
    add interface GigabitEthernet0/0/1
    quit
    firewall zone untrust
    add interface GigabitEthernet0/0/2
    quit`);
  L.run('PCA', 'ip 10.1.1.10 24 10.1.1.1'); L.run('PCB', 'ip 10.2.2.10 24 10.2.2.1'); no(L.run('PCA', 'ping 10.2.2.10'), 'bytes=32 seq', 'the firewall let traffic through without a permit');
  L.ok('FW1', 'firewall packet-filter default permit interzone trust untrust direction outbound\ny'); has(L.run('PCA', 'ping 10.2.2.10'), 'ttl='); no(L.run('PCB', 'ping 10.1.1.10'), 'ttl=', 'only the outbound direction is open');
});

test('round 3: GRE, IPsec, BGP between headquarters and a branch', () => {
  const L = new Lab(); for (const [m, n] of [['AR2220', 'HQ'], ['Router', 'ISP'], ['AR2220', 'Branch'], ['PC', 'PA'], ['PC', 'PB']]) L.add(m, n);
  L.link('HQ', 'GE0/0/0', 'PA', 'Eth0/0/1'); L.link('HQ', 'GE0/0/1', 'ISP', 'GE0/0/0'); L.link('Branch', 'GE0/0/0', 'PB', 'Eth0/0/1'); L.link('Branch', 'GE0/0/1', 'ISP', 'GE0/0/1');
  L.ok('HQ', 'system-view\nsysname HQ\ninterface GigabitEthernet0/0/0\nip address 192.168.1.1 24\nquit\ninterface GigabitEthernet0/0/1\nip address 202.1.1.1 30\nquit\nip route-static 0.0.0.0 0 202.1.1.2'); L.ok('ISP', 'system-view\nsysname ISP\ninterface GigabitEthernet0/0/0\nip address 202.1.1.2 30\nquit\ninterface GigabitEthernet0/0/1\nip address 202.1.2.2 30\nquit'); L.ok('Branch', 'system-view\nsysname Branch\ninterface GigabitEthernet0/0/0\nip address 192.168.2.1 24\nquit\ninterface GigabitEthernet0/0/1\nip address 202.1.2.1 30\nquit\nip route-static 0.0.0.0 0 202.1.2.2');
  L.run('PA', 'ip 192.168.1.10 24 192.168.1.1'); L.run('PB', 'ip 192.168.2.10 24 192.168.2.1'); assert.ok(!L.sees('PA', '192.168.2.10'), 'reachable without a tunnel');
  L.ok('HQ', 'interface Tunnel0/0/0\nip address 10.0.0.1 30\ntunnel-protocol gre\nsource 202.1.1.1\ndestination 202.1.2.1\nquit\nip route-static 192.168.2.0 24 10.0.0.2'); L.ok('Branch', 'interface Tunnel0/0/0\nip address 10.0.0.2 30\ntunnel-protocol gre\nsource GigabitEthernet0/0/1\ndestination 202.1.1.1\nquit\nip route-static 192.168.1.0 24 10.0.0.1');
  assert.ok(L.sees('PA', '192.168.2.10'), 'GRE'); has(L.run('HQ', 'display ip interface brief'), 'Tunnel0/0/0'); L.ok('HQ', 'undo ip route-static 192.168.2.0 24 10.0.0.2'); L.ok('Branch', 'undo ip route-static 192.168.1.0 24 10.0.0.1'); assert.ok(!L.sees('PA', '192.168.2.10'), 'still reachable');
  const ips = (net, s, d, pol, rem, loc, out, inn) => `acl number 3000\nrule 5 permit ip source ${s} 0.0.0.255 destination ${d} 0.0.0.255\nquit\nipsec proposal tran1\nesp authentication-algorithm sha2-256\nesp encryption-algorithm aes-128\nquit\nipsec policy ${pol} 10 manual\nsecurity acl 3000\nproposal tran1\ntunnel remote ${rem}\ntunnel local ${loc}\nsa spi outbound esp ${out}\nsa spi inbound esp ${inn}\nsa string-key outbound esp cipher huawei\nsa string-key inbound esp cipher huawei\nquit\ninterface GigabitEthernet0/0/1\nipsec policy ${pol}\nquit`;
  L.ok('HQ', ips(0, '192.168.1.0', '192.168.2.0', 'map1', '202.1.2.1', '202.1.1.1', 12345, 54321)); L.ok('Branch', ips(0, '192.168.2.0', '192.168.1.0', 'use1', '202.1.1.1', '202.1.2.1', 54321, 12345)); assert.ok(L.sees('PA', '192.168.2.10'), 'IPsec'); has(L.run('HQ', 'display ipsec sa'), 'Tunnel remote');
  L.ok('HQ', 'bgp 100\nrouter-id 1.1.1.1\npeer 202.1.1.2 as-number 200\nipv4-family unicast\nnetwork 192.168.1.0 255.255.255.0\nquit\nquit'); L.ok('ISP', 'bgp 200\nrouter-id 2.2.2.2\npeer 202.1.1.1 as-number 100\npeer 202.1.2.1 as-number 300\nquit'); L.ok('Branch', 'bgp 300\nrouter-id 3.3.3.3\npeer 202.1.2.2 as-number 200\nnetwork 192.168.2.0 24\nquit');
  assert.equal((L.run('ISP', 'display bgp peer').match(/Established/g) || []).length, 2); has(L.run('Branch', 'display ip routing-table'), '192.168.1.0/24'); const t = L.run('ISP', 'display bgp routing-table'); has(t, '192.168.2.0'); has(t, '300i');
});
