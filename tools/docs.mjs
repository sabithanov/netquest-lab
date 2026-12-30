// Writes docs/COMMANDS.md from the engine's own command tables, so the list never differs from what the site can do.
import fs from 'node:fs';
import { catalogue, LIMITS } from '../js/ui/commands.js';

const C = catalogue(), all = C.reduce((n, g) => n + g.list.length, 0), out = [];
out.push('# Поддерживаемые команды', '', `Файл создаёт \`node tools/docs.mjs\` из таблиц движка. Всего форм команд: ${all}.`, '',
  'Как читать: `[ ... ]` можно не писать, `{ a | b }` выбирают одно, `<...>` заменяют своим значением. Любое слово можно сократить, пока оно однозначно. Почти каждую команду настройки снимает `undo`.', '',
  'Звёздочкой отмечены команды, которые записываются в конфигурацию, но на работу сети не влияют. Терминал сам сообщает об этом.', '');
for (const g of C) { out.push(`## ${g.name[0]} (${g.list.length})`, '', '```text'); for (const c of g.list) out.push((c.note ? '* ' : '  ') + c.p); out.push('```', ''); }
out.push('## Что не моделируется', '', ...LIMITS.ru.map(x => '- ' + x), '');
fs.mkdirSync(new URL('../docs/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('../docs/COMMANDS.md', import.meta.url), out.join('\n'));
console.log(C.map(g => `| ${g.name[0]} | ${g.list.length} |`).join('\n') + `\nвсего ${all}`);
