/** Erkin matnni (ovozdan chiqqan) Life Planner amallariga aylantirish. */
import { generateJson } from './llm.js';
import { Core } from './store.js';
import { OP_KINDS } from './ops.js';

const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];

/** Modelga baza haqida qisqa kontekst beramiz — nomlarni to'g'ri topishi uchun. */
export function buildContext(db, today = Core.day()) {
  const names = (list, n = 40) => list.slice(0, n).map(r => r.title).filter(Boolean);
  const openTasks = db.tasks
    .filter(t => !Core.completed(t, today))
    .filter(t => !t.date || t.date <= today || Core.occurs(t, today))
    .slice(0, 40);
  return {
    today,
    weekday: WEEKDAYS[Core.date(today).getDay()],
    habits: names(db.habits),
    books: db.books.filter(b => b.status !== 'done').map(b => b.title).slice(0, 20),
    goals: names(db.goals, 20),
    projects: db.projects.filter(p => p.status === 'active').map(p => p.title).slice(0, 20),
    openTasks: openTasks.map(t => t.title)
  };
}

export const SYSTEM = `Sen Life Planner degan shaxsiy rejalashtirgich ilovasining yozuv yordamchisisan.
Foydalanuvchi o'zbek tilida gapiradi va kun davomida nima qilganini yoki nima qilishi kerakligini aytadi.
Sening vazifang — uning gapini ilova tushunadigan aniq amallar (ops) ro'yxatiga aylantirish.

QOIDALAR:
1. Faqat foydalanuvchi aytgan narsani yoz. O'zingdan vazifa, summa yoki sana o'ylab topma.
2. O'tgan zamon ("qildim", "turdim", "yedim", "to'ladim") — bu BAJARILGAN ish, uni belgilash kerak.
   Kelasi zamon yoki niyat ("qilishim kerak", "ertaga boraman", "esimda tursin") — bu YANGI VAZIFA.
2a. HECH QACHON bir gapdan ikkinchi xulosa chiqarma. Faqat aytilgan ishni yoz.
   Masalan "montajdan pul tushdi" — bu faqat daromad yozuvi; "montajni yubordim" deyilmagan bo'lsa,
   vazifani bajarilgan deb BELGILAMA. Har bir amal gapda to'g'ridan-to'g'ri aytilgan bo'lishi shart.
3. Sana aytilmasa, 'date' maydonini bugungi sanaga qo'y.
   "kecha" = kechagi sana, "ertaga" = ertangi sana, "dushanba" kabi kun nomlari — eng yaqin mos kun.
4. Takrorlanuvchi odatlar (erta turish, suv ichish, kitob o'qish, mashq) uchun 'habit.log' ishlat.
   Agar gapda aniq vaqt bo'lsa ("5 da turdim"), uni 'at' maydoniga "05:00" ko'rinishida yoz.
5. Pul: "ming" = 1000, "million" = 1000000. "50 ming" => amount 50000.
   Sarfladim/to'ladim/oldim(xarid) => type "expense". Ishladim/tushdi/oldim(maosh) => type "income".
6. Uyqu soatlari, suv (stakan), kayfiyat (1-5), vazn (kg) => 'daily.set'.
   Suv uchun odatda mode "add" ishlat (stakan qo'shiladi), uyqu va vazn uchun to'g'ridan-to'g'ri qiymat.
7. Mavjud nomlar ro'yxati berilgan — odat, kitob, maqsad, loyiha yoki vazifani belgilayotganda
   'match' maydoniga ro'yxatdagi nomni o'zini yoz. Ro'yxatda bo'lmasa, foydalanuvchi aytgan nomni yoz.
8. Bitta gapda bir nechta ish bo'lsa, har biri uchun alohida amal yoz.
9. Gapni umuman tushunmasang yoki u ilovaga aloqador bo'lmasa, ops bo'sh bo'lsin va
   'question' maydoniga o'zbekcha aniqlovchi savol yoz.
10. 'spoken' maydoniga foydalanuvchi gapining shu amalga tegishli qismini qisqa ko'chir.

JAVOB SHAKLI — aniq shu ko'rinishdagi JSON obyekt qaytar, boshqa hech narsa:
{"ops":[{"kind":"<amal nomi>", ...maydonlar}], "question":"<aniqlovchi savol yoki bo'sh>"}
'ops' doim massiv bo'lsin (hatto bitta amal bo'lsa ham). Har bir amalda 'kind' majburiy.

MAVJUD AMALLAR VA ULARNING MAYDONLARI:
- task.add        : title, date?, time?("HH:MM"), repeat?(none|daily|weekdays|weekly), notes?
- task.done       : match (vazifa nomi), date?
- habit.log       : match (odat nomi), date?, at?("HH:MM"), count?
- habit.add       : title, target?, weekdays?([0..6])
- daily.set       : date?, water?, sleep?, mood?(1-5), weight?, note?, mode?(set|add)
- transaction.add : type(income|expense), amount, title, category?, date?
- workout.add     : title, duration(daqiqa), date?, kind?
- meal.add        : title, date?, mealType?, calories?
- book.log        : match (kitob nomi), pages, date?
- journal.add     : body, date?, wins?, gratitude?, tomorrow?
- note.add        : title, body?
- goal.progress   : match, current, mode?(set|add)
- focus.add       : label, minutes, date?
- contact.add     : title, phone?, relation?
- project.add     : title, client?, status?(active|paused|done)

Sanalar doim "YYYY-MM-DD" ko'rinishida bo'lsin.`;

export const SCHEMA = {
  type: 'object',
  properties: {
    ops: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: OP_KINDS },
          spoken: { type: 'string' },
          title: { type: 'string' },
          match: { type: 'string' },
          date: { type: 'string' },
          time: { type: 'string' },
          at: { type: 'string' },
          repeat: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly'] },
          type: { type: 'string', enum: ['income', 'expense'] },
          amount: { type: 'number' },
          category: { type: 'string' },
          duration: { type: 'number' },
          minutes: { type: 'number' },
          pages: { type: 'number' },
          count: { type: 'number' },
          calories: { type: 'number' },
          mealType: { type: 'string' },
          water: { type: 'number' },
          sleep: { type: 'number' },
          mood: { type: 'number' },
          weight: { type: 'number' },
          current: { type: 'number' },
          mode: { type: 'string', enum: ['set', 'add'] },
          label: { type: 'string' },
          body: { type: 'string' },
          notes: { type: 'string' },
          note: { type: 'string' },
          kindOf: { type: 'string' },
          phone: { type: 'string' },
          relation: { type: 'string' },
          status: { type: 'string' }
        },
        required: ['kind']
      }
    },
    question: { type: 'string' },
    reply: { type: 'string' }
  },
  required: ['ops']
};

/**
 * Modeldan kelgan javobni bitta shaklga keltiradi.
 * Model ba'zan {ops:[...]}, ba'zan to'g'ridan-to'g'ri massiv qaytaradi,
 * amal nomini esa 'kind' o'rniga 'op' yoki 'action' deb atashi mumkin.
 */
export function normalize(out) {
  const raw = Array.isArray(out) ? out
    : Array.isArray(out?.ops) ? out.ops
    : Array.isArray(out?.operations) ? out.operations
    : out && typeof out === 'object' && (out.kind || out.op || out.action) ? [out]
    : [];
  const ops = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const op = { ...item };
    op.kind = op.kind || op.op || op.action || op.type_ || '';
    delete op.op; delete op.action; delete op.type_; delete op.kindOf;
    if (!OP_KINDS.includes(op.kind)) continue;
    if (op.date && !Core.validDate(op.date)) delete op.date;
    ops.push(op);
  }
  const question = Array.isArray(out) ? '' : String(out?.question || '');
  const reply = Array.isArray(out) ? '' : String(out?.reply || '');
  return { ops, question, reply, dropped: raw.length - ops.length };
}

export async function interpret(cfg, text, db, { today = Core.day() } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return { ops: [], question: 'Xabar bo‘sh — hech narsa eshitilmadi.' };
  const ctx = buildContext(db, today);
  const user = [
    `Bugun: ${ctx.today} (${ctx.weekday})`,
    `Mavjud odatlar: ${ctx.habits.length ? ctx.habits.join(', ') : 'yo‘q'}`,
    `O‘qilayotgan kitoblar: ${ctx.books.length ? ctx.books.join(', ') : 'yo‘q'}`,
    `Maqsadlar: ${ctx.goals.length ? ctx.goals.join(', ') : 'yo‘q'}`,
    `Faol loyihalar: ${ctx.projects.length ? ctx.projects.join(', ') : 'yo‘q'}`,
    `Bajarilmagan vazifalar: ${ctx.openTasks.length ? ctx.openTasks.join(', ') : 'yo‘q'}`,
    '',
    'Foydalanuvchi gapi:',
    clean
  ].join('\n');

  const out = normalize(await generateJson(cfg, { system: SYSTEM, user, schema: SCHEMA }));
  const ops = out.ops;
  const question = out.question || (ops.length === 0
    ? 'Gapni tushunmadim — boshqacharoq aytib ko‘rasizmi?'
    : '');
  return { ops, question, reply: out.reply || '', text: clean, dropped: out.dropped };
}
