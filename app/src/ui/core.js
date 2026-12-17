(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Core=api})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const collections=['tasks','projects','goals','habits','workouts','meals','books','transactions','journal','notes','contacts','focusSessions','savings','debts','recurring','logs'];
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function day(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function date(s){return new Date(s+'T12:00:00')}
function add(s,n){const d=date(s);d.setDate(d.getDate()+n);return day(d)}
function week(s){const d=date(s);return add(s,-((d.getDay()+6)%7))}
function days(s,n){return Array.from({length:n},(_,i)=>add(s,i))}
function blank(){return {schemaVersion:1,settings:{name:'Abdulloh',waterGoal:8,sleepGoal:8,focusMinutes:25,currency:'UZS',onboarded:false,budgets:{},monthlyBudget:0,calorieGoal:0,proteinGoal:0,carbsGoal:0,fatGoal:0,readingGoal:0,reminders:{enabled:true,morning:true,evening:true,habits:true,payments:true,meetings:true,report:true,blocks:false,nudge:true,midday:true,nudgeHours:3,morningTime:'08:00',eveningTime:'21:00',middayTime:'14:00'}},daily:{},focus:{running:false,remaining:1500,endAt:null,duration:25,label:''},...Object.fromEntries(collections.map(k=>[k,[]]))}}
function occurs(t,d){if(!t.date)return !t.repeat||t.repeat==='none';if(!t.repeat||t.repeat==='none')return t.date===d;if(d<t.date||t.until&&d>t.until)return false;const w=date(d).getDay();if(t.repeat==='daily')return true;if(t.repeat==='weekdays')return w>0&&w<6;return t.repeat==='weekly'&&w===date(t.date).getDay()}
function completed(t,d){return t.repeat&&t.repeat!=='none'?(t.doneDates||[]).includes(d):!!t.done}
function toggleTask(t,d){if(t.repeat&&t.repeat!=='none'){t.doneDates=t.doneDates||[];t.doneDates=t.doneDates.includes(d)?t.doneDates.filter(x=>x!==d):[...t.doneDates,d]}else{t.done=!t.done;t.completedAt=t.done?d:null}return t}
function scheduled(h,d){return (!h.start||d>=h.start)&&(!h.weekdays?.length||h.weekdays.includes(date(d).getDay()))}
function habitDone(h,d){return (h.logs?.[d]||0)>=Math.max(1,+h.target||1)}
function streak(h,today){let d=today,n=0;if(scheduled(h,d)&&!habitDone(h,d))d=add(d,-1);for(let i=0;i<3660;i++,d=add(d,-1)){if(h.start&&d<h.start)break;if(!scheduled(h,d))continue;if(!habitDone(h,d))break;n++}return n}
function daily(db,d){return db.daily[d]||{water:0,sleep:0,mood:0,weight:0}}
function dayStats(db,d){const tasks=db.tasks.filter(t=>t.date&&occurs(t,d));const habits=db.habits.filter(h=>scheduled(h,d));return {tasks:tasks.length,done:tasks.filter(t=>completed(t,d)).length,habits:habits.length,habitsDone:habits.filter(h=>habitDone(h,d)).length,workouts:db.workouts.filter(w=>w.date===d&&w.done).reduce((s,w)=>s+(+w.duration||0),0),focus:db.focusSessions.filter(f=>f.date===d).reduce((s,f)=>s+(+f.minutes||0),0),pages:db.books.reduce((s,b)=>s+(b.logs||[]).filter(l=>l.date===d).reduce((a,l)=>a+(+l.pages||0),0),0)}}
function monthStats(db,m){const ts=db.transactions.filter(x=>x.date?.startsWith(m));return {income:ts.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0),expense:ts.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0)}}
function monthAdd(m,n){const[y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+n,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`}
function monthList(m,n){return Array.from({length:n},(_,i)=>monthAdd(m,i-(n-1)))}
function catSpend(db,m,type='expense'){return db.transactions.filter(t=>t.type===type&&t.date?.startsWith(m)).reduce((a,t)=>(a[t.category||'Boshqa']=(a[t.category||'Boshqa']||0)+t.amount,a),{})}
function budgetStatus(db,m){const s=db.settings||{};const budgets=s.budgets||{};const spentByCat=catSpend(db,m,'expense');const expense=Object.values(spentByCat).reduce((a,b)=>a+b,0);const byCat={};for(const cat of new Set([...Object.keys(budgets),...Object.keys(spentByCat)])){const b=+budgets[cat]||0;if(b<=0&&!spentByCat[cat])continue;byCat[cat]={budget:b,spent:spentByCat[cat]||0}}const monthlyBudget=+s.monthlyBudget||0;return {monthlyBudget,expense,remaining:monthlyBudget-expense,byCat}}
function savingsTotal(db){const g=db.savings||[];return {saved:g.reduce((s,x)=>s+(+x.current||0),0),target:g.reduce((s,x)=>s+(+x.target||0),0)}}
function daysBetween(a,b){return Math.round((date(b)-date(a))/86400000)}
function financeAlerts(db,m,today){
 m=m||day().slice(0,7);today=today||day();
 const A=[];const bud=budgetStatus(db,m);
 if(bud.monthlyBudget>0){const pct=bud.expense/bud.monthlyBudget,p=Math.round(pct*100);
  if(bud.expense>bud.monthlyBudget)A.push({level:'danger',kind:'budget',title:'Oylik byudjet oshdi',detail:`${p}% sarflandi — ${bud.expense-bud.monthlyBudget} oshib ketdi`,pct:p});
  else if(pct>=0.8)A.push({level:'warn',kind:'budget',title:'Oylik byudjet tugayapti',detail:`${p}% sarflandi — ${bud.remaining} qoldi`,pct:p});}
 for(const cat of Object.keys(bud.byCat)){const b=bud.byCat[cat];if(!(b.budget>0))continue;const pct=b.spent/b.budget,p=Math.round(pct*100);
  if(b.spent>b.budget)A.push({level:'danger',kind:'category',cat,title:`${cat}: byudjetdan oshdi`,detail:`${p}% — ${b.spent-b.budget} oshib ketdi`,pct:p});
  else if(pct>=0.8)A.push({level:'warn',kind:'category',cat,title:`${cat}: byudjet tugayapti`,detail:`${p}% — ${b.budget-b.spent} qoldi`,pct:p});}
 for(const g of (db.savings||[])){const target=+g.target||0,current=+g.current||0;if(target<=0||current>=target)continue;if(!validDate(g.date))continue;
  const savedFrac=current/target,savedPct=Math.round(savedFrac*100);
  if(today>=g.date){A.push({level:'danger',kind:'savings',id:g.id,title:`${g.title}: muddat o‘tdi`,detail:`${savedPct}% yig‘ilgan — ${target-current} yetishmadi`,pct:savedPct});continue;}
  const start=(typeof g.createdAt==='string'&&validDate(g.createdAt.slice(0,10)))?g.createdAt.slice(0,10):today;
  const total=daysBetween(start,g.date);if(total<=0)continue;const elapsed=Math.max(0,daysBetween(start,today)),timeFrac=Math.min(1,elapsed/total);
  if(timeFrac-savedFrac>=0.2){const left=daysBetween(today,g.date);A.push({level:'warn',kind:'savings',id:g.id,title:`${g.title}: rejadan orqada`,detail:`${savedPct}% yig‘ilgan, muddatning ${Math.round(timeFrac*100)}% o‘tdi — ${left} kun qoldi`,pct:savedPct});}}
 for(const r of (db.recurring||[])){const dom=+r.dayOfMonth;if(!(dom>=1))continue;if((db.transactions||[]).some(t=>t.recurringId===r.id&&String(t.date||'').startsWith(m)))continue;
  const[y,mo]=m.split('-').map(Number);const lastDay=new Date(y,mo,0).getDate();const dd=Math.min(dom,lastDay);const payDate=`${m}-${String(dd).padStart(2,'0')}`;
  if(payDate<today)continue;const left=daysBetween(today,payDate);if(left>5)continue;
  const inc=r.type==='income';A.push({level:inc?'info':'warn',kind:'recurring',id:r.id,title:`${inc?'Daromad':'To‘lov'}: ${r.title}`,detail:left===0?`bugun — ${r.amount}`:`${left} kundan so‘ng (${dd}-kun) — ${r.amount}`,amount:r.amount,days:left});}
 const order={danger:0,warn:1,info:2};return A.sort((a,b)=>order[a.level]-order[b.level]);}
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=date(s);return !isNaN(d)&&day(d)===s}
function validate(db){
const fail=m=>{throw Error(m)};
const num=(v,min=0,max=1e12)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const str=(v,max=50000)=>typeof v==='string'&&v.length<=max;
const safeId=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(v);
const scan=(obj,depth=0)=>{if(depth>20)fail('Fayl tuzilishi juda chuqur.');if(obj&&typeof obj==='object'){for(const k of Object.keys(obj)){if(['__proto__','constructor','prototype'].includes(k))fail('Noto‘g‘ri fayl kaliti.');scan(obj[k],depth+1)}}};
scan(db);
if(!db||typeof db!=='object'||db.schemaVersion!==1)fail('Life Planner 1-formatidagi zaxira faylini tanlang.');
for(const k of collections)if(db[k]===undefined)db[k]=[];
if(db.settings&&typeof db.settings==='object'){if(db.settings.budgets===undefined)db.settings.budgets={};if(db.settings.reminders===undefined)db.settings.reminders={enabled:true,morning:true,evening:true,habits:true,payments:true,meetings:true,report:true,blocks:false,morningTime:'08:00',eveningTime:'21:00'};}
if(!db.settings||!str(db.settings.name,100)||!db.daily||typeof db.daily!=='object'||Array.isArray(db.daily)||!db.focus)fail('Asosiy ma’lumotlar noto‘g‘ri.');
{const rem=db.settings.reminders;if(rem!==undefined){if(typeof rem!=='object'||Array.isArray(rem))fail('Eslatma sozlamasi noto‘g‘ri.');const hmv=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);for(const b of ['enabled','morning','evening','habits','payments','meetings','report','blocks','nudge','midday'])if(rem[b]!==undefined&&typeof rem[b]!=='boolean')fail('Eslatma sozlamasi noto‘g‘ri.');for(const tk of ['morningTime','eveningTime','middayTime'])if(rem[tk]!==undefined&&!hmv(rem[tk]))fail('Eslatma vaqti noto‘g‘ri.');if(rem.nudgeHours!==undefined&&!(Number.isInteger(rem.nudgeHours)&&rem.nudgeHours>=1&&rem.nudgeHours<=24))fail('Eslatma oralig‘i noto‘g‘ri.');}}
for(const k of collections){
 if(!Array.isArray(db[k])||db[k].length>100000)fail(k+': ro‘yxat noto‘g‘ri.');
 const ids=new Set();
 for(const r of db[k]){
  if(!r||typeof r!=='object'||!safeId(r.id)||ids.has(r.id))fail(k+': takror yoki noto‘g‘ri ID.');ids.add(r.id);
  if(!str(r.title,500))fail(k+': nomi topilmadi.');
  for(const n of ['notes','body','wins','gratitude','tomorrow','author','client','category','unit','relation','phone','exercises','kind','mealType','portion','next','color','direction','frequency'])if(r[n]!==undefined&&!str(r[n]))fail(k+': matn noto‘g‘ri.');
  for(const n of ['date','start','until','birthday','lastContact','finishedAt'])if(r[n]&&!validDate(r[n]))fail(k+': sana noto‘g‘ri.');
  if(r.time&&(!str(r.time)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)))fail('Vaqt noto‘g‘ri.');
  for(const n of ['amount','duration','target','current','total','calories','protein','carbs','fat','budget','spent','rating','cadence','dayOfMonth'])if(r[n]!==undefined&&!num(r[n]))fail(k+': raqam noto‘g‘ri.');
  for(const n of ['done','eaten','pinned','settled','active'])if(r[n]!==undefined&&typeof r[n]!=='boolean')fail(k+': holat noto‘g‘ri.');
  if(r.projectId&&!safeId(r.projectId))fail('Loyiha ID noto‘g‘ri.');
  if(r.goalId&&!safeId(r.goalId))fail('Maqsad ID noto‘g‘ri.');
  if(r.bookId&&!safeId(r.bookId))fail('Kitob ID noto‘g‘ri.');
  if(r.recurringId&&!safeId(r.recurringId))fail('Takroriy to‘lov ID noto‘g‘ri.');
  if(r.perDay!==undefined&&(typeof r.perDay!=='number'||!(r.perDay>=0)||r.perDay>100000))fail('Kunlik bet noto‘g‘ri.');
  if(['workouts','meals','transactions','journal','focusSessions','logs'].includes(k)&&!validDate(r.date))fail(k+': sana kerak.');
  if(k==='tasks'){
   if(r.repeat&&!['none','daily','weekdays','weekly'].includes(r.repeat))fail('Takrorlash noto‘g‘ri.');
   if(r.repeat&&r.repeat!=='none'&&!validDate(r.date))fail('Takrorlash uchun sana kerak.');
   if(r.doneDates&&(!Array.isArray(r.doneDates)||!r.doneDates.every(validDate)))fail('Vazifa tarixi noto‘g‘ri.');
  }
  if(k==='habits'){
   if(!num(r.target,1,100)||!Number.isInteger(r.target)||!validDate(r.start)||!Array.isArray(r.weekdays)||!r.weekdays.length||!r.weekdays.every(x=>Number.isInteger(x)&&x>=0&&x<=6))fail('Odat sozlamasi noto‘g‘ri.');
   if(!r.logs||typeof r.logs!=='object'||Array.isArray(r.logs)||!Object.entries(r.logs).every(([d,v])=>validDate(d)&&Number.isInteger(v)&&num(v,0,100)))fail('Odat tarixi noto‘g‘ri.');
  }
  if(k==='books'){
   if(!num(r.total,1)||!num(r.current,0,r.total)||!Array.isArray(r.logs)||!r.logs.every(l=>l&&validDate(l.date)&&num(l.pages,0)&&Number.isInteger(l.pages)))fail('Kitob tarixi noto‘g‘ri.');
   if(!['reading','planned','done'].includes(r.status))fail('Kitob holati noto‘g‘ri.');
  }
  if(k==='goals'&&(!num(r.target,1)||!num(r.current)||!Array.isArray(r.milestones)||!r.milestones.every(m=>m&&str(m.title,500)&&typeof m.done==='boolean')))fail('Maqsad qadamlari noto‘g‘ri.');
  if(k==='projects'&&!['active','paused','done'].includes(r.status))fail('Loyiha holati noto‘g‘ri.');
  if(k==='transactions'&&(!['income','expense'].includes(r.type)||!num(r.amount,1)))fail('Moliya yozuvi noto‘g‘ri.');
  if(k==='workouts'&&!num(r.duration,1,1440))fail('Mashg‘ulot davomiyligi noto‘g‘ri.');
  if(k==='focusSessions'&&!num(r.minutes,1,180))fail('Fokus qaydi noto‘g‘ri.');
  if(k==='savings'&&!num(r.target,1))fail('Jamg‘arma maqsadi noto‘g‘ri.');
  if(k==='debts'&&(!['owe','owed'].includes(r.direction)||!num(r.amount,1)))fail('Qarz yozuvi noto‘g‘ri.');
  if(k==='recurring'&&(!['income','expense'].includes(r.type)||!num(r.amount,1)||!Number.isInteger(r.dayOfMonth)||!num(r.dayOfMonth,1,31)))fail('Takroriy to‘lov noto‘g‘ri.');
 }
}
for(const [d,v]of Object.entries(db.daily)){
 if(!validDate(d)||!v||typeof v!=='object'||Array.isArray(v))fail('Kunlik yozuv noto‘g‘ri.');
 for(const [n,max]of [['water',100],['sleep',24],['weight',500],['mood',5]])if(v[n]!==undefined&&!num(v[n],0,max))fail('Kunlik raqam noto‘g‘ri.');
 if(v.note!==undefined&&!str(v.note))fail('Kunlik izoh noto‘g‘ri.');
 if(v.wake!==undefined&&v.wake!==''&&!(typeof v.wake==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.wake)))fail('Uyg‘onish vaqti noto‘g‘ri.');
 if(v.report!==undefined&&!str(v.report))fail('Kun hisoboti noto‘g‘ri.');
 if(v.weekReview!==undefined&&!str(v.weekReview))fail('Haftalik tahlil noto‘g‘ri.');
 if(v.weekReviewAt!==undefined&&!str(v.weekReviewAt,40))fail('Tahlil vaqti noto‘g‘ri.');
 if(v.planAt!==undefined&&!str(v.planAt,40))fail('Reja vaqti noto‘g‘ri.');
 if(v.plan!==undefined){
  if(!Array.isArray(v.plan)||v.plan.length>100)fail('Kun rejasi noto‘g‘ri.');
  const hm=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
  for(const b of v.plan){
   if(!b||typeof b!=='object'||!safeId(b.id)||!hm(b.start)||!str(b.title,500)||typeof b.done!=='boolean')fail('Reja bloki noto‘g‘ri.');
   if(b.end!==undefined&&b.end!==''&&!hm(b.end))fail('Reja bloki noto‘g‘ri.');
   if(b.kind!==undefined&&!['task','habit','focus','meeting','break','meal','routine'].includes(b.kind))fail('Reja bloki noto‘g‘ri.');
   if(b.refType!==undefined&&!['task','habit'].includes(b.refType))fail('Reja bloki noto‘g‘ri.');
   if(b.refId!==undefined&&!safeId(b.refId))fail('Reja bloki noto‘g‘ri.');
  }
 }
}
if(!Number.isInteger(db.settings.waterGoal)||!num(db.settings.waterGoal,1,40)||!num(db.settings.sleepGoal,1,24)||!Number.isInteger(db.settings.focusMinutes)||!num(db.settings.focusMinutes,1,180))fail('Sozlama qiymati noto‘g‘ri.');
if(db.settings.currency!=='UZS')fail('Bu versiyada so‘m ishlatiladi.');
if(typeof db.focus.running!=='boolean'||!num(db.focus.remaining,0,10800)||!num(db.focus.duration,1,180)||(db.focus.running&&!num(db.focus.endAt,1,1e15))||!str(db.focus.label,500))fail('Taymer noto‘g‘ri.');
return db;
}
// Har bo'lim uchun oldindan tayyor, amaliy maslahatlar (AI'siz ham ishlaydi).
const sectionTips={
 today:["Kunni 3 ta eng muhim ishni (MIT) tanlashdan boshlang — qolgani shulardan keyin. Ro'yxat emas, ustuvorlik muhim.","Eng og'ir vazifani ertalab, miya tetik paytida bajaring («qurbaqani yut») — keyin kun ruhiy yengil o'tadi.","Ishlarni 90 daqiqalik bloklarga bo'ling, orasida 10-15 daqiqa tanaffus — diqqat shu ritmda eng barqaror.","Har 50-60 daqiqada o'rningizdan turing, ko'zni uzoqqa qarating va bir stakan suv iching — charchoqning oldi olinadi.","Kechqurun 5 daqiqa ertangi 3 ta ishni yozib qo'ying — ongingiz «tugallanmagan ishlar» yukidan xalos bo'lib, uyqu sifatli bo'ladi.","«Bugun nima bo'lsa yetarli?» deb bitta minimal natijani belgilang — mukammallik emas, bajarilish muhim."],
 tasks:["Har vazifa nomini aniq harakat fe'li bilan boshlang: «hisobotni yoz», «Aliga qo'ng'iroq qil» — mavhum «hisobot» emas.","25 daqiqadan oshadigan ishni kichik qadamlarga bo'ling; har qadam bir o'tirishda tugasin.","2 daqiqadan kam ishni keyinga qoldirmang — darhol bajaring, ro'yxatni tozalaydi.","Har kunga 3-5 tadan ortiq «muhim» qo'ymang — ro'yxat haqiqiy bo'lsa, bajarilish oshadi.","Sanasiz g'oyalarni «Inbox»ga tashlang, kuniga bir marta ularni aniq keyingi qadamga aylantiring.","Katta vazifaga «keyingi aniq qadam» yozib qo'ying — ish shu bilan harakatga tushadi, kechikmaydi."],
 calendar:["Ishni «qachondir» emas, taqvimga aniq vaqt bilan joylang — vaqt ajratilgan ish bajariladi.","O'xshash ishlarni bitta blokka yig'ing (barcha qo'ng'iroqlar, barcha xaridlar) — kontekst almashish vaqtini tejaydi.","Kuningizda 1-2 soat bo'sh «zahira» qoldiring — kutilmagan ishlar rejani buzmaydi.","Har blokdan oldin 10 daqiqa, keyin 10 daqiqa bo'shliq qo'ying — ketma-ket uchrashuvlar charchatadi.","Haftani yakshanba kuni 15 daqiqa oldindan ko'rib chiqing — hafta shunda nazoratda bo'ladi.","Shaxsiy vaqtni ham (sport, dam, oila) taqvimga yozing — yozilmagan narsa birinchi bo'lib yo'qoladi."],
 projects:["Har loyihaga bitta aniq «keyingi qadam» yozib qo'ying — loyiha shu bilan to'xtab qolmaydi.","Katta loyihani bosqich (milestone)larga bo'ling, har bosqichga muddat bering — jarayon ko'rinadi.","Haftada bir marta har loyihani ko'rib chiqing: nima bitdi, nima bloklangan, keyingi qadam nima.","Bir vaqtda 2-3 ta faol loyihadan ortig'ini olmang — qolganini «kutish» holatiga qo'ying.","Loyihaning «tayyor» ta'rifini oldindan yozing — qachon tugaganini aniq bilasiz.","Boshqaga bog'liq qadamlarni alohida belgilang va kutayotganingizni eslatib turing — loyiha shu yerda ko'p qotadi."],
 goals:["Maqsadni o'lchovli qiling: «ko'p o'qish» emas, «oyiga 2 kitob». O'lchovsiz maqsad bajarilmaydi.","Har maqsadni kunlik yoki haftalik kichik odatga bog'lang — maqsadga odat yetkazadi, xohish emas.","Katta maqsadni 3 oylik aniq bosqichlarga bo'ling — uzoq maqsad shunda real ko'rinadi.","Har maqsad uchun «nega?» ni bir jumlada yozing — sabab kuchli bo'lsa, qiyin kunlarda ushlab turadi.","Bir vaqtda 1-3 ta asosiy maqsadga e'tibor bering — ko'p maqsad diqqatni tarqatadi.","Har kichik g'alabani belgilab boring — oldinga siljish ko'rinishi eng kuchli motivatsiya."],
 habits:["Yangi odatni mavjud odatga ulang: «qahvadan keyin 10 bet o'qiyman» — eski odat tetik vazifasini bajaradi.","Boshida juda kichik qiling: 1 bet, 1 ta cho'kish, 2 daqiqa. Izchillik miqdordan ko'ra muhim.","Odatni ko'rinadigan va oson qiling: kitob stolda, sport kiyimi tayyor — ishqalanishni kamaytiring.","Bir kun o'tkazib yuborsangiz mayli, lekin ikki kun ketma-ket tashlamang — uzilish shundan boshlanadi.","Davomiylik (streak)ni kuzating — zanjirni uzmaslik istagi o'zi motivatsiya beradi.","Har bajarilishdan keyin kichik mukofot (belgilash, chuqur nafas, «zo'r») — miya odatni shunda mustahkamlaydi."],
 workouts:["Zalga borish shart emas: uyda 15 daqiqa — 3x10 cho'kish, 3x8 otjimaniya, 3x30 soniya planka yetarli boshlanish.","Haftada kamida 2 marta kuch mashqi qiling (cho'kish, tortishish, planka) — mushak kundalik energiyani oshiradi.","Har kuni 7-8 ming qadam yuring: lift o'rniga zina, yaqin joyga piyoda — eng oson va bepul «dori».","Ketma-ketlik muhim: har kuni 15 daqiqa, haftada 1 marta 2 soatdan samaraliroq va xavfsizroq.","Mashqdan oldin 5 daqiqa isining, keyin cho'zilish qiling — shikastlanish ehtimoli shunda keskin kamayadi.","Og'riq (charchoq emas, o'tkir og'riq) bo'lsa to'xtang va dam oling — bu tibbiy maslahat emas, zarur bo'lsa shifokorga uchrang."],
 meals:["Arzon va to'yimli asos: tuxum, non, pishloq, kartoshka, loviya-no'xat, mavsumiy sabzavot, suli.","Har ovqatga oqsil qo'shing (tuxum, go'sht, loviya, sut) — to'yimlilik uzoqroq saqlanadi, ortiqcha tamaddi kamayadi.","Haftaga bir marta menyu va bozor ro'yxati tuzing — keraksiz xarid va isrof keskin kamayadi.","Bir martada ko'proq pishiring (sho'rva, guruch) — bir necha kunga yetadi, vaqt va pulni tejaydi.","Shirin gazli ichimlik o'rniga suv yoki ko'k choy — oson, arzon va foydali almashtirish.","Ovqatni shoshmay, ekransiz yeng — tez to'yasiz; bu umumiy tavsiya, parhez kerak bo'lsa mutaxassisga murojaat qiling."],
 health:["Har kuni bir xil vaqtda yoting va turing — tana soati shundan sozlanadi, uyqu sifati oshadi.","Uxlashdan 1 soat oldin ekranni qo'ying; xona qorong'i, salqin va jim bo'lsin.","Kuniga ~2 litr suv iching — charchoq va bosh og'rig'i ko'pincha oddiy suvsizlikdan.","Kuniga 10 daqiqa toza havoda yuring yoki quyoshda turing — kayfiyat va uyquga foydasi katta.","Kayfiyat va energiyangizni har kuni belgilab boring — nima ta'sir qilayotgani bir haftada ko'rinadi.","Bu bo'lim shifokor o'rnini bosmaydi: doimiy og'riq, uyqusizlik yoki tashvish bo'lsa, mutaxassisga murojaat qiling."],
 books:["Kitobni ko'rinadigan joyga qo'ying — ko'z tushsa, qo'lga olish osonlashadi.","Kuniga atigi 10 bet = yiliga 12-15 kitob. Oz, ammo izchil o'qish katta farq qiladi.","Har kuni bir xil vaqtda o'qing (masalan, yotishdan oldin) — o'qish shunda odatga aylanadi.","O'qib bo'lgach, 2-3 jumla xulosa yoki bitta amaliy g'oyani yozib qo'ying — bilim shunda esda qoladi.","Zeriktirgan kitobni tashlashdan qo'rqmang — vaqt yaxshi kitobga qimmatroq.","O'zingizga savol bering: «Bu kitobdan bitta nimani hayotimga qo'llayman?» — o'qish shunda foydaga aylanadi."],
 transactions:["Har xarajatni o'sha zahoti yozing — oy oxirida pul qayerga ketgani aniq ko'rinadi.","«Avval o'zingga to'la»: daromad kelishi bilan kamida 10 foizini jamg'armaga ajrating, qolganiga yashang.","50/30/20 qoidasini sinab ko'ring: 50% zarur, 30% xohish, 20% jamg'arma/qarz — soddalashtirilgan boshlang'ich.","3-6 oylik xarajatga teng «zaxira jamg'arma» yig'ing — kutilmagan holatda qarzga tushmaysiz.","Katta xariddan oldin 24 soat kuting — ko'p narsa keraksiz ekani shunda bilinadi.","Obunalar va takroriy to'lovlarni oyda bir marta ko'rib chiqing — ishlatilmayotganini bekor qiling. Bu umumiy maslahat, investitsiya qarorini o'zingiz baholang."],
 journal:["Kunni 3 ta savol bilan yakunlang: nima yaxshi bo'ldi, nimadan o'rgandim, ertaga nimani o'zgartiraman.","Mukammal yozishga urinmang — 2-3 jumla ham kifoya, muhimi izchillik.","Har kuni 1 ta minnatdorlik yozing — bu kayfiyat va qanoatni sezilarli oshiradi.","Tashvish bo'lsa, uni qog'ozga to'kib bering — yozilgan tashvish kichrayadi, aniqroq ko'rinadi.","Haftada bir marta eski yozuvlarni o'qing — o'sishingiz va takrorlanayotgan naqshlar ko'rinadi.","Bir xil vaqt tanlang (ertalab yoki yotishdan oldin) — kundalik shunda odatga aylanadi."],
 notes:["Fikr kelishi bilanoq darhol qayd eting — keyin eslashdan ko'ra yozib qo'yish osonroq.","Qaydlarga teg (yorliq) qo'ying — keyin topish bir necha soniyada bo'ladi.","Bitta qaydda bitta fikr — aralash qaydlarni keyin ishlatish qiyin.","Haftada bir marta qaydlarni ko'rib chiqing: keraklisini vazifaga aylantiring, keraksizini o'chiring.","Uzun matnni o'z so'zingiz bilan qisqartirib yozing — tushunish va eslab qolish shunda kuchayadi."],
 contacts:["Haftada kamida bir yaqiningizga o'zingiz qo'ng'iroq qiling yoki xabar yozing — aloqa shunday saqlanadi.","Muhim sanalarni (tug'ilgan kun, yubiley) belgilab qo'ying — e'tibor munosabatni mustahkamlaydi.","Uchrashuvdan keyin qisqa eslatma yozing (nima gaplashdik, keyingi qadam) — keyingi suhbat issiqroq bo'ladi.","Aloqa — banka kabi: avval o'zingiz bering, kutib o'tirmang.","Yiliga bir-ikki marta aloqalar ro'yxatini ko'rib chiqing: kim bilan bog'lanish kerak, deb o'ylab ko'ring."],
 review:["Haftani 2 savol bilan yakunlang: nima ishladi, keyingi hafta bitta nimani o'zgartiraman.","Faqat kamchilikka emas, yutuqlarga ham e'tibor bering — bu keyingi haftaga kuch beradi.","Bir vaqtda bitta kichik narsani yaxshilang — hammasini birdan emas; kichik o'zgarish ushlab turadi.","Raqamlarga qarang (bajarilgan vazifa, odat, fokus) — his-tuyg'u emas, ma'lumot haqiqatni ko'rsatadi.","Har oy oxirida oyni umumlashtiring: 3 ta g'alaba, 1 ta saboq, keyingi oyga 1 ta fokus.","«Nimani to'xtatsam bo'ladi?» deb so'rang — ortiqcha ishni tashlash yangi ish qo'shishdan foydaliroq."],
 focus:["Pomodoro: 25 daqiqa bitta ishga, keyin 5 daqiqa dam. 4 tadan keyin 15-20 daqiqa uzoq tanaffus.","Boshlashdan oldin telefonni boshqa xonaga qo'ying yoki «bezovta qilmang» rejimiga oling — chalg'ish manbasini yo'qoting.","Fokusdan oldin maqsadni bitta jumlada yozing: «Hozir faqat shuni qilaman» — ong shunda bitta ishga qaratiladi.","Diqqatni yig'ish qiyin bo'lsa, atigi 5 daqiqa ishlashga kelishib oling — boshlanish ko'pincha eng og'ir qism.","Chalg'ituvchi fikr kelsa, qog'ozga yozib qo'ying-da, ishga qayting — keyin ko'rasiz.","Bir paytda bitta ish: ko'p ishni parallel qilish sekinlashtiradi va xato ko'paytiradi."]
};
return {collections,uid,day,date,add,week,days,blank,occurs,completed,toggleTask,scheduled,habitDone,streak,daily,dayStats,monthStats,monthAdd,monthList,catSpend,budgetStatus,savingsTotal,financeAlerts,daysBetween,validate,validDate,sectionTips};
});
