/** Hisobotlarni belgilangan vaqtda yuborish. */
import { Core } from './store.js';

const DAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
  yak: 0, dush: 1, sesh: 2, chor: 3, pay: 4, jum: 5, shan: 6 };

/** "21:30" yoki "sun 20:00" ni tahlil qiladi. */
export function parseSchedule(spec) {
  const s = String(spec || '').trim().toLowerCase();
  if (!s) return null;
  const m = /^(?:([a-z]+)\s+)?([01]?\d|2[0-3]):([0-5]\d)$/.exec(s);
  if (!m) return null;
  const weekday = m[1] === undefined ? null : DAYS[m[1].slice(0, 4)] ?? DAYS[m[1].slice(0, 3)];
  if (m[1] !== undefined && weekday === undefined) return null;
  return { weekday, hour: +m[2], minute: +m[3] };
}

/** Mahalliy vaqtni berilgan vaqt mintaqasida oladi. */
export function nowIn(timezone, at = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'short'
  });
  const p = Object.fromEntries(f.formatToParts(at).map(x => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    hour: +p.hour % 24,
    minute: +p.minute,
    weekday: DAYS[p.weekday.toLowerCase().slice(0, 3)] ?? 0
  };
}

/**
 * Hisobot yuborish vaqti keldimi? Kuniga bir marta ishlaydi:
 * `lastSent` oxirgi yuborilgan sana (YYYY-MM-DD).
 */
export function isDue(spec, timezone, lastSent, at = new Date()) {
  const sch = parseSchedule(spec);
  if (!sch) return false;
  const now = nowIn(timezone, at);
  if (lastSent === now.date) return false;
  if (sch.weekday !== null && sch.weekday !== now.weekday) return false;
  const nowMin = now.hour * 60 + now.minute;
  const dueMin = sch.hour * 60 + sch.minute;
  // Vaqt kelgan bo'lsa yuboramiz; kompyuter uxlab qolgan bo'lsa,
  // uyg'ongach shu kun ichida bir marta baribir yuboriladi.
  return nowMin >= dueMin;
}
