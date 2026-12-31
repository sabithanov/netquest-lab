// Writes docs/COMMANDS.md from the engine's own command tables, so the list never differs from what the site can do.
import fs from 'node:fs';
import { catalogue, LIMITS } from '../js/ui/commands.js';

const C = catalogue(), all = C.reduce((n, g) => n + g.list.length, 0), kept = C.reduce((n, g) => n + g.list.filter(c => c.note).length, 0), seen = C.reduce((n, g) => n + g.list.filter(c => c.shown && !c.note).length, 0), out = [];
out.push('# Supported commands', '', `This file is made by \`node tools/docs.mjs\` from the tables of the engine. There are ${all} command forms: ${all - kept - seen} work in the model, ${seen} are values (timers, limits) that change only what \`display\` shows, ${kept} are only kept in the configuration.`, '',
  'How to read it: `[ ... ]` may be left out, `{ a | b }` means one of them, `<...>` is replaced by your own value. Any word may be shortened while it stays clear. `undo` removes almost every setting.', '',
  'A tilde marks timers and limits: protocols of the model converge at once, so such a value is accepted and shown by the matching `display` command. An asterisk marks commands that are written into the configuration but do not change the work of the network. The terminal says so itself.', '');
for (const g of C) { out.push(`## ${g.name[0]} (${g.list.length})`, '', '```text'); for (const c of g.list) out.push((c.note ? '* ' : c.shown ? '~ ' : '  ') + c.p); out.push('```', ''); }
out.push('## What is not simulated', '', ...LIMITS.en.map(x => '- ' + x), '');
fs.mkdirSync(new URL('../docs/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('../docs/COMMANDS.md', import.meta.url), out.join('\n'));
// the same numbers stand in both README files, between the marks
const safe = s => s.replace(/[<>]/g, x => (x === '<' ? '&lt;' : '&gt;')), table = (i, head) => [head, '| --- | --- | --- | --- |', ...C.map(g => { const k = g.list.filter(c => c.note).length, v = g.list.filter(c => c.shown && !c.note).length; return `| ${safe(g.name[i])} | ${g.list.length - k - v} | ${v} | ${k} |`; })].join('\n');
const block = (t, k, x) => t.replace(new RegExp(`<!-- ${k} -->[\\s\\S]*?<!-- /${k} -->`), () => `<!-- ${k} -->\n${x}\n<!-- /${k} -->`);
function write(file, commands, limits) { const f = new URL('../' + file, import.meta.url); fs.writeFileSync(f, block(block(fs.readFileSync(f, 'utf8'), 'commands', commands), 'limits', limits.map(x => '- ' + x).join('\n'))); }
write('README.md', `${all} command forms are supported: ${all - kept - seen} work in the model, ${seen} are timers and limits that only \`display\` shows, ${kept} more are kept in the configuration without any effect, and the terminal says so.\n\n${table(0, '| Section | Work | Shown by display | Only kept |')}`, LIMITS.en);
write('README.ru.md', `Поддерживается ${all} форм команд: ${all - kept - seen} действуют в модели, ${seen} задают таймеры и пределы, которые видны только в \`display\`, ещё ${kept} сохраняются в конфигурации без действия, и терминал об этом пишет.\n\n${table(1, '| Раздел | Действуют | Видны в display | Только хранятся |')}`, LIMITS.ru);
console.log(`${all} forms: ${all - kept - seen} work, ${seen} are shown, ${kept} are only kept`);
