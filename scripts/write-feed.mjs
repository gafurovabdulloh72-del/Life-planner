#!/usr/bin/env node
/** Yangilanish faylini yozadi. Foydalanish:
 *  node scripts/write-feed.mjs <feed.json> <versiya> <url> <sha256|-> <size|-> <izoh> [required] */
import fs from 'node:fs';

const [feed, version, url, sha, size, notes = '', required = 'false'] = process.argv.slice(2);
if (!feed || !version || !url) {
  console.error('Foydalanish: write-feed.mjs <fayl> <versiya> <url> <sha256|-> <size|-> [izoh] [required]');
  process.exit(1);
}
if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error('Versiya 1.2.3 ko‘rinishida bo‘lsin.'); process.exit(1); }
if (!/^https:\/\//.test(url)) { console.error('Havola https bo‘lishi shart.'); process.exit(1); }

const data = {
  version,
  notes: String(notes).slice(0, 2000),
  url,
  publishedAt: new Date().toISOString().slice(0, 10),
  size: size && size !== '-' ? Number(size) : null,
  sha256: sha && sha !== '-' ? sha : null,
  required: required === 'true'
};
fs.writeFileSync(feed, JSON.stringify(data, null, 2) + '\n');
console.log('Yozildi:', feed);
console.log(JSON.stringify(data, null, 2));
