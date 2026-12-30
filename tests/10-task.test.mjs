import test from 'node:test';
import assert from 'node:assert/strict';
import { Lab } from './helper.mjs';
import { TASK, toProject, fromProject, IP, pack } from '../js/engine/index.js';

const sys = 'system-view\n', G = n => 'GigabitEthernet0/0/' + n;
// R1 - R2 - R3: area 0 between R1 and R2, area 1 between R2 and R3
function answer() {
  const L = new Lab(); for (const n of ['R1', 'R2', 'R3']) L.add('AR2220', n); L.add('PC', 'PC1', { host: { ip: IP.parse4('192.168.1.10'), l: 24, gw: IP.parse4('192.168.1.1') } }); L.link('R1', G(0), 'R2', G(0)); L.link('R2', G(1), 'R3', G(0)); L.link('R1', G(1), 'PC1', 'Ethernet0/0/1');
  L.ok('R1', `${sys}sysname R1\nint g0/0/0\nip add 10.0.12.1 24\nint g0/0/1\nip add 192.168.1.1 24\nospf 1 router-id 1.1.1.1\narea 0\nnetwork 10.0.12.0 0.0.0.255\nnetwork 192.168.1.0 0.0.0.255`); L.ok('R2', `${sys}sysname R2\nint g0/0/0\nip add 10.0.12.2 24\nint g0/0/1\nip add 10.0.23.2 24\nospf 1 router-id 2.2.2.2\narea 0\nnetwork 10.0.12.0 0.0.0.255\narea 1\nnetwork 10.0.23.0 0.0.0.255`); L.ok('R3', `${sys}sysname R3\nint g0/0/0\nip add 10.0.23.3 24\nospf 1 router-id 3.3.3.3\narea 1\nnetwork 10.0.23.0 0.0.0.255`); L.net.sync(); return L;
}
const student = p => { const { net } = fromProject(p, { now: () => 1000, boot: 0 }), L = new Lab(); L.net = net; for (const d of net.devices) net.start(d, true); return L; };

test('an activity: checks from the finished network, exact areas, points, the percentage goes up and down', () => {
  const A = answer(), ans = toProject(A.net, { name: 'x' }), start = TASK.blank(ans, { cables: true }), all = TASK.suggest(ans, start), items = all.filter(x => x.on); items.push({ id: 'p', type: 'ping', p: { a: A.net.byName('PC1').id, b: A.net.byName('R3').id }, pts: 10 });
  assert.ok(all.filter(x => x.type === 'link').every(x => x.pre), 'cables were given'); assert.equal(TASK.evaluate(TASK.running(ans), items).pct, 100);
  const S = student(start), ev = () => TASK.evaluate(S.net, items), it = (t, f) => ev().items.find(x => { const i = items.find(q => q.id === x.id); return i.type === t && f(i); }); assert.equal(ev().pct, 0);
  S.ok('R1', `${sys}sysname R1\nint g0/0/0\nip add 10.0.12.1 24`); const p1 = ev().pct; assert.ok(p1 > 0);
  // the wrong area is not counted and the reason is known; the right one is
  const R1 = A.net.byName('R1').id, want = i => i.dev === R1 && i.p.i === G(0); S.ok('R1', 'ospf 1 router-id 1.1.1.1\narea 1\nnetwork 10.0.12.0 0.0.0.255'); assert.deepEqual([it('ospfif', want).ok, it('ospfif', want).why], [false, ['area', '1']]); const wrong = ev().pct;
  S.ok('R1', 'undo network 10.0.12.0 0.0.0.255\nquit\narea 0\nnetwork 10.0.0.0 0.255.255.255'); assert.ok(it('ospfif', want).ok, 'another way of typing the same is fine'); assert.ok(ev().pct > wrong); S.ok('R1', 'undo network 10.0.0.0 0.255.255.255'); assert.equal(ev().pct, wrong); S.ok('R1', 'quit\nquit\nint g0/0/0\nospf enable 1 area 0'); assert.ok(it('ospfif', want).ok);
  S.ok('R1', 'int g0/0/1\nip add 192.168.1.1 24\nospf enable 1 area 0'); S.ok('R2', `${sys}sysname R2\nint g0/0/0\nip add 10.0.12.2 24\nospf enable 1 area 0\nint g0/0/1\nip add 10.0.23.2 24\nospf enable 1 area 1\nquit\nospf 1 router-id 2.2.2.2`); S.ok('R3', `${sys}sysname R3\nint g0/0/0\nip add 10.0.23.3 24\nospf enable 1 area 0\nquit\nospf 1 router-id 3.3.3.3`); Object.assign(S.net.byName('PC1').host, { ip: IP.parse4('192.168.1.10'), l: 24, gw: IP.parse4('192.168.1.1') }); S.net.touch();
  assert.ok(ev().pct < 100); assert.equal(it('ping', () => true).ok, false); S.ok('R3', 'int g0/0/0\nospf enable 1 area 1'); const r = ev(); assert.equal(r.pct, 100, JSON.stringify(r.items.filter(x => !x.ok).map(x => [items.find(i => i.id === x.id), x.why])));
  // probing must not leave marks on the devices
  const R3 = S.net.byName('R3'); R3.rt.arp = {}; ev(); assert.deepEqual(R3.rt.arp, {});
});

test('forbidden traffic counts only when a rule forbids it; other lines in their exact place; saved configurations', () => {
  const L = new Lab(); L.add('AR2220', 'R'); for (const [n, a, p] of [['A', '10.1.1', 0], ['B', '10.2.2', 1]]) { L.add('PC', n, { host: { ip: IP.parse4(a + '.2'), l: 24, gw: IP.parse4(a + '.1') } }); L.link(n, 'Ethernet0/0/1', 'R', G(p)); } const a = L.net.byName('A').id, b = L.net.byName('B').id, items = [{ id: 1, type: 'ping', p: { a, b, no: true }, pts: 1 }, { id: 2, type: 'saved', dev: L.net.byName('R').id, p: {}, pts: 1 }], ev = () => TASK.evaluate(L.net, items);
  assert.deepEqual([ev().items[0].ok, ev().items[0].why], [false, 'policy'], 'no settings at all is not a filter'); L.ok('R', `${sys}int g0/0/0\nip add 10.1.1.1 24\nint g0/0/1\nip add 10.2.2.1 24`); assert.equal(ev().items[0].ok, false); L.ok('R', 'quit\nacl 3000\nrule deny icmp source 10.1.1.2 0 destination 10.2.2.2 0\nquit\nint g0/0/0\ntraffic-filter inbound acl 3000'); assert.ok(ev().items[0].ok); assert.equal(ev().items[1].ok, false); L.net.save(L.net.byName('R')); assert.ok(ev().items[1].ok);
  const all = TASK.suggest(toProject(L.net, {}), null), t = new Set(all.map(x => x.type)); for (const k of ['link', 'ip', 'hostip', 'hostgw', 'filter', 'rule']) assert.ok(t.has(k), k);
});

test('the file: answers are not readable by eye, the password opens them, the work comes back with a fresh score', async () => {
  const A = answer(), ans = toProject(A.net, { name: 'x' }), start = TASK.blank(ans), items = TASK.suggest(ans, start), task = { id: 't1', title: 'OSPF', text: 'Do it', answer: ans, start, items, opts: {} };
  const f = pack(await TASK.toFile(task, 'student', { password: 'teach' })); assert.ok(!/10\.0\.12|167774977|network/.test(f)); const s = TASK.fromFile(JSON.parse(f)); assert.equal(s.answer, undefined); assert.equal(s.items.length, items.filter(x => x.on).length); assert.equal(await TASK.unlock(s.locked, 'wrong'), null); assert.equal((await TASK.unlock(s.locked, 'teach')).items.length, items.length);
  const w = TASK.fromFile(JSON.parse(pack(await TASK.toFile(s, 'student', { work: { name: 'Aigerim', pct: 99 }, net: ans })))); assert.equal(TASK.evaluate(TASK.running(w.net), w.items).pct, 100); assert.equal(w.work.name, 'Aigerim'); const own = TASK.fromFile(JSON.parse(pack(await TASK.toFile(task, 'teacher')))); assert.equal(own.items.length, items.length); assert.ok(own.answer);
});
