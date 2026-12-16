/**
 * Ovozli/matnli xabardan chiqqan "amallar" (ops) ni Life Planner bazasiga qo'llash.
 * Har bir amal faqat schemaVersion 1 ruxsat bergan maydonlarni to'ldiradi,
 * shuning uchun hozirgi o'rnatilgan ilova ham bu yozuvlarni muammosiz o'qiydi.
 */
import { Core } from './store.js';

export const OP_KINDS = [
  'task.add', 'task.done',
  'habit.log', 'habit.add',
  'daily.set',
  'transaction.add',
  'workout.add',
  'meal.add',
  'book.log',
  'journal.add',
  'note.add',
  'goal.progress',
  'focus.add',
  'contact.add',
  'project.add'
];

const norm = (s) => String(s ?? '')
  .toLowerCase()
  .replace(/[‘’ʻ'`]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/** Nomi bo'yicha eng mos yozuvni topish: aniq -> boshlanishi -> ichida -> so'z kesishmasi. */
export function findByTitle(list, query) {
  const q = norm(query);
  if (!q) return null;
  const scored = list.map(r => {
    const t = norm(r.title);
    let score = 0;
    if (t === q) score = 100;
    else if (t.startsWith(q) || q.startsWith(t)) score = 80;
    else if (t.includes(q) || q.includes(t)) score = 60;
    else {
      const a = new Set(t.split(' ').filter(w => w.length > 2));
      const b = new Set(q.split(' ').filter(w => w.length > 2));
      const hit = [...b].filter(w => a.has(w)).length;
      if (hit) score = 20 + hit * 10;
    }
    return { r, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
  return scored.length ? scored[0].r : null;
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const COLLECTIONS = Core.collections;
const int = (v) => Math.round(Number(v));
const text = (v, max = 500) => String(v ?? '').trim().slice(0, max);

function needDate(op, today) {
  const d = op.date || today || Core.day();
  if (!Core.validDate(d)) throw new Error(`Sana noto‘g‘ri: ${op.date}`);
  return d;
}

function pushDailyNote(db, date, line) {
  const cur = db.daily[date] || {};
  const prev = cur.note ? cur.note + '\n' : '';
  db.daily[date] = { ...cur, note: (prev + line).slice(0, 50000) };
}

/**
 * Bitta amalni bazaga qo'llaydi (ichki — belgi qo'yilmagan holda).
 */
function applyOpInner(db, op, today) {
  if (!op || typeof op !== 'object') throw new Error('Amal bo‘sh.');
  const kind = String(op.kind || '');
  if (!OP_KINDS.includes(kind)) throw new Error(`Noma’lum amal: ${kind}`);

  switch (kind) {
    case 'task.add': {
      const title = text(op.title);
      if (!title) throw new Error('Vazifa nomi kerak.');
      const t = { id: Core.uid(), title, done: false };
      if (op.date) { if (!Core.validDate(op.date)) throw new Error('Vazifa sanasi noto‘g‘ri.'); t.date = op.date; }
      if (op.time) t.time = String(op.time);
      if (op.repeat && op.repeat !== 'none') {
        t.repeat = op.repeat;
        t.date = t.date || today || Core.day();
        t.doneDates = [];
      }
      if (op.notes) t.notes = text(op.notes, 50000);
      if (op.projectId) t.projectId = op.projectId;
      db.tasks.push(t);
      return { ok: true, summary: `Vazifa qo‘shildi: ${title}${t.date ? ' (' + t.date + ')' : ''}` };
    }

    case 'task.done': {
      const date = needDate(op, today);
      const candidates = db.tasks.filter(t => !t.date || Core.occurs(t, date) || t.date === date);
      const t = findByTitle(candidates.length ? candidates : db.tasks, op.match || op.title);
      if (!t) throw new Error(`"${op.match || op.title}" nomli vazifa topilmadi.`);
      Core.toggleTask(t, date);
      const done = Core.completed(t, date);
      return { ok: true, summary: `${t.title} — ${done ? 'bajarildi' : 'belgisi olindi'}` };
    }

    case 'habit.add': {
      const title = text(op.title);
      if (!title) throw new Error('Odat nomi kerak.');
      if (findByTitle(db.habits, title)) throw new Error(`"${title}" odati allaqachon bor.`);
      db.habits.push({
        id: Core.uid(),
        title,
        target: clamp(int(op.target || 1), 1, 100),
        start: op.start && Core.validDate(op.start) ? op.start : (today || Core.day()),
        weekdays: (() => {
          const w = Array.isArray(op.weekdays) && op.weekdays.length
            ? [...new Set(op.weekdays.map(int))].filter(n => n >= 0 && n <= 6)
            : [];
          return w.length ? w : [0, 1, 2, 3, 4, 5, 6];
        })(),
        logs: {}
      });
      return { ok: true, summary: `Yangi odat: ${title}` };
    }

    case 'habit.log': {
      const date = needDate(op, today);
      let h = findByTitle(db.habits, op.match || op.title);
      let created = false;
      if (!h) {
        if (op.createIfMissing === false) throw new Error(`"${op.match || op.title}" odati topilmadi.`);
        applyOpInner(db, { kind: 'habit.add', title: op.match || op.title, start: date });
        h = db.habits[db.habits.length - 1];
        created = true;
      }
      if (h.start > date) h.start = date;
      const want = op.count === undefined ? Math.max(1, int(h.target || 1)) : clamp(int(op.count), 0, 100);
      h.logs = h.logs || {};
      h.logs[date] = want;
      if (want === 0) delete h.logs[date];
      if (op.at) pushDailyNote(db, date, `${h.title}: ${op.at}`);
      const streak = Core.streak(h, today || Core.day());
      return {
        ok: true,
        summary: `${h.title} — ${date} belgilandi${op.at ? ' (' + op.at + ')' : ''}` +
          `${streak > 1 ? `, ketma-ket ${streak} kun` : ''}${created ? ' — yangi odat yaratildi' : ''}`
      };
    }

    case 'daily.set': {
      const date = needDate(op, today);
      const cur = { ...(db.daily[date] || {}) };
      const limits = { water: [0, 100], sleep: [0, 24], weight: [0, 500], mood: [0, 5] };
      const touched = [];
      for (const [k, [lo, hi]] of Object.entries(limits)) {
        if (op[k] === undefined || op[k] === null) continue;
        const v = Number(op[k]);
        if (!Number.isFinite(v)) throw new Error(`${k}: raqam noto‘g‘ri.`);
        cur[k] = op.mode === 'add' ? clamp((cur[k] || 0) + v, lo, hi) : clamp(v, lo, hi);
        touched.push(`${k}=${cur[k]}`);
      }
      if (op.note) { cur.note = ((cur.note ? cur.note + '\n' : '') + text(op.note, 50000)).slice(0, 50000); touched.push('izoh'); }
      if (!touched.length) throw new Error('Kunlik yozuvda o‘zgartiradigan narsa yo‘q.');
      db.daily[date] = cur;
      return { ok: true, summary: `Kunlik (${date}): ${touched.join(', ')}` };
    }

    case 'transaction.add': {
      const date = needDate(op, today);
      const type = op.type === 'income' ? 'income' : 'expense';
      const amount = int(op.amount);
      if (!Number.isFinite(amount) || amount < 1) throw new Error('Summani aniqlay olmadim.');
      const title = text(op.title) || (type === 'income' ? 'Daromad' : 'Xarajat');
      db.transactions.push({
        id: Core.uid(), title, type, amount, date,
        ...(op.category ? { category: text(op.category, 200) } : {})
      });
      const fmt = amount.toLocaleString('ru-RU');
      return { ok: true, summary: `${type === 'income' ? 'Daromad' : 'Xarajat'}: ${title} — ${fmt} so‘m (${date})` };
    }

    case 'workout.add': {
      const date = needDate(op, today);
      const duration = clamp(int(op.duration || 30), 1, 1440);
      const title = text(op.title) || 'Mashg‘ulot';
      db.workouts.push({
        id: Core.uid(), title, date, duration,
        done: op.done === false ? false : true,
        ...(op.kind ? { kind: text(op.kind, 200) } : {}),
        ...(op.notes ? { notes: text(op.notes, 50000) } : {})
      });
      return { ok: true, summary: `Mashg‘ulot: ${title} — ${duration} daqiqa (${date})` };
    }

    case 'meal.add': {
      const date = needDate(op, today);
      const title = text(op.title);
      if (!title) throw new Error('Ovqat nomi kerak.');
      const m = { id: Core.uid(), title, date, eaten: op.eaten === false ? false : true };
      for (const k of ['calories', 'protein', 'carbs', 'fat']) {
        if (op[k] !== undefined && op[k] !== null) {
          const v = int(op[k]);
          if (Number.isFinite(v) && v >= 0) m[k] = v;
        }
      }
      if (op.mealType) m.mealType = text(op.mealType, 200);
      if (op.portion) m.portion = text(op.portion, 200);
      db.meals.push(m);
      return { ok: true, summary: `Ovqat: ${title}${m.calories ? ' — ' + m.calories + ' kkal' : ''} (${date})` };
    }

    case 'book.log': {
      const date = needDate(op, today);
      const b = findByTitle(db.books, op.match || op.title);
      if (!b) throw new Error(`"${op.match || op.title}" nomli kitob topilmadi.`);
      const pages = int(op.pages);
      if (!Number.isFinite(pages) || pages < 1) throw new Error('Nechta bet o‘qiganini aniqlay olmadim.');
      b.logs = b.logs || [];
      b.logs.push({ date, pages });
      b.current = clamp((b.current || 0) + pages, 0, b.total);
      if (b.current >= b.total) b.status = 'done';
      else if (b.status === 'planned') b.status = 'reading';
      return { ok: true, summary: `${b.title}: +${pages} bet → ${b.current}/${b.total}${b.status === 'done' ? ' — tugatildi!' : ''}` };
    }

    case 'journal.add': {
      const date = needDate(op, today);
      const e = { id: Core.uid(), title: text(op.title) || date, date };
      for (const k of ['body', 'wins', 'gratitude', 'tomorrow']) if (op[k]) e[k] = text(op[k], 50000);
      if (!e.body && !e.wins && !e.gratitude && !e.tomorrow) throw new Error('Kundalik matni bo‘sh.');
      db.journal.push(e);
      return { ok: true, summary: `Kundalikka yozildi (${date})` };
    }

    case 'note.add': {
      const title = text(op.title);
      if (!title) throw new Error('Eslatma nomi kerak.');
      db.notes.push({
        id: Core.uid(), title,
        ...(op.body ? { body: text(op.body, 50000) } : {}),
        ...(op.pinned ? { pinned: true } : {})
      });
      return { ok: true, summary: `Eslatma: ${title}` };
    }

    case 'goal.progress': {
      const g = findByTitle(db.goals, op.match || op.title);
      if (!g) throw new Error(`"${op.match || op.title}" nomli maqsad topilmadi.`);
      const v = Number(op.current);
      if (!Number.isFinite(v)) throw new Error('Maqsad qiymati noto‘g‘ri.');
      g.current = clamp(op.mode === 'add' ? (g.current || 0) + v : v, 0, 1e12);
      const pct = g.target ? Math.round(g.current / g.target * 100) : 0;
      return { ok: true, summary: `${g.title}: ${g.current}/${g.target} (${pct}%)` };
    }

    case 'focus.add': {
      const date = needDate(op, today);
      const minutes = clamp(int(op.minutes || 25), 1, 180);
      db.focusSessions.push({
        id: Core.uid(), title: text(op.label || op.title) || 'Fokus', date, minutes
      });
      return { ok: true, summary: `Fokus: ${minutes} daqiqa (${date})` };
    }

    case 'contact.add': {
      const title = text(op.title);
      if (!title) throw new Error('Ism kerak.');
      db.contacts.push({
        id: Core.uid(), title,
        ...(op.phone ? { phone: text(op.phone, 200) } : {}),
        ...(op.relation ? { relation: text(op.relation, 200) } : {}),
        ...(op.birthday && Core.validDate(op.birthday) ? { birthday: op.birthday } : {})
      });
      return { ok: true, summary: `Kontakt: ${title}` };
    }

    case 'project.add': {
      const title = text(op.title);
      if (!title) throw new Error('Loyiha nomi kerak.');
      db.projects.push({
        id: Core.uid(), title,
        status: ['active', 'paused', 'done'].includes(op.status) ? op.status : 'active',
        ...(op.client ? { client: text(op.client, 200) } : {}),
        ...(op.notes ? { notes: text(op.notes, 50000) } : {})
      });
      return { ok: true, summary: `Loyiha: ${title}` };
    }

    default:
      throw new Error(`Amal qo‘llab-quvvatlanmaydi: ${kind}`);
  }
}

/**
 * Bitta amalni qo'llaydi va yangi paydo bo'lgan yozuvlarni "Telegramdan kelgan"
 * deb belgilaydi. core.js validate() faqat o'zi biladigan maydonlarni tekshirgani
 * uchun bu qo'shimcha maydonlar eski ilovaga ham xalaqit bermaydi.
 *
 * @returns {{ok:true, summary:string}} yoki xato tashlaydi.
 */
export function applyOp(db, op, { source = 'telegram', today = Core.day() } = {}) {
  const before = Object.fromEntries(COLLECTIONS.map(k => [k, db[k].length]));
  const result = applyOpInner(db, op, today);
  const at = new Date().toISOString();
  for (const k of COLLECTIONS) {
    for (const r of db[k].slice(before[k])) {
      r.source = source;
      r.createdAt = r.createdAt || at;
    }
  }
  return result;
}

/** Amallar ro'yxatini ketma-ket qo'llaydi; xatolar yig'iladi, qolganlari davom etadi. */
export function applyAll(db, ops, { today = Core.day() } = {}) {
  const done = [], failed = [];
  for (const op of ops) {
    try { done.push({ op, ...applyOp(db, op, { today }) }); }
    catch (e) { failed.push({ op, error: e.message }); }
  }
  return { done, failed };
}
