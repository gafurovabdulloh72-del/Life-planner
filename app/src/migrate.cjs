/**
 * Ilova 1.0.0 da "Life Desk" deb atalgan va ma'lumotni shu nomli papkada
 * saqlagan. Nom "Life Planner" ga o'zgargani uchun eski papkani bir marta
 * ko'chiramiz — aks holda foydalanuvchi butun tarixini yo'qotgandek ko'radi.
 *
 * Eski papka O'CHIRILMAYDI: nusxa olinadi, shunda xato bo'lsa qaytish mumkin.
 */
const fs = require('node:fs');
const path = require('node:path');

const OLD_NAME = 'Life Desk';
const NEW_NAME = 'Life Planner';

function migrate(appData, { oldName = OLD_NAME, newName = NEW_NAME } = {}) {
  const from = path.join(appData, oldName);
  const to = path.join(appData, newName);

  if (fs.existsSync(to)) return { migrated: false, reason: 'already' };
  if (!fs.existsSync(from) || !fs.statSync(from).isDirectory()) return { migrated: false, reason: 'nothing' };

  // Yarim ko'chirilgan papka qolmasligi uchun avval yonidagi vaqtinchalik
  // papkaga nusxalaymiz, hammasi joyida bo'lgandagina o'z nomini beramiz.
  const staging = to + '.ko-chirilmoqda';
  try { fs.rmSync(staging, { recursive: true, force: true }); } catch {}

  const copied = [];
  try {
    fs.mkdirSync(staging, { recursive: true, mode: 0o700 });
    for (const name of fs.readdirSync(from)) {
      const src = path.join(from, name);
      const dest = path.join(staging, name.replace(/^life-desk/, 'life-planner'));
      const stat = fs.statSync(src);
      if (stat.isDirectory()) fs.cpSync(src, dest, { recursive: true });
      else if (stat.isFile()) fs.copyFileSync(src, dest);
      else continue;
      copied.push(path.basename(dest));
    }
    fs.renameSync(staging, to);
    return { migrated: true, from, to, files: copied };
  } catch (e) {
    try { fs.rmSync(staging, { recursive: true, force: true }); } catch {}
    return { migrated: false, reason: 'error', error: e.message };
  }
}

module.exports = { migrate, OLD_NAME, NEW_NAME };
