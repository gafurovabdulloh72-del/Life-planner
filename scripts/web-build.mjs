/**
 * Sayt uchun build — brauzerdagi reja ilovasini yig'adi.
 *
 * Dastur UI'si (core.js, app.js, style.css) bitta manbada turadi: app/src/ui/.
 * Bu skript o'sha fayllarni web/app/ ichiga nusxalaydi, shunda sayt va Mac
 * ilovasi aynan bir xil rejani ko'rsatadi. Vercel'da buildCommand sifatida
 * ishga tushadi; lokal tekshiruvda ham qo'lda chaqirsa bo'ladi.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const src = join(repo, 'app', 'src', 'ui');
const dest = join(repo, 'web', 'app');

// Dasturdan aynan olinadigan, o'zgartirilmaydigan fayllar.
const SHARED = ['core.js', 'app.js', 'style.css'];

export function buildWeb() {
  mkdirSync(dest, { recursive: true });
  for (const name of SHARED) {
    copyFileSync(join(src, name), join(dest, name));
  }
  return { dest, files: SHARED };
}

// To'g'ridan-to'g'ri ishga tushirilganda (Vercel build yoki qo'lda).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = buildWeb();
  console.log(`web/app tayyor: ${r.files.join(', ')}`);
}
