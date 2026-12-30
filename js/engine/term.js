// One terminal window without a screen: runs the commands of a session (a device, or a device reached by telnet from it), keeps
// the questions, the delays, the queue of pasted lines and the "---- More ----" pages. The page only draws what comes out.
export class Term {
  constructor(session, o = {}) {
    this.stack = [session]; this.queue = []; this.gen = null; this.ask = null; this.held = []; this.instant = !!o.instant; this.onOut = o.onOut || (() => {}); this.onState = o.onState || (() => {});
    this.hist = []; this.count = 0; this.paging = !!o.paging; this.speed = o.speed ?? 1; this.timer = null; this.wire(session);
  }
  get s() { return this.stack[this.stack.length - 1]; }
  wire(s) { s.out = (t, c) => this.put(t, c); s.push = v => { this.next = v; }; s.hint = (w, d) => this.onHint?.(w, d); s.history = this.hist; }
  get busy() { return !!this.gen && !this.ask; }
  get more() { return this.held.length > 0; }
  get prompt() { return this.more ? '  ---- More ----' : this.ask ? this.ask.ask : this.busy ? '' : this.s.prompt; }
  get secret() { return !!this.ask?.secret; }
  put(text, cls) { const len = this.s.pageLen ?? 0; if (this.paging && len > 1 && !this.queue.length && (this.held.length || this.count >= len - 1)) { this.held.push([text, cls]); return; } this.count++; this.onOut(text, cls); }

  // a key while "---- More ----" is shown: space = page, enter = line, everything else stops the output
  page(k) {
    if (!this.more) return; if (k !== ' ' && k !== 'Enter') { this.held = []; this.gen?.return?.(); this.gen = null; this.after(); return; }
    let n = k === ' ' ? (this.s.pageLen || 24) - 1 : 1; this.count = k === ' ' ? 0 : this.count; while (n-- > 0 && this.held.length) { const [t, c] = this.held.shift(); if (k === ' ') this.count++; this.onOut(t, c); } this.onState();
  }
  // text typed or pasted; many lines run one after another
  submit(text) {
    const lines = String(text).replace(/\r/g, '').split('\n'); if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    for (const l of lines) this.queue.push(l); if (!this.gen || this.ask) this.pump(); this.onState();
  }
  pump() {
    while (this.queue.length) {
      if (this.more) { this.held.splice(0).forEach(([t, c]) => this.onOut(t, c)); }
      if (this.gen && !this.ask) return; const l = this.queue.shift();
      if (this.ask) { const a = this.ask; this.ask = null; this.onOut(a.ask + (a.secret ? '' : l), 'in'); this.count = 0; this.step(l); continue; }
      const p = this.s.prompt; if (p === null) { this.queue = []; return; }
      this.onOut(p + l, 'in'); this.count = 0; const clean = l.replace(/\s+\/\/.*$/, ''); if (clean.trim() && this.hist[this.hist.length - 1] !== clean) { this.hist.push(clean); if (this.hist.length > 100) this.hist.shift(); }
      this.gen = this.s.run(clean); this.step();
    }
    this.onState();
  }
  step(v) {
    for (;;) {
      if (!this.gen) return; let r; try { r = this.gen.next(v); } catch (e) { this.gen = null; this.onOut('Error: ' + e.message, 'err'); if (this.debug) throw e; this.after(); return; } v = undefined;
      if (r.done) { this.gen = null; this.after(); return; }
      if (typeof r.value === 'number') { if (this.instant || this.speed === 0) continue; const g = this.gen; this.timer = setTimeout(() => { if (this.gen === g) { this.step(); this.pump(); } }, r.value * this.speed); this.onState(); return; }
      this.ask = r.value; this.onState(); return;
    }
  }
  after() {
    const s = this.s; if (this.next) { this.wire(this.next); this.stack.push(this.next); this.next = null; }
    else if (s.leave) { s.leave = false; if (this.stack.length > 1) { this.stack.pop(); this.onOut(''); this.onOut('  Configuration console exit, please retry to log on'); this.onOut(''); this.onOut('  The connection was closed by the remote host'); } }
    this.onState();
  }
  // a remote session ends when its device goes down
  tick() { while (this.stack.length > 1 && this.s.dead?.()) { this.gen = null; this.ask = null; this.stack.pop(); this.onOut(''); this.onOut('  The connection was closed by the remote host'); this.onState(); } if (this.gen && this.s.dead?.() && this.stack.length === 1 && !this.busyReboot) { clearTimeout(this.timer); this.gen = null; this.ask = null; this.queue = []; this.onState(); } }
  interrupt() { clearTimeout(this.timer); this.queue = []; this.held = []; if (this.gen) { this.gen.return?.(); this.gen = null; this.ask = null; this.onOut('^C'); } this.after(); }
  close() { clearTimeout(this.timer); this.gen = null; this.queue = []; }
}
