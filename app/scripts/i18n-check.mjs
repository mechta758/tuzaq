// Проверка казахского перевода (раздел 11 п. 14 ТЗ). Запуск: npm run i18n:check
// Что ищет:
//  1) ключи из ru, которых нет в kz (и лишние ключи в kz), пустые строки;
//  2) несовпадение подстановок {{n}} между ru и kz;
//  3) kz-строки, которые совпадают с русскими (забытый перевод), кроме разрешённых в SAME_OK;
//     строку кода можно исключить пометкой «i18n-ok» в комментарии;
//  4) вызовы t('ключ') / tr('ключ') с ключом, которого нет в словаре;
//  5) русский текст, зашитый прямо в код мимо i18n (тосты, ошибки, PDF, заголовки CSV/Excel).
// Код выхода 1, если есть проблемы — так проверку можно ставить перед сборкой.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'src');
const I18N = path.join(SRC, 'lib', 'i18n.ts');

// kz может совпадать с ru: имена собственные, аббревиатуры, слова, одинаковые в обоих языках
const SAME_OK = new Set([
  'Тұзақ', 'NPS', 'Excel', 'CSV', 'PDF', 'IBAN', 'Граф', 'Журнал', 'Ctrl K', 'Telegram', '@username', 't.me',
  '(симуляция)', 'Схема', 'Карта', 'Телефон', 'Сайт', 'Аккаунт', 'Оператор', 'Оператор (Telegram)', 'График',
  'РУС', 'ҚАЗ', 'Қазақша / Русский', // названия языков пишутся на самих языках
]);
// файлы, где кириллица — данные, а не интерфейс: словарь, перевод текстов схем, ссылки «Судебной практики»
// (в courtPractice.ts у каждой записи сразу ru и kz — это проверяет TypeScript по типу CourtLink)
const SKIP_FILES = new Set([
  path.join(SRC, 'lib', 'i18n.ts'), path.join(SRC, 'lib', 'schemeTextsKz.ts'), path.join(SRC, 'lib', 'courtPractice.ts'),
]);
// строки в коде, которые не переводятся: бренд и служебные значения
const LITERAL_OK = [/^Тұзақ$/, /^№$/];

const problems = [];
const add = (kind, msg) => problems.push(`[${kind}] ${msg}`);

function parse(file) {
  return ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

// ---------- 1–3: словари ----------
function objToMap(node, prefix = '', out = new Map()) {
  for (const p of node.properties) {
    if (!ts.isPropertyAssignment(p)) continue;
    const key = prefix + (p.name.text ?? p.name.getText());
    const v = p.initializer;
    if (ts.isObjectLiteralExpression(v)) objToMap(v, key + '.', out);
    else if (ts.isStringLiteral(v) || ts.isNoSubstitutionTemplateLiteral(v)) out.set(key, v.text);
    else out.set(key, v.getText());
  }
  return out;
}
const dictFile = parse(I18N);
const dicts = {};
dictFile.forEachChild((n) => {
  if (!ts.isVariableStatement(n)) return;
  for (const d of n.declarationList.declarations) {
    if ((d.name.text === 'ru' || d.name.text === 'kz') && d.initializer && ts.isObjectLiteralExpression(d.initializer)) dicts[d.name.text] = objToMap(d.initializer);
  }
});
const { ru, kz } = dicts;
if (!ru || !kz) {
  console.error('Не нашёл объекты ru / kz в src/lib/i18n.ts');
  process.exit(2);
}
const vars = (s) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort().join(',');
for (const [k, v] of ru) {
  if (!kz.has(k)) add('нет перевода', `${k}  (ru: «${v}»)`);
  else {
    const z = kz.get(k);
    if (!z.trim()) add('пусто', k);
    if (vars(v) !== vars(z)) add('подстановки', `${k}: ru {{${vars(v)}}} ≠ kz {{${vars(z)}}}`);
    if (z === v && /[А-Яа-яЁё]/.test(v) && !SAME_OK.has(v)) add('не переведено', `${k}: «${v}»`);
  }
}
for (const k of kz.keys()) if (!ru.has(k)) add('лишний ключ', `kz.${k}`);

// ---------- 4–5: исходники ----------
function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f.name) && !f.name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}
const isPrefixUsed = (key) => [...ru.keys()].some((k) => k.startsWith(key + '.'));
for (const file of walk(SRC)) {
  const sf = parse(file);
  const rel = path.relative(root, file).replaceAll('\\', '/');
  const where = (n) => `${rel}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const visit = (n) => {
    // t('key') / tr('key') / i18n.t('key')
    if (ts.isCallExpression(n) && n.arguments.length && ts.isStringLiteral(n.arguments[0])) {
      const callee = n.expression.getText(sf);
      if (/^(t|tr|i18n\.t)$/.test(callee)) {
        const key = n.arguments[0].text;
        if (!ru.has(key) && !isPrefixUsed(key)) add('нет ключа', `${where(n)}  ${callee}('${key}')`);
      }
    }
    if (!SKIP_FILES.has(file)) {
      let text = null;
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) text = n.text;
      else if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) text = n.text;
      else if (ts.isJsxText(n)) text = n.text.trim();
      if (text && /[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(text) && !LITERAL_OK.some((re) => re.test(text.trim()))) {
        // разрешаем кириллицу в import-путях и в аргументах console.*
        const parent = n.parent;
        const inConsole = parent && ts.isCallExpression(parent) && /^console\./.test(parent.expression.getText(sf));
        // пометка «i18n-ok» в той же строке — осознанное исключение (например, название языка на нём самом)
        const line = sf.text.split('\n')[sf.getLineAndCharacterOfPosition(n.getStart()).line] ?? '';
        if (!inConsole && !line.includes('i18n-ok')) add('текст в коде', `${where(n)}  «${text.trim().slice(0, 60)}»`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\nНайдено проблем: ${problems.length}`);
  process.exit(1);
}
console.log(`OK: казахский перевод полный — ${ru.size} ключей, в коде нет русского текста мимо i18n.`);
