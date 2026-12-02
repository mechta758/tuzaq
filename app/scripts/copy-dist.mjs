// Копирует собранный веб (app/dist) в backend/web/app — его отдаёт web.py на «/».
// Шрифты и иконки Expo кладёт в dist/assets/node_modules/… — а Railway CLI (и многие хостинги) при загрузке
// пропускают любые папки node_modules. Поэтому переименовываем её в assets/vendor и правим ссылки в JS/HTML.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..', 'dist');
const dst = path.resolve(here, '..', '..', 'backend', 'web', 'app');

if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error('Нет app/dist/index.html — сначала выполните: npx expo export --platform web');
  process.exit(1);
}
// очищаем содержимое, а не саму папку: на Windows её может держать открытый терминал или проводник
fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(dst)) fs.rmSync(path.join(dst, f), { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });

const from = path.join(dst, 'assets', 'node_modules');
if (fs.existsSync(from)) {
  fs.renameSync(from, path.join(dst, 'assets', 'vendor'));
  let changed = 0;
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(js|html|json|css|map)$/.test(f.name)) {
        const s = fs.readFileSync(p, 'utf8');
        if (s.includes('/assets/node_modules/')) {
          fs.writeFileSync(p, s.replaceAll('/assets/node_modules/', '/assets/vendor/'));
          changed++;
        }
      }
    }
  };
  walk(dst);
  console.log(`assets/node_modules → assets/vendor (ссылки исправлены в ${changed} файлах)`);
}
console.log(`Готово: ${src} → ${dst}`);
