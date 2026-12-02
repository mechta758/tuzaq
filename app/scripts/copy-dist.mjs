// Копирует собранный веб (app/dist) в backend/web/app — его отдаёт web.py на «/».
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
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log(`Готово: ${src} → ${dst}`);
