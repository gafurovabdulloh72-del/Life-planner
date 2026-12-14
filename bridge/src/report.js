/** Kunlik va haftalik hisobot matnlari. */
import { Core } from './store.js';

const money = (n) => Math.round(n).toLocaleString('ru-RU') + ' so‘m';
const bar = (done, total, width = 10) => {
  if (!total) return '—';
  const f = Math.round(done / total * width);
  return '▓'.repeat(f) + '░'.repeat(width - f);
};
const MOODS = ['', '\u{1F61E}', '\u{1F641}', '\u{1F610}', '\u{1F642}', '\u{1F604}'];

export function dailyReport(db, date = Core.day()) {
  const s = Core.dayStats(db, date);
  const d = Core.daily(db, date);
  const L = [`\u{1F4C5} *${date}* — kunlik hisobot`, ''];

  L.push(`✅ Vazifalar: ${s.done}/${s.tasks} ${bar(s.done, s.tasks)}`);
  L.push(`\u{1F501} Odatlar: ${s.habitsDone}/${s.habits} ${bar(s.habitsDone, s.habits)}`);

  const missed = db.habits
    .filter(h => Core.scheduled(h, date) && !Core.habitDone(h, date))
    .map(h => h.title);
  if (missed.length) L.push(`   qoldi: ${missed.join(', ')}`);

  const streaks = db.habits
    .map(h => ({ t: h.title, n: Core.streak(h, date) }))
    .filter(x => x.n >= 3)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  if (streaks.length) L.push(`\u{1F525} ${streaks.map(x => `${x.t} ${x.n} kun`).join(' · ')}`);

  L.push('');
  const body = [];
  if (d.sleep) body.push(`\u{1F634} uyqu ${d.sleep} soat${db.settings.sleepGoal ? ` (maqsad ${db.settings.sleepGoal})` : ''}`);
  if (d.water) body.push(`\u{1F4A7} suv ${d.water}/${db.settings.waterGoal} stakan`);
  if (d.weight) body.push(`⚖️ ${d.weight} kg`);
  if (d.mood) body.push(`${MOODS[Math.round(d.mood)] || ''} kayfiyat ${d.mood}/5`);
  if (s.workouts) body.push(`\u{1F3CB}️ mashq ${s.workouts} daqiqa`);
  if (s.focus) body.push(`\u{1F3AF} fokus ${s.focus} daqiqa`);
  if (s.pages) body.push(`\u{1F4D6} ${s.pages} bet`);
  if (body.length) L.push(body.join('\n'));
  else L.pop();

  const tx = db.transactions.filter(t => t.date === date);
  if (tx.length) {
    const inc = tx.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0);
    const exp = tx.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
    L.push('');
    if (inc) L.push(`➕ kirim ${money(inc)}`);
    if (exp) L.push(`➖ chiqim ${money(exp)}`);
  }

  const overdue = db.tasks.filter(t => t.date && t.date < date && !Core.completed(t, date) && (!t.repeat || t.repeat === 'none'));
  if (overdue.length) {
    L.push('', `⏰ Kechikkan (${overdue.length}): ${overdue.slice(0, 5).map(t => t.title).join(', ')}`);
  }

  if (!s.tasks && !s.habits && !body.length && !tx.length) {
    L.push('_Bugun hech narsa yozilmagan._');
  }
  return L.join('\n');
}

export function weeklyReport(db, endDate = Core.day()) {
  const start = Core.week(endDate);
  const dates = Core.days(start, 7).filter(d => d <= endDate);
  const L = [`\u{1F4CA} *Hafta: ${dates[0]} — ${dates[dates.length - 1]}*`, ''];

  let tasks = 0, done = 0, habitSlots = 0, habitDone = 0, workout = 0, focus = 0, pages = 0;
  const sleeps = [], moods = [];
  for (const d of dates) {
    const s = Core.dayStats(db, d);
    tasks += s.tasks; done += s.done;
    habitSlots += s.habits; habitDone += s.habitsDone;
    workout += s.workouts; focus += s.focus; pages += s.pages;
    const day = Core.daily(db, d);
    if (day.sleep) sleeps.push(day.sleep);
    if (day.mood) moods.push(day.mood);
  }
  const avg = (a) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length) : 0;

  L.push(`✅ Vazifalar: ${done}/${tasks} ${bar(done, tasks)}`);
  L.push(`\u{1F501} Odatlar: ${habitDone}/${habitSlots} ${bar(habitDone, habitSlots)}`);
  L.push('');
  if (workout) L.push(`\u{1F3CB}️ Mashq: ${workout} daqiqa`);
  if (focus) L.push(`\u{1F3AF} Fokus: ${focus} daqiqa`);
  if (pages) L.push(`\u{1F4D6} O‘qildi: ${pages} bet`);
  if (sleeps.length) L.push(`\u{1F634} O‘rtacha uyqu: ${avg(sleeps).toFixed(1)} soat`);
  if (moods.length) L.push(`\u{1F642} O‘rtacha kayfiyat: ${avg(moods).toFixed(1)}/5`);

  const m = Core.monthStats(db, endDate.slice(0, 7));
  L.push('', `\u{1F4B0} *${endDate.slice(0, 7)}*: kirim ${money(m.income)} · chiqim ${money(m.expense)} · qoldi ${money(m.income - m.expense)}`);

  const top = db.habits
    .map(h => ({ t: h.title, n: dates.filter(d => Core.scheduled(h, d) && Core.habitDone(h, d)).length, of: dates.filter(d => Core.scheduled(h, d)).length }))
    .filter(x => x.of)
    .sort((a, b) => (b.n / b.of) - (a.n / a.of));
  if (top.length) {
    L.push('', '*Odatlar bo‘yicha:*');
    for (const x of top.slice(0, 8)) L.push(`${x.t}: ${x.n}/${x.of} ${bar(x.n, x.of, 7)}`);
  }

  const goals = db.goals.filter(g => g.target);
  if (goals.length) {
    L.push('', '*Maqsadlar:*');
    for (const g of goals.slice(0, 6)) {
      L.push(`${g.title}: ${g.current}/${g.target} (${Math.round(g.current / g.target * 100)}%)`);
    }
  }
  return L.join('\n');
}
