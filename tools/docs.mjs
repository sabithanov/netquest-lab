// Writes docs/COMMANDS.md from the engine's own command tables, so the list never differs from what the site can do.
import fs from 'node:fs';
import { catalogue, LIMITS } from '../js/ui/commands.js';

const C = catalogue(), all = C.reduce((n, g) => n + g.list.length, 0), kept = C.reduce((n, g) => n + g.list.filter(c => c.note).length, 0), out = [];
out.push('# Supported commands', '', `This file is made by \`node tools/docs.mjs\` from the tables of the engine. There are ${all} command forms: ${all - kept} work in the model, ${kept} are only kept in the configuration.`, '',
  'How to read it: `[ ... ]` may be left out, `{ a | b }` means one of them, `<...>` is replaced by your own value. Any word may be shortened while it stays clear. `undo` removes almost every setting.', '',
  'An asterisk marks commands that are written into the configuration but do not change the work of the network. The terminal says so itself.', '');
for (const g of C) { out.push(`## ${g.name[0]} (${g.list.length})`, '', '```text'); for (const c of g.list) out.push((c.note ? '* ' : '  ') + c.p); out.push('```', ''); }
out.push('## What is not simulated', '', ...LIMITS.en.map(x => '- ' + x), '');
fs.mkdirSync(new URL('../docs/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('../docs/COMMANDS.md', import.meta.url), out.join('\n'));
// the same numbers stand in both README files, between the marks
const safe = s => s.replace(/[<>]/g, x => (x === '<' ? '&lt;' : '&gt;')), table = (i, head) => [head, '| --- | --- | --- |', ...C.map(g => { const k = g.list.filter(c => c.note).length; return `| ${safe(g.name[i])} | ${g.list.length - k} | ${k} |`; })].join('\n');
const block = (t, k, x) => t.replace(new RegExp(`<!-- ${k} -->[\\s\\S]*?<!-- /${k} -->`), () => `<!-- ${k} -->\n${x}\n<!-- /${k} -->`);
function write(file, commands, limits) { const f = new URL('../' + file, import.meta.url); fs.writeFileSync(f, block(block(fs.readFileSync(f, 'utf8'), 'commands', commands), 'limits', limits.map(x => '- ' + x).join('\n'))); }
write('README.md', `${all} command forms are supported: ${all - kept} work in the model, ${kept} more are kept in the configuration but do not change the network, and the terminal says so.\n\n${table(0, '| Section | Work | Only kept |')}`, LIMITS.en);
write('README.ru.md', `Поддерживается ${all} форм команд: ${all - kept} действуют в модели, ещё ${kept} сохраняются в конфигурации, но на сеть не влияют, и терминал об этом пишет.\n\n${table(1, '| Раздел | Действуют | Только хранятся |')}`, LIMITS.ru);
console.log(`${all} forms: ${all - kept} work, ${kept} are only kept`);
