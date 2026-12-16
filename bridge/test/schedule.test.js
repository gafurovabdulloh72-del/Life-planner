import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSchedule, nowIn, isDue } from '../src/schedule.js';

test('parseSchedule — faqat vaqt', () => {
  assert.deepEqual(parseSchedule('21:30'), { weekday: null, hour: 21, minute: 30 });
});
test('parseSchedule — kun va vaqt', () => {
  assert.deepEqual(parseSchedule('sun 20:00'), { weekday: 0, hour: 20, minute: 0 });
  assert.deepEqual(parseSchedule('dush 07:05'), { weekday: 1, hour: 7, minute: 5 });
});
test('parseSchedule — noto‘g‘ri qiymatlar', () => {
  for (const bad of ['', 'kechqurun', '25:00', '12:99', 'xyz 10:00']) {
    assert.equal(parseSchedule(bad), null, bad);
  }
});
test('nowIn — Toshkent vaqti UTC dan 5 soat oldinda', () => {
  const at = new Date('2026-12-14T03:00:00Z');
  const n = nowIn('Asia/Tashkent', at);
  assert.equal(n.date, '2026-12-14');
  assert.equal(n.hour, 8);
  assert.equal(n.weekday, 1); // dushanba
});
test('isDue — vaqt kelmagan bo‘lsa yo‘q', () => {
  const at = new Date('2026-12-14T10:00:00Z'); // Toshkentda 15:00
  assert.equal(isDue('21:30', 'Asia/Tashkent', '', at), false);
});
test('isDue — vaqt kelgan bo‘lsa ha', () => {
  const at = new Date('2026-12-14T17:00:00Z'); // Toshkentda 22:00
  assert.equal(isDue('21:30', 'Asia/Tashkent', '', at), true);
});
test('isDue — bir kunda ikki marta yubormaydi', () => {
  const at = new Date('2026-12-14T17:00:00Z');
  assert.equal(isDue('21:30', 'Asia/Tashkent', '2026-12-14', at), false);
});
test('isDue — haftalik o‘z kunida vaqti kelganda yuboriladi', () => {
  const sun = new Date('2026-12-13T17:00:00Z'); // yakshanba 22:00 Toshkent
  assert.equal(isDue('sun 20:00', 'Asia/Tashkent', '', sun), true);
});
test('isDue — haftalik: kuni kelmaganda (vaqtdan oldin) yo‘q', () => {
  const sunEarly = new Date('2026-12-13T10:00:00Z'); // yakshanba 15:00, 20:00 dan oldin
  assert.equal(isDue('sun 20:00', 'Asia/Tashkent', '', sunEarly), false);
});
test('isDue — haftalik: bot o‘sha kuni uxlab qolsa, keyingi kuni o‘tkazib yubormaydi', () => {
  const mon = new Date('2026-12-14T17:00:00Z'); // dushanba — yakshanba o‘tib ketgan
  assert.equal(isDue('sun 20:00', 'Asia/Tashkent', '', mon), true, 'uxlab qolgan hisobot dushanba yuboriladi');
});
test('isDue — haftalik: shu haftada yuborilgan bo‘lsa qayta yubormaydi', () => {
  const mon = new Date('2026-12-14T17:00:00Z');
  assert.equal(isDue('sun 20:00', 'Asia/Tashkent', '2026-12-13', mon), false, 'yakshanba yuborilgan — dushanba takrorlanmaydi');
});
test('isDue — o‘chirilgan jadval', () => {
  assert.equal(isDue('', 'Asia/Tashkent', '', new Date()), false);
});
