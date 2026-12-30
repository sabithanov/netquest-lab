// Writes docs/COMMANDS.md from the engine's own command tables, so the list never differs from what the site can do.
import fs from 'node:fs';
import { catalogue, LIMITS } from '../js/ui/commands.js';

const C = catalogue(), all = C.reduce((n, g) => n + g.list.length, 0), kept = C.reduce((n, g) => n + g.list.filter(c => c.note).length, 0), out = [];
out.push('# Поддерживаемые команды', '', `Файл создаёт \`node tools/docs.mjs\` из таблиц движка. Всего форм команд: ${all}. Из них ${all - kept} действуют в модели, ${kept} только сохраняются в конфигурации.`, '',
  'Как читать: `[ ... ]` можно не писать, `{ a | b }` выбирают одно, `<...>` заменяют своим значением. Любое слово можно сократить, пока оно однозначно. Почти каждую команду настройки снимает `undo`.', '',
  'Звёздочкой отмечены команды, которые записываются в конфигурацию, но на работу сети не влияют. Терминал сам сообщает об этом.', '');
for (const g of C) { out.push(`## ${g.name[0]} (${g.list.length})`, '', '```text'); for (const c of g.list) out.push((c.note ? '* ' : '  ') + c.p); out.push('```', ''); }
out.push('## Что не моделируется', '', ...LIMITS.ru.map(x => '- ' + x), '');
fs.mkdirSync(new URL('../docs/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('../docs/COMMANDS.md', import.meta.url), out.join('\n'));
const table = ['| Раздел | Действуют | Только хранятся |', '| --- | --- | --- |', ...C.map(g => { const k = g.list.filter(c => c.note).length; return `| ${g.name[0].replace(/[<>]/g, x => (x === '<' ? '&lt;' : '&gt;'))} | ${g.list.length - k} | ${k} |`; })];
// the same numbers stand in the README, between the marks
const R = new URL('../README.md', import.meta.url), block = (t, k, x) => t.replace(new RegExp(`<!-- ${k} -->[\\s\\S]*?<!-- /${k} -->`), `<!-- ${k} -->\n${x}\n<!-- /${k} -->`);
let md = fs.readFileSync(R, 'utf8'); md = block(md, 'commands', `Поддерживается ${all} форм команд: ${all - kept} действуют в модели, ещё ${kept} сохраняются в конфигурации, но на сеть не влияют, и терминал об этом пишет.\n\n${table.join('\n')}`); md = block(md, 'limits', LIMITS.ru.map(x => '- ' + x).join('\n')); fs.writeFileSync(R, md);
console.log(`${all} forms: ${all - kept} work, ${kept} are only kept`);
