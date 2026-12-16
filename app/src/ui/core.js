(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Core=api})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const collections=['tasks','projects','goals','habits','workouts','meals','books','transactions','journal','notes','contacts','focusSessions','savings','debts','recurring'];
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function day(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function date(s){return new Date(s+'T12:00:00')}
function add(s,n){const d=date(s);d.setDate(d.getDate()+n);return day(d)}
function week(s){const d=date(s);return add(s,-((d.getDay()+6)%7))}
function days(s,n){return Array.from({length:n},(_,i)=>add(s,i))}
function blank(){return {schemaVersion:1,settings:{name:'Abdulloh',waterGoal:8,sleepGoal:8,focusMinutes:25,currency:'UZS',onboarded:false,budgets:{},monthlyBudget:0,calorieGoal:0,proteinGoal:0,carbsGoal:0,fatGoal:0,readingGoal:0,reminders:{enabled:true,morning:true,evening:true,habits:true,payments:true,meetings:true,report:true,blocks:false,morningTime:'08:00',eveningTime:'21:00'}},daily:{},focus:{running:false,remaining:1500,endAt:null,duration:25,label:''},...Object.fromEntries(collections.map(k=>[k,[]]))}}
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
{const rem=db.settings.reminders;if(rem!==undefined){if(typeof rem!=='object'||Array.isArray(rem))fail('Eslatma sozlamasi noto‘g‘ri.');const hmv=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);for(const b of ['enabled','morning','evening','habits','payments','meetings','report','blocks'])if(rem[b]!==undefined&&typeof rem[b]!=='boolean')fail('Eslatma sozlamasi noto‘g‘ri.');for(const tk of ['morningTime','eveningTime'])if(rem[tk]!==undefined&&!hmv(rem[tk]))fail('Eslatma vaqti noto‘g‘ri.');}}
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
  if(['workouts','meals','transactions','journal','focusSessions'].includes(k)&&!validDate(r.date))fail(k+': sana kerak.');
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
 today:['Kunni 3 ta eng muhim ishni belgilashdan boshlang — qolgani shulardan keyin.','Ertalab eng og‘ir vazifani birinchi qilib oling, keyin kun yengil o‘tadi.','Har soatda 1-2 daqiqa tanaffus qiling va bir stakan suv iching.','Kechqurun ertangi kunning 3 ta ishini yozib qo‘ying — miya tinch uxlaydi.'],
 tasks:['Katta vazifani 25 daqiqada bajarib bo‘ladigan kichik qadamlarga bo‘ling.','Nomi “…ni qil” shaklida — aniq harakat bo‘lsin, shunda boshlash oson.','2 daqiqalik ishni keyinga qoldirmang, darhol bajaring.','Bir kunga 3-5 tadan ortiq “muhim” qo‘ymang — ro‘yxat haqiqiy bo‘lsin.'],
 calendar:['Ishlarni taqvimga vaqt bilan joylang — “qachondir” o‘rniga “soat 10 da”.','O‘xshash ishlarni bitta blokka yig‘ing (masalan, barcha qo‘ng‘iroqlar).','Kuningizda 1-2 soat bo‘sh “zahira” qoldiring — kutilmagan ishlar uchun.'],
 projects:['Har loyihaga bitta aniq “keyingi qadam” yozib qo‘ying — to‘xtab qolmaysiz.','Katta loyihani bosqichlarga bo‘ling va har bosqichga muddat bering.','Haftada bir marta loyihalarni ko‘rib chiqing: nima bitdi, nima qoldi.'],
 goals:['Maqsadni o‘lchab bo‘ladigan qiling: “ko‘p o‘qish” emas, “oyiga 2 kitob”.','Har maqsad uchun kunlik yoki haftalik kichik odat belgilang.','Katta maqsadni bosqichlarga bo‘ling — har kichik g‘alaba ruhlantiradi.'],
 habits:['Yangi odatni mavjud odatga ulang: “qahvadan keyin 10 bet o‘qiyman”.','Boshida kichik qiling — kuniga 1 bet, 5 daqiqa. Izchillik miqdordan muhim.','Bir kun o‘tkazib yuborsangiz, keyingi kuni albatta davom eting — ikki kun ketma-ket tashlamang.'],
 workouts:['Zalga borish shart emas: uyda 10 daqiqa — 20 ta cho‘kish, 15 ta otjimaniya, 30 soniya planka.','Ertalab 5 daqiqa cho‘zilish (stretching) tanani uyg‘otadi va kuch beradi.','Kuniga 7-8 ming qadam yuring — lift o‘rniga zina, yaqin joyga piyoda.','Og‘ir mashq shart emas: har kuni 15 daqiqa harakat haftada 1 marta 2 soatdan foydali.'],
 meals:['Arzon va to‘yimli: tuxum, non, pishloq, kartoshka, loviya, mavsumiy sabzavot.','Haftaga bir marta bozor ro‘yxati tuzing — keraksiz xaridlar kamayadi.','Uyda pishirish do‘kon tayyor ovqatidan 2-3 barobar arzon va foydali.','Bir martada ko‘proq pishiring (masalan, sho‘rva) — bir necha kunga yetadi, vaqt va pul tejaydi.'],
 health:['Har kuni bir xil vaqtda uxlashga yoting — tana soati shundan sozlanadi.','Uxlashdan 1 soat oldin telefonni qo‘ying, xona qorong‘i va salqin bo‘lsin.','Kuniga 2 litr suv iching — charchoq ko‘pincha suvsizlikdan.','Kayfiyatingizni har kuni belgilab boring — nima ta’sir qilayotganini ko‘rasiz.'],
 books:['Kitobni bitta joyga, ko‘rinadigan yerga qo‘ying — ko‘z tushsa, qo‘lga olasiz.','Kuniga atigi 10 bet = yiliga 12-15 kitob. Oz, lekin izchil.','Har kuni bir xil vaqtda o‘qing (masalan, yotishdan oldin) — odatga aylanadi.','O‘qib bo‘lgach, 2-3 jumla xulosa yozib qo‘ying — esda yaxshi qoladi.'],
 transactions:['Har xarajatni darhol yozing — oy oxirida pul qayerga ketgani ayon bo‘ladi.','Daromadning kamida 10 foizini avval jamg‘arib qo‘ying, qolganiga yashang.','Oylik byudjet tuzing: majburiy to‘lovlar, oziq-ovqat, jamg‘arma, erkin xarajat.','Katta xariddan oldin 1 kun kuting — ko‘p narsa shunda keraksiz ekani bilinadi.'],
 journal:['Kuningizni 3 ta savol bilan yakunlang: nima yaxshi bo‘ldi, nimadan o‘rgandim, ertaga nima.','Mukammal yozishga urinmang — 2-3 jumla ham kifoya, muhimi izchillik.','Minnatdorlik uchun har kuni 1 ta kichik narsa yozing — kayfiyatni ko‘taradi.'],
 notes:['Fikr kelishi bilan darhol qayd qiling — keyin esga tushirishdan osonroq.','Qaydlarga teg (yorliq) qo‘ying — keyin topish oson bo‘ladi.','Haftada bir marta qaydlarni ko‘rib chiqing: keraklisini ishga, keraksizini o‘chiring.'],
 contacts:['Haftada kamida 1 yaqiningizga qo‘ng‘iroq qiling yoki xabar yozing.','Muhim sanalarni (tug‘ilgan kun) belgilab qo‘ying — unutmaysiz.','Aloqa — bu banka: avval o‘zingiz qo‘ng‘iroq qiling, kutib o‘tirmang.'],
 review:['Haftani 2 savol bilan yakunlang: nima ishladi, keyingi hafta nimani o‘zgartiraman.','Faqat kamchilikka emas, yutuqlarga ham e’tibor bering — bu kuch beradi.','Bitta kichik narsani yaxshilang — bir vaqtning o‘zida hammasini emas.'],
 focus:['Bitta ishga 25 daqiqa, keyin 5 daqiqa dam — bu Pomodoro usuli.','Boshlashdan oldin telefonni boshqa xonaga qo‘ying yoki “bezovta qilmang”ga oling.','Fokusdan oldin maqsadni bitta jumlada yozing: “Hozir faqat shuni qilaman”.']
};
return {collections,uid,day,date,add,week,days,blank,occurs,completed,toggleTask,scheduled,habitDone,streak,daily,dayStats,monthStats,monthAdd,monthList,catSpend,budgetStatus,savingsTotal,financeAlerts,daysBetween,validate,validDate,sectionTips};
});
