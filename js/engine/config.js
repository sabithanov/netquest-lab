// The configuration of a device is a tree of plain objects, so saving, comparing and copying it is trivial.
//   node  = { k: kind, id, head: first line, e: { key: { t: text, a: arguments, n: order } }, s: { id: child node } }
// Every accepted command writes one entry; the simulator reads the entries, "display current-configuration" prints them.
let seq = 1;
export const mk = (k, id, head) => ({ k, id: String(id), head, n: seq++, e: {}, s: {} });
export const copy = n => structuredClone(n);
export const put = (n, key, t, a = {}) => { n.e[key] = { t, a, n: n.e[key] ? n.e[key].n : seq++ }; return n.e[key]; };
export const del = (n, key) => { if (!(key in n.e)) return false; delete n.e[key]; return true; };
export const get = (n, key) => (n && n.e[key] ? n.e[key].a : null);
export const has = (n, key) => !!(n && key in n.e);
export const text = (n, key) => (n && n.e[key] ? n.e[key].t : null);
export const list = (n, prefix) => (n ? Object.keys(n.e).filter(k => k.startsWith(prefix)).sort((a, b) => n.e[a].n - n.e[b].n).map(k => ({ key: k, ...n.e[k].a })) : []);
export const kids = (n, kind) => (n ? Object.values(n.s).filter(c => c.k === kind) : []);
export function child(n, kind, id, head, make = true) {
  const key = kind + ' ' + id;
  if (!n.s[key] && make) n.s[key] = mk(kind, id, head);
  return n.s[key] || null;
}
export const drop = (n, kind, id) => { const key = kind + ' ' + id; if (!n.s[key]) return false; delete n.s[key]; return true; };

// ---- printing: the order of the blocks and of the lines inside a block, as VRP prints them
const ROOT = [
  'sysname', 'undo info', 'info-center', 'ipv6', 'vlan batch', 'dfs', 'stp', 'clock', 'cluster', 'ntdp', 'ndp', 'lldp', 'drop', 'undo telnet', 'telnet', 'dhcp', 'dialer-rule', 'diffserv',
  'set', 'ftp', 'http', 'snmp', 'nqa', 'bfd', 'port-security', 'traffic-filter', 'mac-address', 'router', 'mpls lsr-id', 'firewall', 'nat address-group', 'nat', 'ip-link',
];
const BLOCK = [
  'dsdom', 'vlan', 'region', 'vpn', 'mpls', 'mplsldp', 'ldprem', 'tnlpolicy', 'radius', 'hwtacacs', 'timerange', 'acl6', 'acl', 'maptbl', 'qprof', 'classifier', 'behavior', 'tpolicy', 'dropprofile', 'ipsecprop', 'ikeprop', 'ikepeer', 'ipsecpol', 'pool', 'pool6', 'aaa',
  'pbr', 'keychain', 'pki', 'l2tpg', 'slg', 'mlg', 'rrpp', 'erps', 'mcast', 'pim', 'bd', 'evpn', 'svcset', 'iplink', 'vlanpool', 'zoneblk', 'arzone', 'interzone',  'if:Vlanif', 'if:Vbdif', 'if:MEth', 'if:Eth-Trunk', 'if:Dialer', 'if:Virtual-Template', 'if:Ethernet', 'if:GE', 'if:GigabitEthernet', 'if:XGigabitEthernet', 'if:Serial', 'if:WLAN',
  'if:Nve', 'if:NULL', 'if:LoopBack', 'if:Tunnel', 'zone', 'bfds', 'nqa', 'bgp', 'ospf', 'ospfv3', 'isis', 'rip', 'ripng', 'routepol', 'tail', 'secpolicy', 'natpolicy', 'uicon', 'uivty', 'wlan',
];
// lines that VRP prints after the blocks (static routes, filters, SSH, NTP)
const TAIL = ['traffic-policy', 'ip local', 'static-lsp', 'ip ip-prefix', 'ip as-path-filter', 'ip community-filter', 'ip route-static', 'ipv6 route-static', 'undo ssh', 'stelnet', 'sftp', 'ssh', 'capwap', 'ntp-service'];
const LINE = {
  if: ['description', 'undo portswitch', 'link-protocol', 'ppp', 'dot1q', 'qinq', 'vlan-type', 'ip binding', 'ipv6 enable', 'ip address', 'ipv6 address', 'ipv6', 'arp', 'tunnel-protocol', 'source', 'destination', 'gre', 'keepalive',
    'dialer', 'mode', 'port link-type', 'port default', 'port hybrid pvid', 'port hybrid', 'port trunk pvid', 'undo port trunk', 'port trunk', 'port', 'vrrp', 'stp', 'eth-trunk', 'lacp', 'max', 'least', 'load',
    'ospf', 'ospfv3', 'rip', 'isis', 'traffic', 'dhcp', 'nat', 'ipsec', 'pppoe', 'service-manage', 'undo shutdown', 'shutdown'],
  acl: [], bgp: ['router-id', 'peer', 'group'], ospf: ['silent', 'filter', 'default-route', 'import', 'asbr'],
  aaa: ['authentication', 'authorization', 'accounting', 'domain', 'local-user'],
  pool: ['gateway-list', 'network', 'static-bind', 'excluded', 'lease', 'dns', 'domain', 'option'],
};
const rank = (tab, key) => { const i = tab.findIndex(p => key === p || key.startsWith(p + ' ') || key.startsWith(p + '-') || key.startsWith(p + ':')); return i < 0 ? tab.length : i; };

export const entryLines = e => (Array.isArray(e.t) ? e.t : [e.t]).filter(x => x !== null && x !== '');
export function nodeEntries(n) {
  const tab = LINE[n.k] || [];
  return Object.entries(n.e).map(([key, e]) => ({ key, e, r: rank(tab, key) }))
    .sort((x, y) => x.r - y.r || (x.e.a?.$ord ?? 0) - (y.e.a?.$ord ?? 0) || x.e.n - y.e.n);
}
export function nodeLines(n, ind = '') {
  const out = [ind + n.head];
  for (const { e } of nodeEntries(n)) for (const l of entryLines(e)) out.push(ind + ' ' + l);
  const subs = Object.values(n.s).sort((a, b) => (a.ord ?? a.n) - (b.ord ?? b.n));
  for (const c of subs) { if (c.k.startsWith('af')) out.push(ind + ' #'); out.push(...nodeLines(c, ind + ' ')); }
  return out;
}
const ifKey = id => /^[A-Za-z-]+/.exec(id)[0];
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const blockRank = n => { const k = n.k === 'if' ? 'if:' + ifKey(n.id) : n.k; const i = BLOCK.indexOf(k); return i < 0 ? BLOCK.length : i; };

export function blocksOf(root) {
  const b = Object.values(root.s).filter(n => !n.hide && !(n.k === 'vlan' && !Object.keys(n.e).length));
  return b.sort((x, y) => blockRank(x) - blockRank(y) || (x.k === 'if' || x.k === 'acl' || x.k === 'vlan' ? natural(x.id, y.id) : x.n - y.n));
}
export function configText(root, { ver = null, pad = '' } = {}) {
  const out = [];
  if (ver) out.push(ver);
  const all = Object.entries(root.e).map(([key, e]) => ({ key, e, r: rank(ROOT, key), tail: rank(TAIL, key) })).filter(x => !x.e.a?.$hide);
  const top = all.filter(x => x.tail >= TAIL.length).sort((x, y) => x.r - y.r || x.e.n - y.e.n);
  const tail = all.filter(x => x.tail < TAIL.length).sort((x, y) => x.tail - y.tail || x.e.n - y.e.n);
  let last = null;
  for (const x of top) {
    if (last !== x.r) out.push('#'); last = x.r;
    for (const l of entryLines(x.e)) out.push(pad + l);
  }
  let tailDone = false;
  const putTail = () => { let g = null; for (const x of tail) { if (g !== x.tail) out.push('#'); g = x.tail; for (const l of entryLines(x.e)) out.push(pad + l); } tailDone = true; };
  const tr = BLOCK.indexOf('tail'); let prevUi = false;
  for (const n of blocksOf(root)) {
    if (!tailDone && blockRank(n) > tr) putTail();
    const ui = n.k === 'uicon' || n.k === 'uivty';
    if (!(ui && prevUi)) out.push('#'); prevUi = ui;
    out.push(...nodeLines(n));
  }
  if (!tailDone) putTail();
  out.push('#', 'return');
  return out;
}
