/**
 * Sayt ilovasi build'ini tekshiradi: umumiy UI fayllari web/app/ ga
 * nusxalanadimi va ko'chirilgan core.js haqiqatan ishlaydimi.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildWeb } from '../../../scripts/web-build.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..', '..');
const appDir = join(repo, 'web', 'app');

test('build umumiy UI fayllarini web/app ga nusxalaydi', () => {
  const r = buildWeb();
  for (const f of ['core.js', 'app.js', 'style.css']) {
    const p = join(appDir, f);
    assert.ok(existsSync(p), f + ' nusxalanmadi');
    assert.ok(statSync(p).size > 0, f + ' bo‘sh');
  }
  // Shell va brauzer qatlami joyida.
  assert.ok(existsSync(join(appDir, 'index.html')), 'index.html yo‘q');
  assert.ok(existsSync(join(appDir, 'web.js')), 'web.js yo‘q');
});

test('core.js ishlaydi va web nusxasi manba bilan bir xil', async () => {
  buildWeb();
  const { readFileSync } = await import('node:fs');
  // Manbani yuklab (u type:module ostida emas) mantiqni tekshiramiz.
  const require = createRequire(import.meta.url);
  const Core = require(join(repo, 'app', 'src', 'ui', 'core.js'));
  const db = Core.blank();
  assert.equal(db.schemaVersion, 1);
  assert.doesNotThrow(() => Core.validate(db));
  for (const k of Core.collections) assert.ok(Array.isArray(db[k]), k + ' massiv emas');
  // Saytga aynan o'sha fayl ketadi.
  assert.equal(
    readFileSync(join(appDir, 'core.js'), 'utf8'),
    readFileSync(join(repo, 'app', 'src', 'ui', 'core.js'), 'utf8'),
    'web/app/core.js manbadan farq qiladi'
  );
});

test('web shell CSP server bilan ulanishga ruxsat beradi (connect-src self)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(join(appDir, 'index.html'), 'utf8');
  assert.match(html, /connect-src 'self'/, 'connect-src self yo‘q');
  assert.match(html, /web\.js/, 'web.js ulanmagan');
});
