// Every device model: its real port names, what a port accepts (rj45 / sfp / serial / radio), its system software.
export const CATS = ['router', 'switch', 'wlan', 'firewall', 'end', 'other'];

const LONG = { GE: 'GigabitEthernet', Eth: 'Ethernet', Serial: 'Serial', XGE: 'XGigabitEthernet', MEth: 'MEth', Radio: 'Wlan-Radio', '10GE': '10GE' };
export const SPEED = { GE: 1000, Eth: 100, Serial: 1.544, XGE: 10000, '10GE': 10000, MEth: 1000, Radio: 300 };

// [short type, slot prefix, first, last, layer 2 port by default, socket]
const G = (slot, a, b, l2, media = 'rj45') => ({ t: 'GE', slot, a, b, l2, media });
const E = (slot, a, b, l2) => ({ t: 'Eth', slot, a, b, l2, media: 'rj45' });
const S = (slot, a, b) => ({ t: 'Serial', slot, a, b, l2: false, media: 'serial' });

const AR = { kind: 'router', os: 'ar', sys: 'Huawei', ver: '5.130', rel: 'V200R003C00', card: true };
const SW = { kind: 'switch', os: 'sw', sys: 'Huawei', ver: '5.110', rel: 'V200R001C00' };
const CE = { kind: 'switch', os: 'ce', sys: 'HUAWEI', ver: '8.180', rel: 'V200R005C10SPC607B607', commit: true };

export const MODELS = {
  AR201: { ...AR, cat: 'router', icon: 'router', prefix: 'AR', full: 'AR201', sub: '8 FE LAN, 1 FE WAN', ports: [E('0/0/', 0, 7, true), E('0/0/', 8, 8, false)], slots: 0 },
  AR1220: { ...AR, cat: 'router', icon: 'router', prefix: 'AR', full: 'AR1220', sub: '2 GE WAN, 8 FE LAN', ports: [G('0/0/', 0, 1, false), E('0/0/', 0, 7, true)], slots: 2 },
  AR2220: { ...AR, cat: 'router', icon: 'router', prefix: 'AR', full: 'AR2220', sub: '3 GE, 6 slots', ports: [G('0/0/', 0, 2, false)], slots: 6 },
  AR2240: { ...AR, cat: 'router', icon: 'router', prefix: 'AR', full: 'AR2240', sub: '3 GE, 8 slots', ports: [G('0/0/', 0, 2, false)], slots: 8 },
  AR3260: { ...AR, cat: 'router', icon: 'router', prefix: 'AR', full: 'AR3260', sub: '3 GE, 10 slots', ports: [G('0/0/', 0, 2, false)], slots: 10 },
  Router: { ...AR, cat: 'router', icon: 'router', prefix: 'R', full: 'Router', sub: '4 GE, 2 FE, 4 serial', card: false, simple: true, ports: [E('0/0/', 0, 1, false), G('0/0/', 0, 3, false), S('0/0/', 0, 3)], slots: 0 },
  NE40E: { kind: 'router', os: 'ne', sys: 'HUAWEI', ver: '8.180', rel: 'V800R011C00SPC607B607', commit: true, cat: 'router', icon: 'router', prefix: 'NE', full: 'NE40E', sub: '10 GE SFP, carrier', ports: [{ ...G('3/0/', 0, 9, false, 'sfp'), t: 'Eth' }], slots: 0 },

  S3700: { ...SW, cat: 'switch', icon: 'switch', prefix: 'LSW', full: 'S3700-26C-HI', fam: 'S3700', sub: '22 FE, 2 GE', ports: [E('0/0/', 1, 22, true), G('0/0/', 1, 2, true)] },
  S5700: { ...SW, cat: 'switch', icon: 'l3switch', prefix: 'LSW', full: 'S5700-28C-HI', fam: 'S5700', sub: '24 GE, layer 3', ports: [G('0/0/', 1, 24, true)], meth: true },
  CE6800: { ...CE, cat: 'switch', icon: 'dcswitch', prefix: 'CE', full: 'CE6800', fam: 'CE6800', sub: '10 GE SFP, data centre', ports: [G('1/0/', 0, 9, true, 'sfp')], meth: true, plain: true },
  CE12800: { ...CE, cat: 'switch', icon: 'dcswitch', prefix: 'CE', full: 'CE12800', fam: 'CE12800', sub: '10 GE SFP, core', ports: [G('1/0/', 0, 9, true, 'sfp')], meth: true, plain: true },

  AC6005: { kind: 'ac', os: 'ac', sys: 'AC6005', ver: '5.160', rel: 'V200R007C10SPC300B220', cat: 'wlan', icon: 'ac', prefix: 'AC', full: 'AC6005-8-PWR', fam: 'AC6005', sub: '8 GE, controller', ports: [G('0/0/', 1, 8, true)] },
  AC6605: { kind: 'ac', os: 'ac', sys: 'AC6605', ver: '5.160', rel: 'V200R007C10SPC300B220', cat: 'wlan', icon: 'ac', prefix: 'AC', full: 'AC6605-26-PWR', fam: 'AC6605', sub: '24 GE, controller', ports: [G('0/0/', 1, 24, true)] },
  AP2050: { kind: 'ap', os: 'ap', sys: 'Huawei', cat: 'wlan', icon: 'ap', prefix: 'AP', full: 'AP2050DN', sub: '2.4 + 5 GHz', ports: [G('0/0/', 0, 4, true)] },
  AP3030: { kind: 'ap', os: 'ap', sys: 'Huawei', cat: 'wlan', icon: 'ap', prefix: 'AP', full: 'AP3030DN', sub: '2.4 + 5 GHz', ports: [G('0/0/', 0, 1, true)] },
  AP4030: { kind: 'ap', os: 'ap', sys: 'Huawei', cat: 'wlan', icon: 'ap', prefix: 'AP', full: 'AP4030TN', sub: '2.4 + 5 GHz', ports: [G('0/0/', 0, 1, true)] },
  AP4050: { kind: 'ap', os: 'ap', sys: 'Huawei', cat: 'wlan', icon: 'ap', prefix: 'AP', full: 'AP4050DN-E', sub: '2.4 + 5 GHz', ports: [G('0/0/', 0, 1, true)] },
  AP5030: { kind: 'ap', os: 'ap', sys: 'Huawei', cat: 'wlan', icon: 'ap', prefix: 'AP', full: 'AP5030DN', sub: '2.4 + 5 GHz', ports: [G('0/0/', 0, 1, true)] },
  AP6050: { kind: 'ap', os: 'ap', sys: 'Huawei', cat: 'wlan', icon: 'ap', prefix: 'AP', full: 'AP6050DN', sub: '2.4 + 5 GHz', ports: [G('0/0/', 0, 1, true)] },
  STA: { kind: 'host', cat: 'wlan', icon: 'sta', prefix: 'STA', full: 'STA', sub: 'Wi-Fi laptop', wireless: true, ports: [] },
  Cellphone: { kind: 'host', cat: 'wlan', icon: 'phone', prefix: 'Cellphone', full: 'Cellphone', sub: 'Wi-Fi phone', wireless: true, ports: [] },

  USG5500: { kind: 'router', os: 'usg5', fw: true, sys: 'SRG', ver: '5.30', rel: 'V300R001', cat: 'firewall', icon: 'firewall', prefix: 'FW', full: 'USG5500', sub: '9 GE, zones', ports: [G('0/0/', 0, 8, false)] },
  USG6000V: { kind: 'router', os: 'usg6', fw: true, sys: 'USG6000V1', ver: '5.160', rel: 'V500R005C10SPC300', cat: 'firewall', icon: 'firewall', prefix: 'FW', full: 'USG6000V1', sub: '8 GE, policies', ports: [G('0/0/', 0, 0, false), G('1/0/', 0, 6, false)] },

  PC: { kind: 'host', cat: 'end', icon: 'pc', prefix: 'PC', full: 'PC', sub: 'ping, tracert, DHCP', ports: [E('0/0/', 1, 1, false)] },
  Client: { kind: 'host', cat: 'end', icon: 'client', prefix: 'Client', full: 'Client', sub: 'HTTP, FTP, DNS client', ports: [E('0/0/', 0, 0, false)] },
  Server: { kind: 'host', cat: 'end', icon: 'server', prefix: 'Server', full: 'Server', sub: 'DNS, HTTP, FTP', ports: [E('0/0/', 0, 0, false)] },
  MCS: { kind: 'host', cat: 'end', icon: 'mcs', prefix: 'MCS', full: 'MCS', sub: 'multicast source (as a host)', ports: [E('0/0/', 0, 0, false)] },

  Cloud: { kind: 'cloud', cat: 'other', icon: 'cloud', prefix: 'Cloud', full: 'Cloud', sub: 'internet or a lab server', ports: [G('0/0/', 1, 1, false)] },
  HUB: { kind: 'hub', cat: 'other', icon: 'hub', prefix: 'HUB', full: 'HUB', sub: '16 FE repeater', ports: [E('0/0/', 0, 15, true)] },
};
export const ALIAS = { AR1: 'AR2220', 'S5700-28C-HI': 'S5700', 'S3700-26C-HI': 'S3700', CE6850: 'CE6800', S5731: 'S5700', AR651: 'AR2220', AP7030: 'AP5030', AP8130: 'AP5030', AP9131: 'AP5030', AP8030: 'AP5030', USG6000: 'USG6000V', PC1: 'PC' };

// interface cards for the AR slots; a card in slot N numbers its ports N/0/x
export const CARDS = {
  '1GEC': { sub: '1 x GE', t: 'GE', n: 1, media: 'rj45', l2: false },
  '2FE': { sub: '2 x FE', t: 'Eth', n: 2, media: 'rj45', l2: false },
  '4GEW-T': { sub: '4 x GE', t: 'GE', n: 4, media: 'rj45', l2: false },
  '8FE1GE': { sub: '8 x FE switch', t: 'Eth', n: 8, media: 'rj45', l2: true },
  '2SA': { sub: '2 x Serial', t: 'Serial', n: 2, media: 'serial', l2: false },
};

export const longType = t => LONG[t];
const make = (t, num, l2, media, plain) => ({ name: (plain && t === 'GE' ? 'GE' : LONG[t]) + num, short: (t === 'Eth' ? 'Eth' : t === 'Radio' ? 'Radio' : t) + num, t, l2, media });

export function portsOf(model, cards = {}, cloudPorts = null) {
  const m = MODELS[model]; if (!m) throw new Error('unknown model ' + model);
  if (m.kind === 'cloud' && cloudPorts) return cloudPorts.map((t, i) => { const k = cloudPorts.slice(0, i).filter(x => x === t).length + 1; return make(t, `0/0/${k}`, false, t === 'Serial' ? 'serial' : 'rj45'); });
  const out = [];
  for (const p of m.ports) for (let i = p.a; i <= p.b; i++) out.push(make(p.t, p.slot + i, p.l2, p.media, m.plain));
  if (m.wireless) out.push({ name: 'WLAN0', short: 'WLAN0', t: 'Radio', l2: false, media: 'radio' });
  if (m.meth) out.push(make('MEth', '0/0/1', false, 'rj45'));
  for (const slot of Object.keys(cards).sort((a, b) => a - b)) {
    const c = CARDS[cards[slot]]; if (!c) continue;
    for (let i = 0; i < c.n; i++) out.push(make(c.t, `${slot}/0/${i}`, c.l2, c.media));
  }
  return out;
}

// which cable fits between two sockets. An RJ45 plug does not fit an SFP cage: such a cable needs a copper SFP-T module there.
export function cableFor(a, b) {
  if (a.media === 'radio' || b.media === 'radio') return null;
  if ((a.media === 'serial') !== (b.media === 'serial')) return null;
  if (a.media === 'serial') return 'serial';
  return a.media === 'sfp' && b.media === 'sfp' ? 'fiber' : 'copper';
}
export const hasCli = m => ['router', 'switch', 'ac', 'ap'].includes(MODELS[m].kind);
