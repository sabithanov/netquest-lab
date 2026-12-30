import { Net, Vrp, Term, HostShell } from '../js/engine/index.js';

// a laboratory with a clock of its own; every device starts at once
export class Lab {
  constructor() { this.t = 1000; this.net = new Net({ now: () => this.t, boot: 0 }); this.terms = new Map(); }
  add(model, name, o = {}) { const d = this.net.add(model, { name, ...o }); if (o.off !== true) this.net.start(d, true); return d; }
  link(a, pa, b, pb) { const A = this.net.byName(a), B = this.net.byName(b), l = this.net.plug(this.net.port(A, pa), this.net.port(B, pb)); if (!l) throw new Error(`cable ${a} ${pa} - ${b} ${pb}`); return l; }
  term(name) { let t = this.terms.get(name); if (!t) { const d = this.net.byName(name); if (!d) throw new Error('no device ' + name); t = new Term(d.kind === 'host' ? new HostShell(this.net, d) : new Vrp(this.net, d), { instant: true, onOut: (x, c) => { t.log.push(x); if (c === 'err') t.errs.push(x); if (c === 'note') t.notes.push(x); } }); t.debug = true; t.log = []; t.errs = []; t.notes = []; this.terms.set(name, t); if (d.kind !== 'host') t.submit(''); } return t; }
  // run lines, return what was printed; "bad" collects refused commands
  run(name, text) { const t = this.term(name); t.log = []; t.errs = []; t.notes = []; this.t += 1; t.submit(Array.isArray(text) ? text.join('\n') : text.replace(/^\n+/, '').replace(/^ +/gm, '')); return t.log.join('\n'); }
  ok(name, text) { const out = this.run(name, text), t = this.term(name); if (t.errs.length || t.notes.length) throw new Error(`${name} refused:\n${out}`); return out; }
  sees(name, ip) { return /(ttl=)/.test(this.run(name, 'ping ' + ip)); }
}
