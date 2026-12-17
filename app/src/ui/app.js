'use strict';
const APP_VER='1.0.41';
const TG_AI_DEFAULTS={claude:'claude-haiku-5-5',openai:'gpt-4o-mini',gemini:'gemini-2.5-flash'};
const TG_AI_LABELS={claude:'Claude (Anthropic)',openai:'OpenAI (ChatGPT)',gemini:'Gemini (Google)'};
const TG_AI_KEYHINT={claude:'sk-ant-… · console.anthropic.com',openai:'sk-… · platform.openai.com',gemini:'AIza… · aistudio.google.com'};
const C=Core,$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I={sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',calendar:'<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',check:'<path d="M20 6 9 17l-5-5"/>',tasks:'<path d="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8"/>',folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',habit:'<path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>',sport:'<path d="M14.4 14.4 9.6 9.6M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829zM21.5 21.5l-1.4-1.4M3.9 3.9 2.5 2.5M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z"/>',meal:'<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',book:'<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',wallet:'<path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4h-4z"/>',pen:'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.986L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',note:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',chart:'<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',settings:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',plus:'<path d="M5 12h14M12 5v14"/>',search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',down:'<path d="m6 9 6 6 6-6"/>',up:'<path d="m18 15-6-6-6 6"/>',close:'<path d="M18 6 6 18M6 6l12 12"/>',trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',play:'<path d="M6 3v18l15-9Z"/>',pause:'<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',reset:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',water:'<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',leaf:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',grid:'<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',star:'<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01Z"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',send:'<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',user:'<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',copy:'<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'};
const icon=(n)=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${I[n]||I.grid}</svg>`,brandMark=()=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="5" width="17.6" height="16" rx="3.4"/><path d="M3.2 10h17.6M8 3.2v3.6M16 3.2v3.6"/><path d="m8.4 15.2 2.6 2.6 4.6-5"/></svg>`;
const btn=(label,action,ico='',cls='',attrs='')=>`<button class="btn ${cls}" data-action="${action}" ${attrs.includes('type=')?'':'type="button"'} ${attrs}>${ico?icon(ico):''}${label}</button>`;
const ib=(ico,action,title,attrs='')=>`<button class="icon-btn" data-action="${action}" aria-label="${esc(title)}" title="${esc(title)}" ${attrs}>${icon(ico)}</button>`;
const nav=[['Bugun',[['today','Bugun','sun'],['calendar','Taqvim','calendar'],['tasks','Vazifalar','tasks'],['logs','Kunlik yozuv','list'],['focus','Fokus','clock']]],['Hayot yo‘nalishlari',[['projects','Ish va loyihalar','folder'],['goals','Maqsadlar','target'],['habits','Odatlar','habit'],['workouts','Sport','sport'],['meals','Ovqatlanish','meal'],['health','Uyqu va holat','moon'],['books','Kitoblar','book'],['transactions','Moliya','wallet']]],['Shaxsiy makon',[['journal','Kundalik','pen'],['notes','Qaydlar','note'],['contacts','Yaqinlar','users'],['review','Haftalik tahlil','chart']]]];
const pageInfo=Object.fromEntries(nav.flatMap(g=>g[1].map(([id,title,ico])=>[id,{title,ico}])));pageInfo.settings={title:'Sozlamalar',ico:'settings'};
const cats={work:'Ish',personal:'Shaxsiy',health:'Salomatlik',learning:'O‘rganish',family:'Oila'};
const dow=['Yak','Du','Se','Chor','Pay','Ju','Sha'],monthNames=['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'];
let reloadPending=false;
let shownPage=null;
let popId=null;
let accountUser=null;
let syncInfo=null;
function syncText(){
 if(!window.desktop||!window.desktop.syncStatus)return 'Ma’lumotlaringiz shu hisob ostida serverda saqlanadi.';
 const s=syncInfo;
 if(!s||s.state==='idle')return 'Serverga ulangan · sinxronlashga tayyor.';
 if(s.state==='syncing')return 'Sinxronlanmoqda…';
 if(s.state==='error')return 'Sinxron xatosi: '+(s.error||'noma’lum');
 if(s.state==='ok'){const t=s.lastSyncAt?new Date(s.lastSyncAt):null;return 'Sinxronlandi'+(t?' · '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0'):'');}
 return 'Serverga ulangan.';
}
function updateSyncLine(){const el=$('#sync-line');if(el)el.textContent=syncText();}
let db=C.blank(),page='today',selected=C.day(),calendarMonth=selected.slice(0,7),calView='month',taskFilter='all',bookFilter='all',projectFilter='all',financeMonth=selected.slice(0,7),financeCat='all',goalFilter='all',noteTag='all',calFilter='all',query='',errorMessage='',undoAction=null,modalCleanup=null,lastFocus=null,saving=Promise.resolve(),saveFailed=false;
const fmtDate=(d,full=false)=>{const x=C.date(d);return `${x.getDate()} ${monthNames[x.getMonth()].toLowerCase()}${full?' '+x.getFullYear():''}`};
const fmtMoney=n=>new Intl.NumberFormat('uz-UZ',{maximumFractionDigits:0}).format(n)+' '+(db.settings.currency==='USD'?'USD':'so‘m');const fmtThousands=v=>{const s=String(v??'').replace(/[^\d]/g,'');return s?s.replace(/\B(?=(\d{3})+(?!\d))/g,' '):''};
const percent=(v,t)=>Math.max(0,Math.min(100,t?Math.round(v/t*100):0));
const category=t=>`<span class="tag ${t==='health'?'olive-tag':t==='personal'?'rose-tag':''}">${esc(cats[t]||t||'Shaxsiy')}</span>`;
function toast(msg,undo=false,err=false){const el=document.createElement('div');el.className='toast'+(err?' error':'');el.innerHTML=`<span>${esc(msg)}</span>${undo?'<button data-action="undo">Qaytarish</button>':''}`;$('#toasts').append(el);const life=undo?11000:5000;setTimeout(()=>{if(!el.isConnected)return;el.classList.add('leaving');setTimeout(()=>el.remove(),240)},life)}
function persist(){if(readOnly){toast('Ma’lumotlar himoyalangan. Avval zaxiradan tiklang.',false,true);return Promise.resolve()}const snapshot=JSON.parse(JSON.stringify(db));saveFailed=false;const mark=$('#save-status');if(mark)mark.textContent='Saqlanmoqda…';saving=saving.then(async()=>{C.validate(snapshot);if(window.desktop)await window.desktop.save(snapshot);else localStorage.setItem('life-planner-v1',JSON.stringify(snapshot));if(!saveFailed){if(!readOnly)errorMessage='';const el=$('#save-status');if(el){el.textContent='Shu qurilmada saqlandi';el.classList.remove('error')}}}).catch(e=>{saveFailed=true;errorMessage='Saqlash amalga oshmadi. Zaxira nusxasini eksport qiling. '+e.message;toast(errorMessage,false,true);const el=$('#save-status');if(el){el.textContent='Saqlashda xato';el.classList.add('error')}});return saving}
function commit(msg){persist();render();if(msg)toast(msg)}
function nudgeEnabled(){const r=db.settings&&db.settings.reminders;return !readOnly&&!!r&&r.enabled!==false&&r.nudge!==false}
function maybeNudge(){try{if(!nudgeEnabled())return;if(document.getElementById('nudge-card'))return;if(document.querySelector('.modal,.settings-modal'))return;const h=new Date().getHours();if(h<9||h>=22)return;const now=Date.now(),hrs=Math.max(1,Math.min(24,(db.settings.reminders.nudgeHours)||3)),last=Number(localStorage.getItem('lp-nudge-ts')||0);if(!last){localStorage.setItem('lp-nudge-ts',String(now));return}if(now-last<hrs*3600*1000)return;showNudge();}catch{}}
function showNudge(){if(document.getElementById('nudge-card'))return;const el=document.createElement('div');el.id='nudge-card';el.className='nudge-card';el.innerHTML=`<button class="nudge-x" data-action="nudge-later" aria-label="Yopish">${icon('close')}</button><div class="nudge-title">Shu vaqtgacha nima ulgurdingiz?</div><p class="muted small">Qilgan ishingizni yozing — Kunlik yozuvga tushadi.</p><form id="nudge-form" class="log-add"><input name="title" placeholder="Masalan: hisobotni yozdim" maxlength="500" autocomplete="off" required><button class="btn primary" type="submit" aria-label="Qo‘shish">${icon('arrow')}</button></form><button class="section-link nudge-later" data-action="nudge-later">Keyinroq eslatasiz</button>`;document.body.appendChild(el);setTimeout(()=>{el.querySelector('input')?.focus()},60)}
function dismissNudge(){const el=document.getElementById('nudge-card');if(el)el.remove();try{localStorage.setItem('lp-nudge-ts',String(Date.now()))}catch{}}
function setPage(p){if(!pageInfo[p])return;closeProfileMenu();if(p==='settings'){openSettingsModal();return}page=p;query='';render();window.scrollTo({top:0,behavior:'instant'});if(typeof asstSync==='function')asstSync()}
function stat(label,value,foot,ico,pct=null,cls='',nav=''){return `<div class="panel stat${nav?' stat-link':''}"${nav?` data-action="nav:${nav}" role="button" tabindex="0" aria-label="${esc(label)} — bo‘limni ochish"`:''}><div class="stat-top">${label}${icon(ico)}</div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div>${pct!==null?`<div class="stat-bar ${cls}"><span style="width:${pct}%"></span></div>`:''}</div>`}
function empty(title,desc,ico='grid',action='',label='Qo‘shish'){return `<div class="empty"><div class="empty-icon">${icon(ico)}</div><h3>${title}</h3><p>${desc}</p>${action?btn(label,action,'plus','small'):''}</div>`}
function panelHead(title,action='',label='Barchasi',ico='arrow'){return `<div class="panel-head"><h2>${title}</h2>${action?`<button class="section-link" data-action="${action}">${label}${icon(ico)}</button>`:''}</div>`}
function head(title,sub,actions='',label='LIFE PLANNER'){return `<div class="page-head"><div><div class="label">${label}</div><h1>${title}</h1><p>${sub}</p></div><div class="head-actions">${actions}</div></div>`}
/* ===== Har bo'limga AI maslahat paneli ===== */
let adviceIdx={},adviceAi={},adviceBusy='';
function advicePanel(section){
 const tips=(C.sectionTips&&C.sectionTips[section])||[];
 if(!tips.length)return '';
 const title=pageInfo[section]?.title||'';
 const idx=((adviceIdx[section]||0)%tips.length+tips.length)%tips.length;
 const ai=adviceAi[section],busy=adviceBusy===section;
 const asstReady=!!(window.desktop&&window.desktop.assistant);
 const dis=busy?' disabled':'';
 return `<div class="asst-advice-head">${icon('star')}<div class="grow"><strong>${esc(title)} maslahati</strong><small class="muted">${busy?'Tayyorlanmoqda…':asstReady?'Shu bo‘limga professional tavsiya':'Shu bo‘lim uchun foydali tavsiya'}</small></div></div><div class="asst-advice-body">${ai?`<div class="advice-ai">${esc(ai).replace(/\n/g,'<br>')}</div>`:`<p class="advice-tip">${esc(tips[idx])}</p>`}</div><div class="asst-advice-actions">${btn('Boshqa','advice-next','refresh','small',`data-sec="${section}"${dis}`)}${btn(ai?'Yangilash':'AI dan so‘rash','advice-ai','star','small primary',`data-sec="${section}"${dis}`)}</div>${!asstReady&&!ai?'<p class="muted small asst-advice-hint">Cheksiz, shaxsiy maslahat uchun AI kalitini ulang (Profil → Telegram bot).</p>':''}`;
}
function paintAsstAdvice(){const el=document.getElementById('asst-advice');if(!el)return;el.innerHTML=advicePanel(page);}
async function sectionAdvice(section){
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 if(adviceBusy)return;
 const title=pageInfo[section]?.title||section;
 const ctx=buildAssistantContext(section);
 adviceBusy=section;render();
 let r;try{r=await asst({mode:'advice',message:'Shu bo‘lim uchun amaliy, qisqa maslahat ber.',section,sectionTitle:title,context:ctx,history:[]});}catch(e){r={ok:false,reply:e.message};}
 adviceBusy='';
 if(!r||!r.ok){toast((r&&r.reply)||'Maslahat olinmadi. AI kalitini tekshiring.',false,true);render();return}
 adviceAi[section]=String(r.advice||r.reply||'').trim()||'Hozircha maslahat yo‘q.';
 render();
}
const ALERT_ICO={budget:'wallet',category:'chart',savings:'target',recurring:'calendar'};
function financeAlertsList(){return C.financeAlerts(db,financeMonth,C.day())}
function financeAlertRow(a){return `<div class="alert-row ${a.level}">${icon(ALERT_ICO[a.kind]||'wallet')}<div class="grow"><strong>${esc(a.title)}</strong><p class="muted small">${esc(a.detail)}</p></div>${a.pct!=null?`<span class="alert-pct">${a.pct}%</span>`:''}</div>`}
function financeAlertsPanel(list){list=list||financeAlertsList();if(!list.length)return '';return `<div class="panel alerts-panel">${panelHead('Aqlli moliya ogohlantirishlari')}${list.map(financeAlertRow).join('')}</div>`}
function readEncourage(b){const total=+b.total||0,cur=+b.current||0,rem=Math.max(0,total-cur),pct=percent(cur,total);if(rem<=0)return `Tabriklaymiz! “${b.title}” kitobini oxirigacha o‘qib tugatdingiz! 🎉`;let cheer;if(pct>=90)cheer='Finish chizig‘idasiz — oz qoldi!';else if(pct>=66)cheer='Zo‘r ketyapsiz, oxiriga yaqinsiz!';else if(pct>=33)cheer='Yarmidan oshdi, shu zayl davom eting!';else cheer='Ajoyib boshlanish, omad!';return `${cur} / ${total} bet (${pct}%). Yana ${rem} bet qoldi. ${cheer}`}
function readingToday(){if(selected!==C.day())return '';const today=C.day();const rows=db.books.map(b=>{const t=db.tasks.find(x=>x.bookId===b.id&&x.repeat&&x.repeat!=='none'&&C.occurs(x,today));if(!t)return null;const rem=Math.max(0,(+b.total||0)-(+b.current||0));if(rem<=0)return null;const per=Math.max(1,Math.min(rem,+t.perDay||Math.ceil(rem/7)));const loggedToday=(b.logs||[]).filter(l=>l.date===today).reduce((a,l)=>a+(+l.pages||0),0);const doneToday=C.completed(t,today)||loggedToday>0;return {b,per,doneToday,loggedToday}}).filter(Boolean);if(!rows.length)return '';return `<div class="panel alerts-panel">${panelHead('Bugungi o‘qish','nav:books','Kitoblar')}${rows.map(({b,per,doneToday,loggedToday})=>`<div class="read-row"><div class="grow"><div class="flex between"><strong>${esc(b.title)}</strong><span class="muted small">${b.current||0} / ${b.total||0}</span></div><div class="progress sm"><span style="width:${percent(b.current,b.total)}%"></span></div><p class="muted small">${doneToday?`✓ Bugun ${loggedToday||per} bet o‘qildi`:`Bugun ~${per} bet o‘qidingizmi?`}</p></div>${doneToday?'':`<div class="flex">${btn(`O‘qidim (~${per})`,'book-quick-log','check','small primary',`data-id="${esc(b.id)}"`)}${btn('Boshqa son','book-log','pen','small',`data-id="${esc(b.id)}"`)}</div>`}</div>`).join('')}</div>`}
function financeAlertsToday(){const list=financeAlertsList();if(!list.length)return '';const show=list.slice(0,3),more=list.length-show.length;return `<div class="panel alerts-panel">${panelHead('Aqlli moliya ogohlantirishlari','nav:transactions','Moliya')}${show.map(financeAlertRow).join('')}${more>0?`<button class="section-link" data-action="nav:transactions">Yana ${more} ta ${icon('arrow')}</button>`:''}</div>`}
function dateControl(){return `<div class="flex">${ib('left','day-prev','Oldingi kun')}<input aria-label="Tanlangan sana" class="date-control" type="date" value="${selected}" style="width:150px;padding:7px 10px;font-size:11px">${ib('right','day-next','Keyingi kun')}${selected!==C.day()?btn('Bugun','day-today','','small'):''}</div>`}
function render(){
const p=pageInfo[page];$('#app').innerHTML=`<div class="app-shell"><aside class="sidebar"><div class="mac-drag"></div><div class="brand"><div class="brand-mark">${brandMark()}</div><div><div class="brand-name">life<span>planner</span></div><div class="brand-tag">YOUR LIFE. IN ORDER.</div></div></div><nav class="nav-scroll" aria-label="Asosiy bo‘limlar">${nav.map(([title,items])=>`<div class="nav-group">${title.toUpperCase()}</div>${items.map(([id,t,i])=>`<button class="nav-link ${page===id?'active':''}" data-page="${id}">${icon(i)}<span>${t}</span>${id==='tasks'?`<span class="nav-count">${db.tasks.filter(t=>!C.completed(t,selected)).length||''}</span>`:''}</button>`).join('')}`).join('')}</nav><div class="sidebar-bottom"><button class="profile-btn" data-action="profile-menu" aria-haspopup="menu"><div class="avatar">${esc((db.settings.name.charAt(0)||'A').toUpperCase())}</div><div class="profile-meta"><strong>${esc(db.settings.name||'Shaxsiy makon')}</strong><small>${esc(accountUser&&accountUser.email?accountUser.email:'Shaxsiy makon')}</small></div>${icon('up')}</button><div id="save-status" class="save-indicator ${errorMessage?'error':''}">${errorMessage?'Saqlashni tekshiring':'Ma’lumotlar shu qurilmada'}</div><div class="sidebar-ver">Versiya ${APP_VER}</div></div></aside><main class="main"><div class="topbar"><div class="flex">${ib('menu','mobile-nav','Menyuni ochish','class="mobile-nav-toggle"')}<div class="breadcrumb"><span>SHAXSIY MAKON</span><span>/</span>${p.title}</div></div><button class="search-trigger" data-action="search">${icon('search')}Qidirish <kbd>⌘ K</kbd></button></div><div id="update-bar"></div><div class="content">${errorMessage?`<div class="error-banner">${esc(errorMessage)} ${btn('Zaxira','nav:settings','','small')}</div>`:''}${views[page]()}</div></main></div>`;const menu=$('[data-action="mobile-nav"]');if(menu)menu.classList.add('mobile-nav-toggle');if(shownPage!==page){shownPage=page;const c=$('.content');if(c)c.classList.add('view-in')}if(popId){const t=document.querySelector(`.task-check[data-id="${CSS.escape(popId)}"],.habit-action[data-id="${CSS.escape(popId)}"]`);if(t)t.classList.add('pop');popId=null}timerPaint();paintUpdateBar();paintAsstAdvice();}
function taskRow(t,d=selected,showDate=false){const done=C.completed(t,d),canToggle=!t.repeat||t.repeat==='none'||C.occurs(t,d);const subs=t.subtasks||[];return `<div class="task ${done?'done':''}"><button class="task-check ${done?'done':''}" data-action="task-toggle" data-id="${esc(t.id)}" data-date="${d}" ${canToggle?'':'disabled title="Bu kunga rejalashtirilmagan"'} aria-label="${done?'Bajarilmagan deb belgilash':'Vazifani bajarish'}: ${esc(t.title)}">${done?icon('check'):''}</button>${t.time?`<span class="task-time">${esc(t.time)}</span>`:''}<div class="task-body"><div class="task-title">${esc(t.title)}</div><div class="task-meta">${category(t.category)}${t.priority==='high'?'<span class="rose">Muhim</span>':''}${t.priority==='low'?'<span class="muted small">Keyinroq</span>':''}${showDate&&t.date?`<span>${fmtDate(t.date)}</span>`:''}${t.repeat&&t.repeat!=='none'?`${icon('habit')}<span>${{daily:'Har kuni',weekdays:'Du–Ju',weekly:'Har hafta'}[t.repeat]}</span>`:''}${t.projectId?`<span>${esc(db.projects.find(p=>p.id===t.projectId)?.title||'')}</span>`:''}${subs.length?`<span>${subs.filter(s=>s.done).length}/${subs.length} qadam</span>`:''}</div>${subs.length?`<div class="subtasks">${subs.map((s,i)=>`<label class="subtask ${s.done?'done':''}"><input type="checkbox" data-subtask="${esc(t.id)}" data-index="${i}" ${s.done?'checked':''}><span>${esc(s.title)}</span></label>`).join('')}</div>`:''}</div><div class="task-actions">${ib('pen','edit','Tahrirlash',`data-type="tasks" data-id="${esc(t.id)}"`)}${ib('trash','delete','O‘chirish',`data-type="tasks" data-id="${esc(t.id)}"`)}</div></div>`}
function quickTask(){return `<form id="quick-task" class="quick-input">${icon('plus')}<input name="title" aria-label="Tezkor vazifa" placeholder="Vazifa yozing va Enter bosing…" maxlength="200" required><button class="icon-btn" type="submit" aria-label="Vazifa qo‘shish">${icon('arrow')}</button></form>`}
function habitRow(h){const value=h.logs?.[selected]||0,done=C.habitDone(h,selected);return `<div class="habit-row"><div class="habit-glyph ${h.category==='health'?'olive':h.category==='learning'?'teal':''}">${icon(h.category==='health'?'heart':h.category==='learning'?'book':'habit')}</div><div class="habit-title">${esc(h.title)}<small>${C.streak(h,selected)} kun davomiylik</small></div><button class="habit-action ${done?'done':''}" ${selected>C.day()?'disabled':''} data-action="habit-step" data-id="${h.id}" data-date="${selected}" title="${done?'Belgini qaytarish':'Bajarilgan miqdorni oshirish'}">${done?icon('check'):`${value} / ${h.target||1}`}</button></div>`}
function timerCard(big=false){return `<div class="panel timer-card">${panelHead('Fokus vaqti',big?'':'nav:focus',big?'':'Ochish')}<div class="timer-label">${esc(db.focus.label||'Bir paytda bitta muhim ish.')}</div><div class="timer-number" id="timer-display">25:00</div><div class="timer-controls">${btn(db.focus.running?'To‘xtatib turish':'Boshlash','timer-toggle',db.focus.running?'pause':'play','primary')}${ib('reset','timer-reset','Taymerni qayta boshlash')}${big?btn('Sessiyani yakunlash','timer-finish','','small'):''}</div>${big?`<div class="divider"></div><form id="focus-config" class="form-grid"><div class="field"><label>Nimaga e’tibor berasiz?</label><input name="label" maxlength="150" value="${esc(db.focus.label)}" placeholder="Masalan: ssenariy yozish"></div><div class="field"><label>Davomiylik, daqiqa</label><input name="minutes" type="number" min="1" max="180" value="${db.focus.duration||db.settings.focusMinutes}" required></div><div class="field full">${btn('Taymerni sozlash','focus-config','','small','type="submit"')}</div></form>`:''}</div>`}
function waterCard(){const v=C.daily(db,selected).water||0,goal=db.settings.waterGoal;return `<div class="panel">${panelHead('Suv balansi','nav:meals','Ovqatlanish')}<div class="flex between"><div><strong style="font-size:24px;font-weight:450">${v}<span class="muted small"> / ${goal} stakan</span></strong><p class="muted small">${(v*.25).toFixed(2)} litr · 1 stakan = 250 ml</p></div><div class="flex">${ib('reset','water-minus','Bir stakan kamaytirish')}${btn('250 ml','water-plus','plus','small')}</div></div><div class="water-cups">${Array.from({length:Math.min(goal,16)},(_,i)=>`<button class="cup ${i<v?'filled':''}" data-action="water-set" data-value="${i+1}" aria-label="${i+1} stakan">${icon('water')}</button>`).join('')}</div></div>`}
function todayView(){const s=C.dayStats(db,selected),tasks=db.tasks.filter(t=>t.date&&C.occurs(t,selected)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));const habits=db.habits.filter(h=>C.scheduled(h,selected));const w=db.workouts.filter(w=>w.date===selected);const meals=db.meals.filter(m=>m.date===selected);const d=C.daily(db,selected);const overdue=db.tasks.filter(t=>t.date&&t.date<selected&&(!t.repeat||t.repeat==='none')&&!t.done);const txT=db.transactions.filter(t=>t.date===selected),expT=txT.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0),incT=txT.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0);const m30=[];for(let i=29;i>=0;i--){const dd=C.add(selected,-i),st=C.dayStats(db,dd);m30.push({d:dd,done:st.done,habitsDone:st.habitsDone,focus:st.focus,expense:db.transactions.filter(t=>t.date===dd&&t.type==='expense').reduce((a,t)=>a+t.amount,0)})}const spark=(label,ico,pick,fmt,cls='')=>{const vals=m30.map(pick),max=Math.max(1,...vals),total=vals.reduce((a,b)=>a+b,0);return `<div class="spark-row"><div class="spark-head"><span>${icon(ico)}${label}</span><strong>${fmt(total)}</strong></div><div class="spark">${m30.map((x,i)=>`<span class="spark-bar ${cls}" style="height:${vals[i]?Math.max(9,Math.round(vals[i]/max*100)):0}%" title="${fmtDate(x.d)}: ${fmt(vals[i])}"></span>`).join('')}</div></div>`};return head(selected===C.day()?`Xayrli kun, ${esc(db.settings.name)}.`:'Kuningiz bir qarashda.',`${fmtDate(selected,true)} · Muhim narsalar uchun joy ajrating.`,btn('Kun shabloni','day-template','grid')+btn('Yangi vazifa','new:tasks','plus','primary'),'01 / BUGUN')+(!db.tasks.length&&!db.habits.length?`<div class="panel welcome-card"><h2>Katta rejalar kichik qadamlardan boshlanadi.</h2><p>Birinchi vazifangizni kiriting yoki moslab olishingiz mumkin bo‘lgan kun shablonidan boshlang.</p>${btn('Kunimni tuzish','day-template','plus','small primary')}${btn('Odat qo‘shish','new:habits','habit','small')}</div>`:'')+`<div class="grid cols-5 stats">${stat('Kunlik vazifalar',`${s.done} <small>/ ${s.tasks}</small>`,'bajarilgan vazifalar','tasks',percent(s.done,s.tasks),'','tasks')}${stat('Odatlar',`${s.habitsDone} <small>/ ${s.habits}</small>`,'bugungi kichik qadamlar','habit',percent(s.habitsDone,s.habits),'rose-bar','habits')}${stat('Fokus',`${Math.round(s.focus)} <small>daq</small>`,'jamlangan vaqt','clock',null,'','focus')}${stat('Bugungi xarajat',`<span class="rose" style="font-size:26px">${fmtMoney(expT)}</span>`,incT?`kirim: ${fmtMoney(incT)}`:'bugun sarflangan','wallet',null,'','transactions')}${stat('Uyqu',`${d.sleep||'—'} <small>soat</small>`,d.sleep?`maqsad: ${db.settings.sleepGoal} soat`:'uyquni kiriting','moon',null,'','health')}</div>${selected===C.day()?financeAlertsToday():''}${selected===C.day()?readingToday():''}<div class="panel month-progress panel-link" data-action="nav:review" role="button" tabindex="0" aria-label="So‘nggi 30 kun jarayoni — Haftalik tahlilni ochish">${panelHead('So‘nggi 30 kun — jarayon','nav:review','Tahlil')}<div class="grid cols-2">${spark('Vazifalar','tasks',x=>x.done,v=>v+' ta')}${spark('Odatlar','habit',x=>x.habitsDone,v=>v+' ta','rose')}${spark('Fokus','clock',x=>x.focus,v=>Math.round(v)+' daq')}${spark('Xarajat','wallet',x=>x.expense,v=>fmtMoney(v),'rose')}</div></div><div class="week-strip">${C.days(C.week(selected),7).map(d=>`<button class="day-chip ${d===selected?'active':''} ${d===C.day()?'is-today':''}" data-action="select-day" data-date="${d}"><small>${dow[C.date(d).getDay()]}</small><strong>${C.date(d).getDate()}</strong></button>`).join('')}</div>${selected===C.day()?aiPlanPanel():''}<div class="grid dashboard"><div class="stack"><div class="panel">${panelHead('Kun rejasi','nav:tasks')}${overdue.length?`<button class="section-link rose" data-action="overdue">${overdue.length} ta muddati o‘tgan vazifa ${icon('arrow')}</button>`:''}${tasks.length?tasks.map(t=>taskRow(t)).join(''):empty('Bugungi sahifa hali ochiq.','Ish, sport yoki o‘zingiz uchun vaqt belgilang.','sun')}${quickTask()}</div><div class="grid cols-2"><div class="panel">${panelHead('Harakat','nav:workouts','Sport')}${w.length?w.map(x=>`<div class="mini-row">${icon('sport')}<div class="grow"><h3>${esc(x.title)}</h3><p>${esc(x.time||'Vaqt belgilanmagan')} · ${x.duration} daqiqa</p></div><button class="task-check ${x.done?'done':''}" data-action="workout-toggle" data-id="${x.id}" aria-label="Mashg‘ulotni belgilash">${x.done?icon('check'):''}</button></div>`).join(''):empty('Harakat uchun vaqt','Mashg‘ulot yoki sayrni rejalashtiring.','sport','new:workouts')}</div><div class="panel">${panelHead('Ovqat rejasi','nav:meals','Ochish')}${meals.length?meals.map(m=>`<div class="mini-row"><div class="grow"><h3>${esc(m.title)}</h3><p>${esc(m.mealType)} · ${m.calories||0} kcal</p></div><button class="task-check ${m.eaten?'done':''}" data-action="meal-toggle" data-id="${m.id}" aria-label="Ovqatlanishni belgilash">${m.eaten?icon('check'):''}</button></div>`).join(''):empty('Ovqatlanishni rejalashtiring','Kunlik taomlaringiz bir joyda.','meal','new:meals')}</div></div><div class="panel">${panelHead('Bugungi moliya','nav:transactions')}<div class="flex between"><div><div class="label">Xarajat</div><strong class="rose" style="font-size:19px">${fmtMoney(expT)}</strong></div><div><div class="label">Kirim</div><strong class="good" style="font-size:19px">${fmtMoney(incT)}</strong></div><div class="spacer"></div>${btn('Xarajat','new:transactions','plus','small','data-kind="expense"')}</div>${txT.length?`<div class="mt">${txT.slice().sort((a,b)=>b.amount-a.amount).map(t=>`<div class="mini-row"><div class="grow"><h3>${esc(t.title)}</h3><p>${esc(t.category||'Boshqa')}</p></div><strong class="${t.type==='income'?'good':'rose'}">${t.type==='income'?'+':'−'}${fmtMoney(t.amount)}</strong></div>`).join('')}</div>`:empty('Bugun yozuv yo‘q','Xarajat yoki kirimni shu yerda qayd eting.','wallet','new:transactions','Xarajat qo‘shish')}</div></div><div class="stack"><div class="panel">${panelHead('Kundalik odatlar','nav:habits')}${habits.length?habits.slice(0,6).map(habitRow).join(''):empty('Izchillik shu yerdan boshlanadi','O‘qish, yurish yoki yangi odatingizni qo‘shing.','habit','new:habits')}</div>${todayLogsPanel()}${timerCard()}${waterCard()}</div></div>`}
function todayLogsPanel(){const today=C.day();const list=db.logs.filter(l=>l.date===today).sort((a,b)=>(a.time||'00:00').localeCompare(b.time||'00:00')||(a.createdAt||'').localeCompare(b.createdAt||''));return `<div class="panel">${panelHead('Bugungi yozuvlar','nav:logs','Kunlik yozuv')}<form id="log-add" class="log-add">${icon('plus')}<input name="time" type="time" value="${nowHM()}" aria-label="Vaqt" class="log-time-input"><input name="title" placeholder="Nima qildingiz?" maxlength="500" required autocomplete="off"><button class="icon-btn" type="submit" aria-label="Yozuv qo‘shish">${icon('arrow')}</button></form>${list.length?`<div class="log-list mt">${list.map(l=>`<div class="log-row"><span class="log-time">${esc(l.time||'—')}</span><span class="log-text">${esc(l.title)}</span>${ib('trash','log-del','O‘chirish',`data-id="${esc(l.id)}"`)}</div>`).join('')}</div>`:`<p class="muted small mt">Kun davomida qilgan ishlaringizni yozib boring. Telegram bot va AI yordamchi ham shu yerga qo‘shadi.</p>`}</div>`}
function tasksView(){let items=db.tasks.filter(t=>!query||t.title.toLowerCase().includes(query.toLowerCase()));if(taskFilter==='today')items=items.filter(t=>t.date&&C.occurs(t,selected));if(taskFilter==='open')items=items.filter(t=>!C.completed(t,selected));if(taskFilter==='done')items=items.filter(t=>C.completed(t,selected));if(taskFilter==='overdue')items=items.filter(t=>t.date&&t.date<selected&&(!t.repeat||t.repeat==='none')&&!t.done);if(taskFilter==='inbox')items=items.filter(t=>!t.date);items.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'99').localeCompare(b.time||'99'));return head('Vazifalar','Xayolingizdagi ishlarni aniq keyingi qadamga aylantiring.',btn('Yangi vazifa','new:tasks','plus','primary'),'02 / REJALASHTIRISH')+`<div class="toolbar"><div class="segments">${[['all','Barchasi'],['today','Kun'],['open','Faol'],['done','Bajarildi'],['overdue','Kechikkan'],['inbox','Sanasiz']].map(([v,l])=>`<button data-action="task-filter" data-value="${v}" class="${taskFilter===v?'active':''}">${l}</button>`).join('')}</div><div class="spacer"></div><input id="list-search" placeholder="Vazifani qidiring" aria-label="Vazifa qidirish" value="${esc(query)}"></div><div class="panel">${panelHead(`${items.length} ta vazifa`)}${items.length?items.map(t=>taskRow(t,selected,true)).join(''):empty('Vazifalar topilmadi','Yangi vazifa qo‘shing yoki boshqa filtrni tanlang.','tasks')}${quickTask()}</div>`}
function calendarEvents(d,filter='all'){return [...db.tasks.filter(t=>t.date&&C.occurs(t,d)).map(t=>({type:'tasks',id:t.id,title:t.title,time:t.time||'',done:C.completed(t,d),cls:''})),...db.workouts.filter(w=>w.date===d).map(w=>({type:'workouts',id:w.id,title:w.title,time:w.time||'',done:w.done,cls:'sport'})),...db.meals.filter(m=>m.date===d).map(m=>({type:'meals',id:m.id,title:m.title,time:m.time||'',done:m.eaten,cls:'meal'}))].filter(e=>filter==='all'||e.type===filter).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))}
function nowHM(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function logsView(){let items=db.logs.slice();if(query)items=items.filter(l=>(l.title||'').toLowerCase().includes(query.toLowerCase()));const today=C.day();const todayCount=db.logs.filter(l=>l.date===today).length;let streak=0;for(let i=0;i<3660;i++){const d=C.add(today,-i);if(db.logs.some(l=>l.date===d))streak++;else if(i>0)break;else continue}const byDay={};for(const l of items){(byDay[l.date]=byDay[l.date]||[]).push(l)}const days=Object.keys(byDay).sort((a,b)=>b.localeCompare(a));for(const d of days)byDay[d].sort((a,b)=>(a.time||'00:00').localeCompare(b.time||'00:00')||(a.createdAt||'').localeCompare(b.createdAt||''));return head('Kunlik yozuv','Kun davomida nima qilsangiz — shu yerga vaqt bilan yozib boring.','','07 / KUNLIK YOZUV')+`<div class="grid cols-3 stats">${stat('Bugungi yozuvlar',todayCount,'bugun qayd etilgan','list')}${stat('Jami yozuvlar',db.logs.length,'barcha kunlar','pen')}${stat('Yozish seriyasi',`${streak} <small>kun</small>`,'ketma-ket yozilgan','check')}</div><div class="panel"><form id="log-add" class="log-add">${icon('plus')}<input name="time" type="time" value="${nowHM()}" aria-label="Vaqt" class="log-time-input"><input name="title" placeholder="Nima qildingiz? Masalan: Soat 8 da turdim, sport qildim…" maxlength="500" required autocomplete="off"><button class="btn primary" type="submit" aria-label="Yozuv qo‘shish">${icon('arrow')}</button></form></div><div class="toolbar"><input id="list-search" value="${esc(query)}" placeholder="Yozuvlardan qidirish" aria-label="Qidirish"></div>`+(days.length?days.map(d=>`<div class="panel"><div class="panel-head"><h2>${fmtDate(d,true)}${d===today?' <span class="tag olive-tag">Bugun</span>':''}</h2><span class="muted small">${byDay[d].length} ta</span></div><div class="log-list">${byDay[d].map(l=>`<div class="log-row"><span class="log-time">${esc(l.time||'—')}</span><span class="log-text">${esc(l.title)}</span>${ib('trash','log-del','O‘chirish',`data-id="${esc(l.id)}"`)}</div>`).join('')}</div></div>`).join(''):empty(query?'Hech narsa topilmadi':'Birinchi yozuvingiz',query?'Boshqa so‘z bilan qidiring.':'Yuqoridagi maydonga kun davomida qilgan ishlaringizni yozib boring — bot va AI ham shu yerga qo‘shadi.','list'))}
function calendarView(){const first=calendarMonth+'-01',start=C.week(first),dates=C.days(start,42),title=monthNames[C.date(first).getMonth()]+' '+C.date(first).getFullYear();const filterChips=`<div class="segments">${[['all','Hammasi'],['tasks','Vazifa'],['workouts','Sport'],['meals','Ovqat']].map(([v,l])=>`<button data-action="cal-filter" data-value="${v}" class="${calFilter===v?'active':''}">${l}</button>`).join('')}</div>`;return head('Taqvim','Vazifalar, sport va ovqatlanish — yagona jadvalda.',btn('Yangi vazifa','new:tasks','plus','primary'),'03 / VAQT')+`<div class="toolbar">${ib('left','cal-prev','Oldingi davr')}<h2>${calView==='month'?title:fmtDate(C.week(selected))+' — '+fmtDate(C.add(C.week(selected),6))}</h2>${ib('right','cal-next','Keyingi davr')}${btn('Bugun','cal-today','','small')}<div class="spacer"></div>${filterChips}<div class="segments"><button data-action="cal-view" data-value="month" class="${calView==='month'?'active':''}">Oy</button><button data-action="cal-view" data-value="week" class="${calView==='week'?'active':''}">Hafta</button></div></div>${calView==='month'?`<div class="calendar-scroll"><div class="calendar-grid">${[1,2,3,4,5,6,0].map(i=>`<div class="calendar-dow">${dow[i]}</div>`).join('')}${dates.map(d=>{const events=calendarEvents(d,calFilter);return `<div role="button" tabindex="0" class="calendar-day ${d.slice(0,7)!==calendarMonth?'outside':''} ${d===C.day()?'today':''} ${d===selected?'selected':''}" data-action="cal-day" data-date="${d}" aria-label="${fmtDate(d,true)}, ${events.length} reja"><div class="calendar-num">${C.date(d).getDate()}</div>${events.slice(0,3).map(e=>`<div class="cal-event ${e.cls} ${e.done?'done':''}">${esc(e.time)} ${esc(e.title)}</div>`).join('')}${events.length>3?`<small class="muted">+${events.length-3} ta</small>`:''}</div>`}).join('')}</div></div>`:`<div class="week-calendar">${C.days(C.week(selected),7).map(d=>`<div class="panel week-column"><h3><button class="section-link" style="margin:auto" data-action="cal-day" data-date="${d}">${dow[C.date(d).getDay()]} · ${C.date(d).getDate()}</button></h3>${calendarEvents(d,calFilter).map(e=>`<button class="cal-event ${e.cls} ${e.done?'done':''}" style="width:100%;text-align:left" data-action="edit" data-type="${e.type}" data-id="${e.id}">${esc(e.time)}<br>${esc(e.title)}</button>`).join('')}${btn('Reja','new:tasks','plus','small',`data-date="${d}"`)}</div>`).join('')}</div>`}`}
function cardActions(type,id){return `<div class="card-actions">${ib('pen','edit','Tahrirlash',`data-type="${type}" data-id="${id}"`)}${ib('trash','delete','O‘chirish',`data-type="${type}" data-id="${id}"`)}</div>`}
function projectsView(){
 const items=db.projects.filter(p=>projectFilter==='all'||p.status===projectFilter);
 const prioRank={high:0,normal:1,low:2};
 items.sort((a,b)=>(prioRank[a.priority||'normal']-prioRank[b.priority||'normal'])||(a.date||'9999').localeCompare(b.date||'9999'));
 return head('Ish va loyihalar','Har bir loyihaning bosqichi, byudjeti va keyingi qadami.',btn('Yangi loyiha','new:projects','plus','primary'),'04 / ISH')+`<div class="toolbar"><div class="segments">${[['all','Barchasi'],['active','Faol'],['paused','To‘xtatilgan'],['done','Yakunlangan']].map(([v,l])=>`<button data-action="project-filter" data-value="${v}" class="${projectFilter===v?'active':''}">${l}</button>`).join('')}</div></div>`+(items.length?`<div class="grid cols-3">${items.map(p=>{
   const tasks=db.tasks.filter(t=>t.projectId===p.id&&(!t.repeat||t.repeat==='none')),doneT=tasks.filter(t=>t.done).length;
   const ms=p.milestones||[],msDone=ms.filter(m=>m.done).length,useMs=ms.length>0;
   const prog=useMs?percent(msDone,ms.length):percent(doneT,tasks.length);
   const spent=db.transactions.filter(t=>t.projectId===p.id&&t.type==='expense').reduce((s,t)=>s+t.amount,0);
   const over=p.budget>0&&spent>p.budget;
   const days=p.date?Math.ceil((C.date(p.date)-C.date(C.day()))/86400000):null;
   return `<div class="panel"><div class="card-top"><span class="tag ${p.status==='done'?'olive-tag':''}">${{active:'Jarayonda',paused:'To‘xtatilgan',done:'Yakunlangan'}[p.status]||'Jarayonda'}</span><div class="flex">${p.priority==='high'?'<span class="rose">Yuqori</span>':p.priority==='low'?'<span class="muted small">Past</span>':''}${cardActions('projects',p.id)}</div></div><h2 class="card-title">${esc(p.title)}</h2><p class="card-description">${esc(p.client||'Shaxsiy loyiha')}</p><div class="flex between mt small"><span class="muted">${useMs?'Bosqichlar':'Vazifalar'}</span><strong>${prog}%</strong></div><div class="progress"><span style="width:${prog}%"></span></div><p class="muted small">${useMs?`${msDone} / ${ms.length} bosqich`:`${doneT} / ${tasks.length} vazifa`}</p>${p.budget>0?`<div class="flex between small mt"><span class="muted">Byudjet</span><span class="${over?'rose':'muted'}">${fmtMoney(spent)} / ${fmtMoney(p.budget)}</span></div><div class="progress ${over?'rose-bar':''}"><span style="width:${percent(spent,p.budget)}%"></span></div>`:spent>0?`<p class="muted small mt">Sarflandi: ${fmtMoney(spent)}</p>`:''}${p.next?`<p class="card-description mt"><strong>Keyingi:</strong> ${esc(p.next)}</p>`:''}<div class="card-footer"><span>${p.date?(days!=null&&days>=0&&p.status!=='done'?`${days} kun qoldi`:fmtDate(p.date,true)):'Muddat belgilanmagan'}</span><button class="section-link" data-action="project-detail" data-id="${p.id}">Ochish${icon('arrow')}</button></div></div>`;
 }).join('')}</div>`:empty('Birinchi loyihangizni boshlang','Mijoz, bosqichlar, byudjet va vazifalarni birlashtiring.','folder','new:projects','Loyiha qo‘shish'));
}
function goalsView(){const prog=g=>{const ms=g.milestones||[];const v=ms.length?ms.filter(m=>m.done).length:g.current||0,t=ms.length||g.target||1;return{v,t,pct:percent(v,t)}};const all=db.goals;const items=all.filter(g=>goalFilter==='all'||g.category===goalFilter);const doneN=all.filter(g=>prog(g).pct>=100).length;const avg=all.length?Math.round(all.reduce((s,g)=>s+prog(g).pct,0)/all.length):0;const filters=[['all','Barchasi'],...Object.entries(cats)];return head('Maqsadlar','Katta niyatni o‘lchanadigan natija va qadamlarga ajrating.',btn('Yangi maqsad','new:goals','plus','primary'),'05 / YO‘NALISH')+(all.length?`<div class="grid cols-3 stats">${stat('Jami maqsad',all.length,'kuzatilayotgan','target')}${stat('Yakunlangan',doneN,'to‘liq bajarilgan','check')}${stat('O‘rtacha progress',`${avg}%`,'barcha maqsadlar bo‘yicha','chart',avg)}</div><div class="toolbar"><div class="segments">${filters.map(([v,l])=>`<button data-action="goal-filter" data-value="${v}" class="${goalFilter===v?'active':''}">${l}</button>`).join('')}</div></div>`:'')+(items.length?`<div class="grid cols-3">${items.map(g=>{const ms=g.milestones||[],{v,t,pct}=prog(g);const days=g.date?Math.ceil((C.date(g.date)-C.date(C.day()))/86400000):null;const done=pct>=100;const linked=db.tasks.filter(t=>t.goalId===g.id);return `<div class="panel"><div class="card-top">${category(g.category)}${cardActions('goals',g.id)}</div><h2 class="card-title">${esc(g.title)}</h2><p class="card-description">${esc(g.notes)}</p><div class="flex between mt"><strong>${pct}%</strong><small class="muted">${v} / ${t} ${esc(ms.length?'qadam':g.unit||'')}</small></div><div class="progress ${g.category==='personal'?'rose-bar':''}"><span style="width:${pct}%"></span></div>${ms.map((m,i)=>`<label class="milestone"><input type="checkbox" data-goal="${g.id}" data-index="${i}" ${m.done?'checked':''}>${esc(m.title)}</label>`).join('')}<div class="flex wrap mt">${g.id===goalBreakBusy?'<span class="muted small">AI maqsadni bosqich va vazifalarga bo‘lyapti…</span>':btn(ms.length?'AI qayta bo‘lib ber':'AI bo‘lib ber','goal-breakdown','star','small',`data-id="${g.id}"${goalBreakBusy?' disabled':''}`)}</div>${linked.length?`<p class="muted small mt">${linked.length} ta bog‘langan vazifa — Vazifalar va Bugun bo‘limida</p>`:''}<div class="card-footer"><span>${done?'<span class="good">Bajarildi</span>':g.date?(days!=null&&days>=0?`${days} kun qoldi`:`${fmtDate(g.date,true)} (o‘tdi)`):'Muddat belgilanmagan'}</span>${ms.length||done?'':btn('Natija','goal-progress','plus','small',`data-id="${g.id}"`)}</div></div>`}).join('')}</div>`:empty('Qayerga yetib bormoqchisiz?','Maqsadni yozing, muddat va o‘lchov birligini tanlang.','target','new:goals','Maqsad qo‘shish'))}
function habitsView(){const ds=C.days(C.week(selected),7);const bestStreak=h=>{let best=0,run=0;for(let i=365;i>=0;i--){const d=C.add(C.day(),-i);if(h.start&&d<h.start)continue;if(!C.scheduled(h,d))continue;if(C.habitDone(h,d)){run++;best=Math.max(best,run)}else run=0}return best};const rate30=h=>{let sched=0,done=0;for(let i=0;i<30;i++){const d=C.add(C.day(),-i);if(h.start&&d<h.start)continue;if(!C.scheduled(h,d))continue;sched++;if(C.habitDone(h,d))done++}return sched?percent(done,sched):0};return head('Odatlar','Kichik qadamlar. Ko‘rinadigan izchillik.',btn('Yangi odat','new:habits','plus','primary'),'06 / IZCHILLIK')+`<div class="toolbar">${dateControl()}<div class="spacer"></div><span class="muted small">${fmtDate(ds[0])} — ${fmtDate(ds[6])}</span></div>${db.habits.length?`<div class="panel"><div class="table-wrap"><table class="habit-grid"><thead><tr><th>Odat / kunlik maqsad</th>${ds.map(d=>`<th>${dow[C.date(d).getDay()]}<br>${C.date(d).getDate()}</th>`).join('')}<th>Davomiylik</th><th></th></tr></thead><tbody>${db.habits.map(h=>`<tr><td><strong>${esc(h.title)}</strong><p class="muted small">${h.target||1} ${esc(h.unit||'marta')}${cats[h.category]?' · '+esc(cats[h.category]):''}</p></td>${ds.map(d=>{const due=C.scheduled(h,d),done=C.habitDone(h,d);return `<td><button class="task-check ${done?'done':''} ${due?'':'off'}" data-action="habit-step" data-id="${h.id}" data-date="${d}" ${!due||d>C.day()?'disabled':''} aria-label="${esc(h.title)}, ${fmtDate(d)}" title="${h.logs?.[d]||0} / ${h.target||1}">${done?icon('check'):(h.logs?.[d]||'')}</button></td>`}).join('')}<td><span class="tag olive-tag">${C.streak(h,selected)} kun</span></td><td>${cardActions('habits',h.id)}</td></tr>`).join('')}</tbody></table></div><p class="muted small mt">Bosish miqdorni bittaga oshiradi. Maqsadga yetgan belgini bosish uni qaytaradi.</p></div><div class="panel">${panelHead('30 kunlik statistika')}${db.habits.map(h=>{const r=rate30(h),best=bestStreak(h);return `<div class="mt"><div class="flex between small"><span><strong>${esc(h.title)}</strong></span><span class="muted">Hozirgi: ${C.streak(h,selected)} kun · Eng uzun: ${best} kun</span></div><div class="flex between small"><span class="muted">So‘nggi 30 kun bajarilishi</span><span>${r}%</span></div><div class="progress ${r>=70?'':'rose-bar'}"><span style="width:${r}%"></span></div></div>`}).join('')}</div>`:empty('Sizni oldinga olib boradigan odatlar','Masalan, kitob o‘qish, piyoda yurish yoki yangi til.','habit','new:habits','Odat qo‘shish')}`}
function workoutsView(){const items=db.workouts.filter(w=>w.date===selected),wk=C.days(C.week(selected),7),weekDone=db.workouts.filter(w=>wk.includes(w.date)&&w.done);const weekMin=weekDone.reduce((s,w)=>s+(+w.duration||0),0),weekCal=weekDone.reduce((s,w)=>s+(+w.calories||0),0);const dayMin=d=>db.workouts.filter(w=>w.date===d&&w.done).reduce((s,w)=>s+(+w.duration||0),0);const maxMin=Math.max(1,...wk.map(dayMin));return head('Sport va harakat','Reja, bajarilgan mashg‘ulotlar va haftalik yuklama.',btn('Mashg‘ulot','new:workouts','plus','primary'),'07 / HARAKAT')+`<div class="toolbar">${dateControl()}</div><div class="grid cols-4 stats">${stat('Haftalik mashg‘ulot',weekDone.length,'bajarilgan mashg‘ulot','sport')}${stat('Harakat vaqti',`${weekMin} <small>daq</small>`,'shu haftada','clock')}${stat('Kaloriya',`${weekCal} <small>kcal</small>`,'shu haftada sarflangan','heart')}${stat('Bugungi reja',items.length,'rejalashtirilgan','calendar')}</div><div class="panel">${panelHead('Haftalik yuklama')}<div class="chart-bars" style="height:160px">${wk.map(d=>{const m=dayMin(d);return `<div class="chart-col"><small>${m||''}</small><div class="bars"><div class="bar ${d===selected?'':''}" style="width:28px;height:${percent(m,maxMin)}%" title="${d}: ${m} daq"></div></div><small>${dow[C.date(d).getDay()]}</small></div>`}).join('')}</div><p class="muted small mt">Faqat bajarilgan mashg‘ulotlar daqiqasi.</p></div>${items.length?`<div class="grid cols-2">${items.map(w=>`<div class="panel"><div class="card-top"><span class="tag olive-tag">${esc(w.kind||'Mashg‘ulot')}</span>${cardActions('workouts',w.id)}</div><h2 class="card-title">${esc(w.title)}</h2><p class="card-description">${esc(w.time||'Vaqt belgilanmagan')} · ${w.duration} daqiqa${w.calories?` · ${w.calories} kcal`:''}</p>${w.exercises?`<div class="detail-text mt" style="white-space:pre-line">${esc(w.exercises)}</div>`:''}<p class="card-description">${esc(w.notes)}</p><div class="card-footer"><span>${fmtDate(w.date)}</span>${btn(w.done?'Bajarildi':'Bajardim','workout-toggle',w.done?'check':'sport',w.done?'small':'small primary',`data-id="${w.id}"`)}</div></div>`).join('')}</div>`:empty('Bugun qanday harakat qilasiz?','O‘zingizning mashg‘ulot rejangizni kiriting.','sport','new:workouts','Mashg‘ulot qo‘shish')}`}
function mealsView(){const items=db.meals.filter(m=>m.date===selected),eaten=items.filter(m=>m.eaten),sum=k=>eaten.reduce((s,m)=>s+(+m[k]||0),0);const cg=+db.settings.calorieGoal||0,pg=+db.settings.proteinGoal||0;const wk=C.days(C.week(selected),7);const dayCal=d=>db.meals.filter(m=>m.date===d&&m.eaten).reduce((s,m)=>s+(+m.calories||0),0);const maxCal=Math.max(1,cg,...wk.map(dayCal));return head('Ovqatlanish','Taomlar, maqsadlar va o‘zingiz kiritgan oziq qiymatlari.',btn('Taom qo‘shish','new:meals','plus','primary'),'08 / OVQATLANISH')+`<div class="toolbar">${dateControl()}</div><div class="grid cols-4 stats">${stat('Iste’mol qilindi',`${sum('calories')} <small>kcal</small>`,cg?`maqsad: ${cg} kcal`:'belgilangan taomlar','meal',cg?percent(sum('calories'),cg):null)}${stat('Oqsil',`${sum('protein')} <small>g</small>`,pg?`maqsad: ${pg} g`:'kiritilgan qiymat','heart',pg?percent(sum('protein'),pg):null)}${stat('Uglevod',`${sum('carbs')} <small>g</small>`,'kiritilgan qiymat','leaf')}${stat('Yog‘',`${sum('fat')} <small>g</small>`,'kiritilgan qiymat','water')}</div><div class="grid dashboard"><div class="panel">${panelHead('Kunlik taomlar')}${items.length?items.map(m=>`<div class="task"><button class="task-check ${m.eaten?'done':''}" data-action="meal-toggle" data-id="${m.id}" aria-label="Taom iste’molini belgilash">${m.eaten?icon('check'):''}</button><div class="task-body"><div class="task-title">${esc(m.title)}</div><div class="task-meta"><span class="tag rose-tag">${esc(m.mealType)}</span><span>${esc(m.portion||'')}</span><span>${esc(m.time||'')}</span></div>${m.notes?`<p class="card-description">${esc(m.notes)}</p>`:''}</div><span class="small muted">${m.calories||0} kcal</span>${cardActions('meals',m.id)}</div>`).join(''):empty('Taomlaringizni rejalashtiring','Taom nomi va porsiyani kiriting. Oziq qiymatlari ixtiyoriy.','meal','new:meals')}</div><div class="stack">${waterCard()}<div class="panel">${panelHead('Haftalik kaloriya')}<div class="chart-bars" style="height:150px">${wk.map(d=>{const c=dayCal(d);return `<div class="chart-col"><small>${c||''}</small><div class="bars">${cg?`<div class="bar" style="width:22px;height:${percent(cg,maxCal)}%;background:rgba(255,255,255,.08)" title="maqsad ${cg}"></div>`:''}<div class="bar" style="width:22px;height:${percent(c,maxCal)}%" title="${d}: ${c} kcal"></div></div><small>${dow[C.date(d).getDay()]}</small></div>`}).join('')}</div>${cg?`<p class="muted small mt">Och rang — kunlik maqsad (${cg} kcal).</p>`:'<p class="muted small mt">Kaloriya maqsadini Sozlamalarda belgilang.</p>'}</div></div></div>`}
function healthView(){const d=C.daily(db,selected),week=C.days(C.week(selected),7),logged=week.filter(x=>C.daily(db,x).sleep>0);const avg=logged.length?(logged.reduce((s,x)=>s+C.daily(db,x).sleep,0)/logged.length).toFixed(1):'—';return head('Uyqu va holat','Dam olish, kayfiyat va o‘zingizni qanday his qilayotganingiz.',dateControl(),'09 / TIKLANISH')+`<div class="grid cols-3 stats">${stat('Bugungi uyqu',`${d.sleep||'—'} <small>soat</small>`,d.wake?`uyg‘onish: ${d.wake}`:'uyg‘ongan kuningizga kiriting','moon')}${stat('Haftalik o‘rtacha',`${avg} <small>soat</small>`,`${logged.length} kun kiritilgan`,'chart')}${stat('Vazn',`${d.weight||'—'} <small>kg</small>`,'bugungi qayd · ixtiyoriy','heart')}</div><div class="grid cols-2"><div class="panel">${panelHead('Kunlik holat')}<form id="health-form"><div class="form-grid"><div class="field"><label>Uyqu, soat</label><input type="number" min="0" max="24" step="0.1" name="sleep" value="${d.sleep||''}" placeholder="Masalan: 7.5"></div><div class="field"><label>Uyg‘onish vaqti · ixtiyoriy</label><input type="time" name="wake" value="${esc(d.wake||'')}"></div><div class="field"><label>Vazn, kg · ixtiyoriy</label><input type="number" min="0" max="500" step="0.1" name="weight" value="${d.weight||''}"></div><div class="field full"><label>Kayfiyat</label><div class="mood-picker">${['Og‘ir','Past','O‘rtacha','Yaxshi','Ajoyib'].map((n,i)=>`<button type="button" class="mood-option ${d.mood===i+1?'selected':''}" data-action="mood" data-value="${i+1}"><span>${['◡','◔','◑','◕','●'][i]}</span>${n}</button>`).join('')}</div></div><div class="field full"><label>Qisqa qayd</label><textarea name="note" maxlength="3000" placeholder="Bugun o‘zingizni qanday his qilyapsiz?">${esc(d.note||'')}</textarea></div></div><div class="mt">${btn('Saqlash','health-save','check','primary','type="submit"')}</div></form></div><div class="panel">${panelHead('Haftalik uyqu')}<div class="chart-bars" style="height:200px">${week.map(x=>`<div class="chart-col"><small>${C.daily(db,x).sleep||'—'}</small><div class="bars"><div class="bar" style="width:30px;height:${percent(C.daily(db,x).sleep||0,12)}%" title="${x}: ${C.daily(db,x).sleep||0} soat"></div></div><small>${dow[C.date(x).getDay()]}</small></div>`).join('')}</div><p class="muted small mt">Ko‘rsatkichlar faqat kiritilgan qaydlaringiz asosida.</p></div></div>${(()=>{const hist=C.days(C.add(selected,-13),14);const weights=hist.map(x=>({d:x,w:C.daily(db,x).weight||0})).filter(x=>x.w>0);const minW=weights.length?Math.min(...weights.map(x=>x.w)):0,maxW=weights.length?Math.max(...weights.map(x=>x.w)):1,span=Math.max(1,maxW-minW);const moods=['◡','◔','◑','◕','●'];return `<div class="grid cols-2"><div class="panel">${panelHead('Vazn o‘zgarishi · 14 kun')}${weights.length?`<div class="chart-bars" style="height:150px">${weights.map(x=>`<div class="chart-col"><small>${x.w}</small><div class="bars"><div class="bar" style="width:${Math.max(10,Math.floor(260/weights.length))}px;height:${20+Math.round((x.w-minW)/span*75)}%" title="${x.d}: ${x.w} kg"></div></div><small>${C.date(x.d).getDate()}</small></div>`).join('')}</div><p class="muted small mt">Eng past ${minW} kg · eng yuqori ${maxW} kg.</p>`:empty('Vazn qaydi yo‘q','Kunlik holatda vaznni kiriting.','heart')}</div><div class="panel">${panelHead('Haftalik kayfiyat')}<div class="chart-bars" style="height:150px;align-items:flex-end">${week.map(x=>{const m=C.daily(db,x).mood||0;return `<div class="chart-col"><div style="font-size:22px;height:110px;display:flex;align-items:flex-end;justify-content:center">${m?moods[m-1]:'<span class=\"muted\">·</span>'}</div><small>${dow[C.date(x).getDay()]}</small></div>`}).join('')}</div><p class="muted small mt">Kayfiyat kunlik holatda belgilanadi.</p></div></div>`})()}`}
function booksView(){const items=db.books.filter(b=>bookFilter==='all'||b.status===bookFilter);const yr=C.day().slice(0,4),wk=C.days(C.week(selected),7);const goal=+db.settings.readingGoal||0;const finishedYr=db.books.filter(b=>b.status==='done'&&(b.finishedAt?b.finishedAt.startsWith(yr):true)).length;const reading=db.books.filter(b=>b.status==='reading').length;const pagesWeek=db.books.reduce((s,b)=>s+(b.logs||[]).filter(l=>wk.includes(l.date)).reduce((a,l)=>a+(+l.pages||0),0),0);const rated=db.books.filter(b=>+b.rating>0);const avgR=rated.length?(rated.reduce((s,b)=>s+(+b.rating||0),0)/rated.length).toFixed(1):'—';const stars=n=>'★'.repeat(n)+'☆'.repeat(5-n);return head('Kitoblar','O‘qigan sahifalaringiz, baholaringiz va sizda qolgan fikrlar.',btn('Kitob qo‘shish','new:books','plus','primary'),'10 / O‘RGANISH')+`<div class="grid cols-4 stats">${stat('Bu yil tugatilgan',`${finishedYr}${goal?` <small>/ ${goal}</small>`:''}`,goal?`yillik maqsad · ${yr}`:'tugatilgan kitoblar','book',goal?percent(finishedYr,goal):null)}${stat('Hozir o‘qilyapti',reading,'faol kitoblar','folder')}${stat('Haftalik sahifa',pagesWeek,'shu haftada o‘qilgan','chart')}${stat('O‘rtacha baho',`${avgR}${rated.length?' <small>/ 5</small>':''}`,`${rated.length} ta baholangan`,'star')}</div><div class="toolbar"><div class="segments">${[['all','Barchasi'],['reading','O‘qilyapti'],['planned','Rejada'],['done','Tugatildi']].map(([v,l])=>`<button data-action="book-filter" data-value="${v}" class="${bookFilter===v?'active':''}">${l}</button>`).join('')}</div></div>${items.length?`<div class="grid cols-3">${items.map(b=>{const q=(b.quotesText||'').split('\n').map(x=>x.trim()).filter(Boolean);const planTask=db.tasks.find(t=>t.bookId===b.id&&t.repeat&&t.repeat!=='none'&&(!t.until||t.until>=C.day()));return `<div class="panel book-card"><div class="card-top"><div class="book-cover">${icon('book')}</div>${cardActions('books',b.id)}</div><h2 class="card-title">${esc(b.title)}</h2><p class="card-description">${esc(b.author||'Muallif kiritilmagan')}</p>${+b.rating>0?`<p class="rating-stars">${stars(+b.rating)}</p>`:''}<div class="progress"><span style="width:${percent(b.current,b.total)}%"></span></div><div class="flex between small muted"><span>${b.current||0} / ${b.total||0} sahifa</span><span>${percent(b.current,b.total)}%</span></div>${b.notes?`<p class="card-description">${esc(b.notes)}</p>`:''}${q.length?`<div class="detail-text mt" style="font-style:italic;opacity:.85">“${esc(q[0])}”${q.length>1?` <span class="muted">+${q.length-1} iqtibos</span>`:''}</div>`:''}${planTask?`<p class="muted small mt">${icon('calendar')} O‘qish rejasi faol: ${esc(planTask.title)}</p>`:''}<div class="card-footer"><span class="tag">${{reading:'O‘qilyapti',planned:'Rejada',done:'Tugatildi'}[b.status]||'Rejada'}</span><div class="flex">${b.status!=='done'&&b.total>b.current?btn('O‘qish rejasi','book-plan','calendar','small',`data-id="${b.id}"`):''}${btn('O‘qidim','book-log','plus','small',`data-id="${b.id}"`)}</div></div></div>`}).join('')}</div>`:empty('Kitob javoningizni yarating','O‘qishni rejalashtirgan yoki hozir o‘qiyotgan kitobingizni qo‘shing.','book','new:books','Kitob qo‘shish')}`}
function transactionsView(){
 const s=C.monthStats(db,financeMonth),all=db.transactions;
 const monthItemsAll=all.filter(t=>t.date.startsWith(financeMonth));
 let items=financeCat==='all'?monthItemsAll:monthItemsAll.filter(t=>(t.category||'Boshqa')===financeCat);
 items=items.slice().sort((a,b)=>b.date.localeCompare(a.date));
 const balance=all.reduce((a,t)=>a+(t.type==='income'?t.amount:-t.amount),0);
 const bud=C.budgetStatus(db,financeMonth),sav=C.savingsTotal(db);
 const overBudget=bud.monthlyBudget>0&&bud.expense>bud.monthlyBudget;
 const months=C.monthList(financeMonth,6),mstats=months.map(m=>C.monthStats(db,m));
 const maxM=Math.max(1,...mstats.map(x=>Math.max(x.income,x.expense)));
 const monNames=['Yan','Fev','Mar','Apr','May','Iyn','Iyl','Avg','Sen','Okt','Noy','Dek'];
 const catsPresent=[...new Set(monthItemsAll.map(t=>t.category||'Boshqa'))];
 const budRows=Object.entries(bud.byCat).sort((a,b)=>b[1].spent-a[1].spent);
 const expCats=Object.entries(monthItemsAll.filter(t=>t.type==='expense').reduce((a,t)=>(a[t.category||'Boshqa']=(a[t.category||'Boshqa']||0)+t.amount,a),{})).sort((a,b)=>b[1]-a[1]);
 return head('Moliya','Byudjet, jamg‘arma va kirim-chiqim tahlili.',btn('Xarajat','new:transactions','plus','','data-kind="expense"')+btn('Daromad','new:transactions','plus','primary','data-kind="income"')+btn('AI oylik tahlil','finance-review','star')+btn('Byudjet','budget-settings','wallet'),'11 / MOLIYA')+
 `<div class="toolbar"><input type="month" id="finance-month" value="${financeMonth}" aria-label="Hisobot oyi"><div class="spacer"></div>${catsPresent.length?`<div class="segments"><button data-action="finance-cat" data-value="all" class="${financeCat==='all'?'active':''}">Barchasi</button>${catsPresent.map(c=>`<button data-action="finance-cat" data-value="${esc(c)}" class="${financeCat===c?'active':''}">${esc(c)}</button>`).join('')}</div>`:''}</div>`+
 `<div class="grid cols-4 stats">${stat('Shu oy daromad',`<span class="good" style="font-size:24px">${fmtMoney(s.income)}</span>`,'kiritilgan daromadlar','wallet')}${stat('Shu oy xarajat',`<span class="rose" style="font-size:24px">${fmtMoney(s.expense)}</span>`,bud.monthlyBudget?`byudjet: ${fmtMoney(bud.monthlyBudget)}`:'byudjet belgilanmagan','wallet',bud.monthlyBudget?percent(bud.expense,bud.monthlyBudget):null,overBudget?'rose-bar':'')}${stat('Oy qoldig‘i',`<span style="font-size:24px">${fmtMoney(s.income-s.expense)}</span>`,'shu oy kirim − chiqim','chart')}${stat('Jamg‘arma',`<span class="good" style="font-size:24px">${fmtMoney(sav.saved)}</span>`,sav.target?`maqsad: ${fmtMoney(sav.target)}`:'jami yig‘ilgan','target',sav.target?percent(sav.saved,sav.target):null)}</div>`+
 financeAlertsPanel()+
 `<div class="grid cols-2"><div class="panel">${panelHead('Oylik byudjet','budget-settings','Sozlash','settings')}${bud.monthlyBudget||budRows.length?`${bud.monthlyBudget?`<div class="flex between small"><span>Umumiy</span><span class="${overBudget?'rose':'muted'}">${fmtMoney(bud.expense)} / ${fmtMoney(bud.monthlyBudget)}</span></div><div class="progress ${overBudget?'rose-bar':''}"><span style="width:${percent(bud.expense,bud.monthlyBudget)}%"></span></div><p class="muted small mt">${overBudget?`Byudjetdan ${fmtMoney(bud.expense-bud.monthlyBudget)} oshdi.`:`${fmtMoney(Math.max(0,bud.remaining))} qoldi.`}</p>`:''}${budRows.length?`<div class="divider"></div>${budRows.map(([cat,b])=>{const over=b.budget>0&&b.spent>b.budget;return `<div class="mt"><div class="flex between small"><span>${esc(cat)}</span><span class="${over?'rose':'muted'}">${fmtMoney(b.spent)}${b.budget?' / '+fmtMoney(b.budget):''}</span></div>${b.budget?`<div class="progress ${over?'rose-bar':''}"><span style="width:${percent(b.spent,b.budget)}%"></span></div>`:''}</div>`}).join('')}`:''}`:empty('Byudjet belgilanmagan','Oylik va turkum byudjetini belgilab, xarajatni nazorat qiling.','wallet','budget-settings','Byudjetni sozlash')}</div><div class="panel">${panelHead('6 oylik trend')}${all.length?`<div class="chart-bars" style="height:200px">${months.map((m,i)=>`<div class="chart-col"><div class="bars" style="gap:3px"><div class="bar" style="width:12px;height:${percent(mstats[i].income,maxM)}%;background:var(--good,#6fae8e)" title="${m} daromad: ${fmtMoney(mstats[i].income)}"></div><div class="bar" style="width:12px;height:${percent(mstats[i].expense,maxM)}%;background:var(--rose,#bf617a)" title="${m} xarajat: ${fmtMoney(mstats[i].expense)}"></div></div><small>${monNames[Number(m.slice(5,7))-1]}</small></div>`).join('')}</div><div class="flex small muted mt" style="gap:16px;justify-content:center"><span><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--good,#6fae8e)"></span> Daromad</span><span><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--rose,#bf617a)"></span> Xarajat</span></div>`:empty('Ma’lumot yo‘q','Kirim-chiqim kiritganingizda trend ko‘rinadi.','chart')}</div></div>`+
 `<div class="grid dashboard"><div class="panel">${panelHead(`Amaliyotlar${financeCat==='all'?'':' · '+esc(financeCat)}`)}${items.length?`<div class="table-wrap"><table class="finance-table"><thead><tr><th>Nomi / turkum</th><th>Sana</th><th>Summa</th><th></th></tr></thead><tbody>${items.map(t=>`<tr><td>${esc(t.title)}<p class="muted small">${esc(t.category||'Boshqa')}</p></td><td class="muted small">${fmtDate(t.date)}</td><td class="amount ${t.type==='income'?'good':'rose'}">${t.type==='income'?'+':'−'}${fmtMoney(t.amount)}</td><td>${cardActions('transactions',t.id)}</td></tr>`).join('')}</tbody></table></div>`:empty('Yozuv yo‘q','Daromad yoki xarajatni yozib boshlang.','wallet')}</div><div class="panel">${panelHead('Xarajatlar tarkibi')}${expCats.length?expCats.map(([cat,v])=>`<div class="mt"><div class="flex between small"><span>${esc(cat)}</span><span class="muted">${fmtMoney(v)} · ${percent(v,s.expense)}%</span></div><div class="progress rose-bar"><span style="width:${percent(v,s.expense)}%"></span></div></div>`).join(''):empty('Xarajatlar yo‘q','Turkumlar yozuv kiritilganda ko‘rinadi.','chart')}</div></div>`+
 `<div class="grid cols-3"><div class="panel">${panelHead('Jamg‘arma maqsadlari','new:savings','Qo‘shish','plus')}${db.savings.length?db.savings.map(g=>{const p=percent(g.current||0,g.target);return `<div class="mini-goal mt"><div class="flex between"><strong>${esc(g.title)}</strong>${cardActions('savings',g.id)}</div><div class="flex between small muted"><span>${fmtMoney(g.current||0)} / ${fmtMoney(g.target)}</span><span>${p}%</span></div><div class="progress"><span style="width:${p}%"></span></div>${g.date?`<p class="muted small">Muddat: ${fmtDate(g.date)}</p>`:''}<div class="mt">${btn('Hissa qo‘shish','savings-contribute','plus','small',`data-id="${g.id}"`)}</div></div>`}).join(''):empty('Jamg‘arma maqsadi yo‘q','Masalan: safar, texnika yoki zaxira fond.','target','new:savings','Maqsad qo‘shish')}</div><div class="panel">${panelHead('Qarzlar','new:debts','Qo‘shish','plus')}${db.debts.length?db.debts.slice().sort((a,b)=>Number(a.settled)-Number(b.settled)).map(d=>`<div class="mini-row ${d.settled?'done':''}"><div class="grow"><h3 style="${d.settled?'text-decoration:line-through;opacity:.6':''}">${esc(d.title)}</h3><p>${d.direction==='owe'?'Men qarzdorman':'Menga qarzdor'} · ${fmtMoney(d.amount)}${d.date?' · '+fmtDate(d.date):''}</p></div><button class="task-check ${d.settled?'done':''}" data-action="debt-toggle" data-id="${d.id}" aria-label="Qarz holati">${d.settled?icon('check'):''}</button>${cardActions('debts',d.id)}</div>`).join(''):empty('Qarzlar yo‘q','Kim kimga qarzdor — shu yerda kuzating.','users','new:debts','Qarz qo‘shish')}</div><div class="panel">${panelHead('Takrorlanuvchi to‘lovlar','new:recurring','Qo‘shish','plus')}${db.recurring.length?db.recurring.map(r=>{const applied=all.some(t=>t.recurringId===r.id&&t.date.startsWith(financeMonth));return `<div class="mini-row"><div class="grow"><h3>${esc(r.title)}</h3><p>${r.type==='income'?'Daromad':'Xarajat'} · ${fmtMoney(r.amount)} · oyning ${r.dayOfMonth}-kuni</p></div>${applied?'<span class="tag olive-tag">Qo‘shilgan</span>':btn('Shu oyga','recurring-apply','plus','small',`data-id="${r.id}"`)}${cardActions('recurring',r.id)}</div>`}).join(''):empty('Takrorlanuvchi yo‘q','Ijara, obuna, maosh kabi muntazam to‘lovlar.','calendar','new:recurring','Qo‘shish')}</div></div>`;
}
function journalView(){const item=db.journal.find(j=>j.date===selected);const has=d=>db.journal.some(j=>j.date===d&&(j.wins||j.body||j.gratitude||j.tomorrow));let streak=0;for(let i=0;i<3660;i++){const d=C.add(C.day(),-i);if(has(d))streak++;else if(i>0)break;else continue}const total=db.journal.length;let prev=db.journal.slice().sort((a,b)=>b.date.localeCompare(a.date));if(query)prev=prev.filter(j=>((j.wins||'')+' '+(j.body||'')+' '+(j.gratitude||'')+' '+(j.tomorrow||'')).toLowerCase().includes(query.toLowerCase()));return head('Kundalik','Kun ichida bo‘lganlar va ichingizda qolganlar.',dateControl(),'12 / O‘ZINGIZ UCHUN')+`<div class="grid cols-2 stats">${stat('Yozish seriyasi',`${streak} <small>kun</small>`,'ketma-ket yozilgan kunlar','pen')}${stat('Jami sahifalar',total,'saqlangan kundaliklar','book')}</div><div class="grid dashboard"><div class="panel">${panelHead(fmtDate(selected,true))}<form id="journal-form"><div class="form-grid"><div class="field full"><label>Bugun nima yaxshi bo‘ldi?</label><textarea name="wins" placeholder="Kichik yutuq ham yutuq." maxlength="15000">${esc(item?.wins||'')}</textarea></div><div class="field full"><label>Nimalar haqida o‘ylayapsiz?</label><textarea name="body" style="min-height:180px" placeholder="Erkin yozing…" maxlength="50000">${esc(item?.body||'')}</textarea></div><div class="field full"><label>Shukronalik</label><textarea name="gratitude" placeholder="Bugun nima uchun minnatdorsiz?" maxlength="15000">${esc(item?.gratitude||'')}</textarea></div><div class="field full"><label>Ertangi kun uchun bitta niyat</label><input name="tomorrow" value="${esc(item?.tomorrow||'')}" maxlength="500"></div></div><div class="mt flex wrap">${btn('AI qoralama','journal-ai','star','small')}${btn(item?'Yangilash':'Kunni saqlash','journal-save','check','primary','type="submit"')}</div></form></div><div class="panel">${panelHead('Avvalgi sahifalar')}<input id="list-search" value="${esc(query)}" placeholder="Kundaliklardan qidirish" aria-label="Kundalik qidirish" style="margin-bottom:10px">${prev.length?prev.map(j=>`<div class="mini-row"><div class="grow"><button class="section-link" data-action="journal-day" data-date="${j.date}">${fmtDate(j.date,true)}</button><p>${esc((j.wins||j.body||j.gratitude||'Kunlik qayd').slice(0,75))}</p></div>${ib('trash','delete','Kundalikni o‘chirish',`data-type="journal" data-id="${j.id}"`)}</div>`).join(''):empty(query?'Hech narsa topilmadi':'Birinchi sahifangiz',query?'Boshqa so‘z bilan qidiring.':'Saqlangan kundaliklar shu yerda turadi.','pen')}</div></div>`}
function notesView(){const parse=n=>(n.tags||'').split(',').map(t=>t.trim()).filter(Boolean);const allTags=[...new Set(db.notes.flatMap(parse))];let items=db.notes.filter(n=>!query||(n.title+' '+n.body+' '+(n.tags||'')).toLowerCase().includes(query.toLowerCase()));if(noteTag!=='all')items=items.filter(n=>parse(n).includes(noteTag));items=items.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(b.updatedAt||'').localeCompare(a.updatedAt||''));return head('Qaydlar va g‘oyalar','Xayoldagi fikrni yo‘qotib qo‘ymang.',btn('Yangi qayd','new:notes','plus','primary'),'13 / FIKRLAR')+`<div class="toolbar"><input id="list-search" value="${esc(query)}" placeholder="Qaydlar ichidan qidirish" aria-label="Qayd qidirish">${allTags.length?`<div class="spacer"></div><div class="segments"><button data-action="note-tag" data-value="all" class="${noteTag==='all'?'active':''}">Barchasi</button>${allTags.slice(0,8).map(t=>`<button data-action="note-tag" data-value="${esc(t)}" class="${noteTag===t?'active':''}">#${esc(t)}</button>`).join('')}</div>`:''}</div>${items.length?`<div class="grid cols-3">${items.map(n=>{const tags=parse(n);return `<div class="panel ${n.color?'note-color-'+esc(n.color):''}"><div class="card-top"><span class="tag">${esc(n.category||'G‘oya')}</span><div class="flex">${ib('star','note-pin',n.pinned?'Ajratishni bekor qilish':'Ajratib qo‘yish',`data-id="${n.id}" style="color:${n.pinned?'#e7decd':'inherit'}"`)}${cardActions('notes',n.id)}</div></div><h2 class="card-title">${esc(n.title)}</h2><p class="journal-text mt" style="max-height:220px;overflow:auto">${esc(n.body)}</p>${tags.length?`<div class="mt">${tags.map(t=>`<span class="tag-chip">#${esc(t)}</span>`).join('')}</div>`:''}<div class="card-footer"><span>${n.updatedAt?fmtDate(n.updatedAt.slice(0,10)):''}</span>${btn('Ochish','edit','','small',`data-type="notes" data-id="${n.id}"`)}</div></div>`}).join('')}</div>`:empty('Fikrlaringiz uchun bo‘sh joy','G‘oya, ro‘yxat, o‘rgangan narsa yoki oddiy eslatma.','note','new:notes','Qayd qo‘shish')}`}
function contactsView(){const today=C.day();const dueList=db.contacts.filter(c=>{if(c.date&&c.date<=today)return true;if(+c.cadence>0&&c.lastContact&&C.add(c.lastContact,+c.cadence)<=today)return true;return false});const nextBday=c=>{if(!c.birthday)return null;const t=C.date(today),y=t.getFullYear();for(const yy of [y,y+1]){const b=new Date(yy,C.date(c.birthday).getMonth(),C.date(c.birthday).getDate(),12);const diff=Math.ceil((b-t)/86400000);if(diff>=0&&diff<=30)return diff}return null};const bdays=db.contacts.map(c=>({c,d:nextBday(c)})).filter(x=>x.d!==null).sort((a,b)=>a.d-b.d);return head('Yaqinlar va aloqalar','Siz uchun muhim insonlarga vaqt ajrating.',btn('Inson qo‘shish','new:contacts','plus','primary'),'14 / MUNOSABATLAR')+(db.contacts.length?`${(dueList.length||bdays.length)?`<div class="grid cols-2">${dueList.length?`<div class="panel">${panelHead('Bog‘lanish vaqti keldi')}${dueList.map(c=>`<div class="mini-row"><div class="avatar">${esc(c.title.charAt(0).toUpperCase())}</div><div class="grow"><h3>${esc(c.title)}</h3><p>${c.lastContact?'Oxirgi aloqa: '+fmtDate(c.lastContact):'Aloqa qayd etilmagan'}</p></div>${btn('Gaplashdim','contact-log','check','small',`data-id="${c.id}"`)}</div>`).join('')}</div>`:''}${bdays.length?`<div class="panel">${panelHead('Yaqin tug‘ilgan kunlar')}${bdays.map(({c,d})=>`<div class="mini-row"><div class="avatar">${esc(c.title.charAt(0).toUpperCase())}</div><div class="grow"><h3>${esc(c.title)}</h3><p>${fmtDate(c.birthday)} · ${d===0?'bugun!':d+' kundan keyin'}</p></div></div>`).join('')}</div>`:''}</div>`:''}<div class="grid cols-3">${db.contacts.map(c=>`<div class="panel"><div class="card-top"><div class="avatar">${esc(c.title.charAt(0).toUpperCase())}</div>${cardActions('contacts',c.id)}</div><h2 class="card-title">${esc(c.title)}</h2><p class="card-description">${esc(c.relation||'')} ${c.phone?' · '+esc(c.phone):''}</p>${c.birthday?`<p class="card-description">Tug‘ilgan kun: ${fmtDate(c.birthday)}</p>`:''}${+c.cadence>0?`<p class="card-description">Har ${c.cadence} kunda bog‘lanish</p>`:''}<p class="card-description">${esc(c.notes)}</p><div class="card-footer"><span>${c.lastContact?'Oxirgi aloqa: '+fmtDate(c.lastContact):'Aloqa qayd etilmagan'}</span>${btn('Gaplashdim','contact-log','check','small',`data-id="${c.id}"`)}</div>${c.date?`<p class="muted small mt">Keyingi aloqa: ${fmtDate(c.date,true)}</p>`:''}</div>`).join('')}</div>`:empty('Siz uchun muhim insonlar','Oila, do‘stlar va muhim aloqalaringizni qayd eting.','users','new:contacts','Inson qo‘shish'))}
function focusView(){const sessions=db.focusSessions.slice().sort((a,b)=>(b.createdAt||b.date).localeCompare(a.createdAt||a.date)),total=sessions.filter(f=>f.date===C.day()).reduce((s,f)=>s+f.minutes,0);const wk=C.days(C.week(selected),7),dayFocus=d=>db.focusSessions.filter(f=>f.date===d).reduce((s,f)=>s+f.minutes,0);const weekTotal=wk.reduce((s,d)=>s+dayFocus(d),0),maxF=Math.max(1,...wk.map(dayFocus)),avg=sessions.length?Math.round(sessions.reduce((s,f)=>s+f.minutes,0)/sessions.length):0;return head('Fokus','Diqqatni jamlang. Keyin dam olishga ham vaqt ajrating.','','15 / DIQQAT')+`<div class="grid dashboard"><div class="stack">${timerCard(true)}<div class="panel">${panelHead('Haftalik fokus')}<div class="chart-bars" style="height:150px">${wk.map(d=>{const m=dayFocus(d);return `<div class="chart-col"><small>${m||''}</small><div class="bars"><div class="bar" style="width:26px;height:${percent(m,maxF)}%" title="${d}: ${m} daq"></div></div><small>${dow[C.date(d).getDay()]}</small></div>`}).join('')}</div><p class="muted small mt">Shu hafta jami ${Math.round(weekTotal)} daqiqa.</p></div></div><div class="stack"><div class="grid cols-2">${stat('Bugungi fokus',`${Math.round(total)} <small>daq</small>`,`${sessions.filter(f=>f.date===C.day()).length} ta sessiya`,'clock')}${stat('O‘rtacha sessiya',`${avg} <small>daq</small>`,`${sessions.length} ta jami`,'chart')}</div><div class="panel"><h3>Tanaffus ham rejaning bir qismi.</h3><p class="card-description">Taymer tugaganda shu oynada xabar chiqadi. Dastur ochiq bo‘lsa, tizim ruxsatiga qarab bildirishnoma ham keladi.</p></div><div class="panel">${panelHead('Fokus tarixi')}${sessions.length?sessions.slice(0,30).map(f=>`<div class="mini-row">${icon('clock')}<div class="grow"><h3>${esc(f.title||'Fokus sessiyasi')}</h3><p>${fmtDate(f.date)} · ${f.minutes} daqiqa</p></div>${ib('trash','delete','Sessiyani o‘chirish',`data-type="focusSessions" data-id="${f.id}"`)}</div>`).join(''):empty('Hali fokus sessiyasi yo‘q','Taymerni boshlang va birinchi sessiyani yakunlang.','clock')}</div></div></div>`}
function reviewView(){const ds=C.days(C.week(selected),7),stats=ds.map(d=>C.dayStats(db,d)),sum=k=>stats.reduce((s,v)=>s+v[k],0),planned=sum('tasks'),done=sum('done'),habitP=sum('habits'),habitD=sum('habitsDone'),log=ds.filter(d=>C.daily(db,d).sleep>0),sleep=log.length?(log.reduce((s,d)=>s+C.daily(db,d).sleep,0)/log.length).toFixed(1):'—';return head('Haftalik tahlil','Natijalarni ko‘ring va keyingi haftani ongli boshlang.',dateControl(),'16 / ORTGA NAZAR')+`<p class="muted small mb">${fmtDate(ds[0],true)} — ${fmtDate(ds[6],true)} · Bo‘sh kunlar uyqu o‘rtachasiga qo‘shilmaydi.</p><div class="grid cols-4 stats">${stat('Vazifalar',`${done} <small>/ ${planned}</small>`,'shu haftaga belgilangan','tasks',percent(done,planned))}${stat('Fokus',`${Math.round(sum('focus'))} <small>daq</small>`,'saqlangan sessiyalar','clock')}${stat('O‘qish',`${sum('pages')} <small>sahifa</small>`,'qayd etilgan o‘qishlar','book')}${stat('Harakat',`${sum('workouts')} <small>daq</small>`,'bajarilgan mashg‘ulotlar','sport')}</div>${aiWeeklyPanel(ds)}<div class="grid cols-3"><div class="panel">${panelHead('Vazifalar bajarilishi')}<div class="score-circle" style="--p:${percent(done,planned)}%"><div><strong>${percent(done,planned)}%</strong><small>haftalik natija</small></div></div><p class="muted small" style="text-align:center">${done} ta yakunlandi · ${Math.max(0,planned-done)} ta qolgan</p></div><div class="panel">${panelHead('Kunlar bo‘yicha')}<div class="chart-bars">${stats.map((s,i)=>`<div class="chart-col"><small>${s.done}/${s.tasks}</small><div class="bars"><div class="bar" style="height:${percent(s.done,Math.max(1,...stats.map(s=>s.tasks)))}%"></div></div><small>${dow[C.date(ds[i]).getDay()]}</small></div>`).join('')}</div></div><div class="panel">${panelHead('Hayot balansi')}<div class="mini-row">${icon('habit')}<div class="grow"><h3>Odatlar</h3><p>${habitD} / ${habitP} bajarildi</p></div><strong>${percent(habitD,habitP)}%</strong></div><div class="mini-row">${icon('moon')}<div class="grow"><h3>O‘rtacha uyqu</h3><p>${log.length} kun qayd etilgan</p></div><strong>${sleep} s</strong></div><div class="mini-row">${icon('pen')}<div class="grow"><h3>Kundalik</h3><p>haftalik sahifalar</p></div><strong>${db.journal.filter(j=>ds.includes(j.date)).length}</strong></div><div class="mini-row">${icon('wallet')}<div class="grow"><h3>Moliya</h3><p>shu hafta kirim − chiqim</p></div><strong class="${db.transactions.filter(t=>ds.includes(t.date)).reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0)>=0?'good':'rose'}">${fmtMoney(db.transactions.filter(t=>ds.includes(t.date)).reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0))}</strong></div></div></div><div class="panel mt"><h2>Keyingi hafta uchun bir qadam</h2><p class="card-description">Nima yaxshi ishladi? Nimani yengillashtirish kerak? Keyingi haftada eng muhim bitta natija nima?</p><div class="flex mt">${btn('Fikrlarni yozish','new:notes','pen')}${btn('Reja qo‘shish','new:tasks','plus','primary')}</div></div>`}
function settingsView(){return head('Sozlamalar','Shaxsiy makoningizni o‘zingizga moslang.','','18 / LIFE PLANNER')+`<div class="grid cols-2"><div class="panel">${panelHead('Shaxsiy sozlamalar')}<form id="settings-form"><div class="settings-row"><div><h3>Ismingiz</h3><p>Bosh sahifadagi murojaat.</p></div><input name="name" value="${esc(db.settings.name)}" maxlength="50" required></div><div class="settings-row"><div><h3>Suv uchun shaxsiy maqsad</h3><p>Stakan soni, 1 stakan = 250 ml.</p></div><input name="waterGoal" type="number" min="1" max="40" value="${db.settings.waterGoal}" required></div><div class="settings-row"><div><h3>Uyqu uchun shaxsiy maqsad</h3><p>O‘zingiz tanlagan soat.</p></div><input name="sleepGoal" type="number" min="1" max="24" step="0.5" value="${db.settings.sleepGoal}" required></div><div class="settings-row"><div><h3>Fokus davomiyligi</h3><p>Yangi taymer uchun, daqiqa.</p></div><input name="focusMinutes" type="number" min="1" max="180" value="${db.settings.focusMinutes}" required></div><div class="mt">${btn('Saqlash','settings-save','check','primary','type="submit"')}</div></form></div><div class="stack">${window.desktop&&window.desktop.auth?`<div class="panel">${panelHead('Hisob')}<div class="settings-row"><div><h3>${esc(accountUser&&accountUser.name?accountUser.name:'Hisobingiz')}</h3><p>${esc(accountUser&&accountUser.email?accountUser.email:'Serverga ulangan')}</p></div></div><p class="muted small mt" id="sync-line">${esc(syncText())}</p><div class="flex mt">${btn('Sinxronlash','sync-now','refresh')}${btn('Chiqish','logout','logout')}</div></div>`:''}<div class="panel">${panelHead('Zaxira nusxasi')}<p class="card-description">Ma’lumotlar shu qurilmada saqlanadi. Boshqa qurilmaga o‘tishda JSON nusxasini eksport qilib, u yerda tiklang.</p><div class="flex wrap mt">${btn('Eksport','export','download','primary')}${btn('Tiklash','import','upload')}${window.desktop?btn('Avtomatik nusxalar','backups','folder'):''}</div><p class="muted small mt">Tiklash joriy ma’lumotlarni tanlangan nusxa bilan almashtiradi. Mac ilovasi yozishdan oldin soatlik zaxira yaratadi va so‘nggi 60 nusxani saqlaydi.</p></div><div class="panel">${panelHead('Ko‘rinish')}<div class="palette">${['#85CED1','#1F2F4F','#FAFAF7'].map(c=>`<div class="swatch" style="background:${c}" title="${c}"></div>`).join('')}</div><p class="card-description">Aqua · to‘q ko‘k · toza oq — sokin va zamonaviy.</p></div><div class="panel">${panelHead('Qisqa tugmalar')}<div class="settings-row"><span class="small">Qidirish</span><kbd>⌘ K</kbd></div><div class="settings-row"><span class="small">Yangi vazifa</span><kbd>⌘ N</kbd></div><div class="settings-row"><span class="small">Oynani yopish</span><kbd>Esc</kbd></div></div></div></div><div class="footer-note">Life Planner · ${APP_VER} · Internet va obuna talab qilinmaydi.</div>`}
// ===== Rang mavzulari =====
const THEMES={aqua:{name:'Aqua',a:'95,164,172',b:'133,206,209'},violet:{name:'Siyohrang',a:'143,127,214',b:'182,168,244'},emerald:{name:'Zumrad',a:'63,166,126',b:'116,214,172'},amber:{name:'Amber',a:'201,156,80',b:'238,194,122'},rose:{name:'Marjon',a:'191,97,122',b:'233,151,173'}};
function applyTheme(id){const t=THEMES[id]||THEMES.aqua;const r=document.documentElement;r.style.setProperty('--accent-rgb',t.a);r.style.setProperty('--accent-bright-rgb',t.b)}
// ===== Sozlamalar oynasi (Claude uslubidagi modal: chap menyu + kontent) =====
let settingsSec='personal';
function settingsSections(){const loggedIn=!!accountUser;const s=[];s.push(['personal','Shaxsiy sozlamalar','settings']);if(window.desktop&&window.desktop.auth&&loggedIn)s.push(['account','Hisob','user']);
/* AI-BO'LIM ANKORI: boshqa thread 'ai' bo'limini shu yerga qo'shadi */
s.push(['backup','Zaxira nusxasi','download']);s.push(['appearance','Ko‘rinish','star']);s.push(['shortcuts','Qisqa tugmalar','grid']);return s}
function settingsSection(id){switch(id){
case'personal':return `<form id="settings-form"><div class="settings-row"><div><h3>Ismingiz</h3><p>Bosh sahifadagi murojaat.</p></div><input name="name" value="${esc(db.settings.name)}" maxlength="50" required></div><div class="settings-row"><div><h3>Suv uchun shaxsiy maqsad</h3><p>Stakan soni, 1 stakan = 250 ml.</p></div><input name="waterGoal" type="number" min="1" max="40" value="${db.settings.waterGoal}" required></div><div class="settings-row"><div><h3>Uyqu uchun shaxsiy maqsad</h3><p>O‘zingiz tanlagan soat.</p></div><input name="sleepGoal" type="number" min="1" max="24" step="0.5" value="${db.settings.sleepGoal}" required></div><div class="settings-row"><div><h3>Fokus davomiyligi</h3><p>Yangi taymer uchun, daqiqa.</p></div><input name="focusMinutes" type="number" min="1" max="180" value="${db.settings.focusMinutes}" required></div><div class="settings-row"><div><h3>Kunlik kaloriya maqsadi</h3><p>Ovqatlanish bo‘limida ko‘rinadi. 0 — maqsadsiz.</p></div><input name="calorieGoal" type="number" min="0" max="20000" value="${db.settings.calorieGoal||0}"></div><div class="settings-row"><div><h3>Kunlik oqsil maqsadi, g</h3><p>Ixtiyoriy. 0 — maqsadsiz.</p></div><input name="proteinGoal" type="number" min="0" max="2000" value="${db.settings.proteinGoal||0}"></div><div class="settings-row"><div><h3>Yillik o‘qish maqsadi</h3><p>Yil davomida tugatiladigan kitoblar soni.</p></div><input name="readingGoal" type="number" min="0" max="1000" value="${db.settings.readingGoal||0}"></div><div class="mt">${btn('Saqlash','settings-save','check','primary','type="submit"')}</div></form>`;
case'account':return `<div class="settings-row"><div><h3>${esc(accountUser&&accountUser.name?accountUser.name:'Hisobingiz')}</h3><p>${esc(accountUser&&accountUser.email?accountUser.email:'Serverga ulangan')}</p></div></div><p class="muted small mt" id="sync-line">${esc(syncText())}</p><div class="flex mt">${btn('Sinxronlash','sync-now','refresh')}${btn('Chiqish','logout','logout')}</div>`;
case'backup':return `<p class="card-description">Ma’lumotlar shu qurilmada saqlanadi. Boshqa qurilmaga o‘tishda JSON nusxasini eksport qilib, u yerda tiklang.</p><div class="flex wrap mt">${btn('Eksport','export','download','primary')}${btn('Tiklash','import','upload')}${window.desktop?btn('Avtomatik nusxalar','backups','folder'):''}</div><p class="muted small mt">Tiklash joriy ma’lumotlarni tanlangan nusxa bilan almashtiradi. Mac ilovasi yozishdan oldin soatlik zaxira yaratadi va so‘nggi 60 nusxani saqlaydi.</p>`;
case'appearance':{const cur=db.settings.theme&&THEMES[db.settings.theme]?db.settings.theme:'aqua';return `<div class="theme-grid">${Object.entries(THEMES).map(([id,t])=>`<button class="theme-card ${id===cur?'active':''}" data-action="theme-set" data-theme="${id}"><span class="theme-dots"><span class="theme-dot" style="background:rgb(${t.a})"></span><span class="theme-dot small" style="background:rgb(${t.b})"></span></span><b>${t.name}</b></button>`).join('')}</div><p class="card-description">Asosiy urg‘u rangini tanlang — tugmalar, chiziqlar, belgilar va holat ranglari shunga moslanadi. Tanlov saqlanadi.</p>`}
case'shortcuts':return `<div class="settings-row"><span class="small">Qidirish</span><kbd>⌘ K</kbd></div><div class="settings-row"><span class="small">Yangi vazifa</span><kbd>⌘ N</kbd></div><div class="settings-row"><span class="small">Oynani yopish</span><kbd>Esc</kbd></div>`;
}return ''}
function settingsPane(id){const secs=settingsSections();const meta=secs.find(s=>s[0]===id)||secs[0];return `<div class="settings-section-head">${icon(meta[2])}<h2>${meta[1]}</h2></div><div class="settings-section-body">${settingsSection(id)}</div>`}
function openSettingsModal(section){closeModal();lastFocus=document.activeElement;const secs=settingsSections();if(!section||!secs.some(s=>s[0]===section))section=secs.some(s=>s[0]===settingsSec)?settingsSec:secs[0][0];settingsSec=section;$('#modal-root').innerHTML=`<div class="modal-backdrop settings-backdrop"><div class="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div class="modal-head"><h2 id="settings-title">Sozlamalar</h2>${ib('close','modal-close','Yopish')}</div><div class="settings-layout"><nav class="settings-nav" aria-label="Sozlamalar bo‘limlari">${secs.map(([id,t,i])=>`<button class="settings-nav-item ${id===section?'active':''}" data-action="settings-nav" data-section="${id}">${icon(i)}<span>${t}</span></button>`).join('')}<div class="settings-nav-foot">Life Planner · ${APP_VER}</div></nav><div class="settings-content" id="settings-content">${settingsPane(section)}</div></div></div></div>`;;setTimeout(()=>{const m=$('.modal');if(!m)return;const el=$('.settings-content input:not([type=checkbox]),.settings-content textarea,.settings-content button',m);el?.focus()},30)}
function switchSettingsSection(section){const secs=settingsSections();if(!secs.some(s=>s[0]===section))return;settingsSec=section;$$('.settings-nav-item').forEach(b=>b.classList.toggle('active',b.dataset.section===section));const c=$('#settings-content');if(c)c.innerHTML=settingsPane(section);}
const views={today:todayView,tasks:tasksView,calendar:calendarView,logs:logsView,projects:projectsView,goals:goalsView,habits:habitsView,workouts:workoutsView,meals:mealsView,health:healthView,books:booksView,transactions:transactionsView,journal:journalView,notes:notesView,contacts:contactsView,focus:focusView,review:reviewView,settings:settingsView};
function closeModal(){if(modalCleanup)modalCleanup();modalCleanup=null;$('#modal-root').innerHTML='';if(lastFocus?.isConnected)lastFocus.focus();lastFocus=null;if(reloadPending)setTimeout(()=>reloadFromDisk(),50)}
function modal(title,body,footer='',wide=false){closeModal();lastFocus=document.activeElement;$('#modal-root').innerHTML=`<div class="modal-backdrop"><div class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div class="modal-head"><h2 id="dialog-title">${title}</h2>${ib('close','modal-close','Yopish')}</div>${body}${footer?`<div class="modal-footer">${footer}</div>`:''}</div></div>`;setTimeout(()=>{const m=$('.modal');if(!m)return;const el=m.querySelector('input:not([type=checkbox]),textarea')||m.querySelector('button');el?.focus()},30)}
const F=(name,label,type='text',opts={})=>({name,label,type,...opts});
const schemas={
 savings:{title:'jamg‘arma maqsadi',fields:[F('title','Maqsad nomi','text',{full:true,required:true}),F('target','Maqsad summa','money',{min:1,required:true}),F('current','Hozir yig‘ilgan','money',{min:0,default:0}),F('date','Muddat · ixtiyoriy','date'),F('notes','Izoh','textarea',{full:true})]},
 debts:{title:'qarz',fields:[F('title','Kim / nima uchun','text',{full:true,required:true}),F('direction','Yo‘nalish','select',{options:{owe:'Men qarzdorman',owed:'Menga qarzdor'}}),F('amount','Summa','money',{min:1,required:true}),F('date','Muddat · ixtiyoriy','date'),F('notes','Izoh','textarea',{full:true})]},
 recurring:{title:'takroriy to‘lov',fields:[F('title','Nomi','text',{full:true,required:true}),F('type','Amaliyot','select',{options:{expense:'Xarajat',income:'Daromad'}}),F('amount','Summa','money',{min:1,required:true}),F('dayOfMonth','Oyning kuni','number',{min:1,max:31,default:1,required:true}),F('category','Turkum','select',{options:{'Ish':'Ish','Uy va oila':'Uy va oila','Oziq-ovqat':'Oziq-ovqat','Transport':'Transport','Sport':'Sport','Ta’lim':'Ta’lim','Texnika':'Texnika','Dam olish':'Dam olish','__other__':'Boshqa…'},other:true})]},
 tasks:{title:'vazifa',fields:[F('title','Vazifa nomi','text',{full:true,required:true}),F('date','Sana','date'),F('time','Vaqt','time'),F('category','Yo‘nalish','select',{options:cats,default:'personal'}),F('priority','Muhimlik','select',{options:{normal:'Oddiy',high:'Muhim',low:'Keyinroq'}}),F('repeat','Takrorlash','select',{options:{none:'Takrorlanmaydi',daily:'Har kuni',weekdays:'Dushanba–Juma',weekly:'Har hafta'}}),F('until','Takrorlash tugashi · ixtiyoriy','date'),F('projectId','Loyiha','project',{full:true}),F('subtasksText','Ichki qadamlar (har qatorda bittadan)','textarea',{full:true,placeholder:'Reja tuzish\nMaterial yig‘ish\nYakunlash'}),F('notes','Izoh','textarea',{full:true})]},
 projects:{title:'loyiha',fields:[F('title','Loyiha nomi','text',{full:true,required:true}),F('client','Mijoz yoki yo‘nalish'),F('status','Holati','select',{options:{active:'Jarayonda',paused:'To‘xtatilgan',done:'Yakunlangan'}}),F('priority','Muhimlik','select',{options:{normal:'Oddiy',high:'Yuqori',low:'Past'}}),F('date','Yakuniy muddat','date'),F('budget','Byudjet (reja) · ixtiyoriy','money',{min:0}),F('next','Keyingi qadam','text',{full:true,placeholder:'Eng yaqin bajariladigan ish'}),F('notes','Maqsad va tavsif','textarea',{full:true}),F('milestonesText','Bosqichlar (har qatorda bittadan)','textarea',{full:true,placeholder:'Dizayn\nFrontend\nTest'})]},
 goals:{title:'maqsad',fields:[F('title','Maqsad nomi','text',{full:true,required:true}),F('category','Yo‘nalish','select',{options:cats}),F('date','Maqsad muddati','date'),F('target','Maqsad qiymati','number',{min:1,default:1}),F('current','Hozirgi natija','number',{min:0,default:0}),F('unit','O‘lchov birligi','text',{full:true,placeholder:'Masalan: kitob, loyiha, soat'}),F('milestonesText','Yoki qadamlarga ajrating','textarea',{full:true,placeholder:'Har bir qadamni yangi qatordan yozing',hint:'Qadamlar kiritilsa, progress ular asosida hisoblanadi.'}),F('notes','Nega bu maqsad muhim?','textarea',{full:true})]},
 habits:{title:'odat',fields:[F('title','Odat nomi','text',{full:true,required:true}),F('category','Yo‘nalish','select',{options:cats}),F('start','Boshlanish sanasi','date',{required:true}),F('target','Kunlik maqsad','number',{min:1,max:100,default:1,required:true}),F('unit','O‘lchov birligi','text',{default:'marta',placeholder:'marta, stakan, bosqich'}),F('weekdays','Qaysi kunlar?','weekdays',{full:true}),F('notes','Izoh','textarea',{full:true})]},
 workouts:{title:'mashg‘ulot',fields:[F('title','Mashg‘ulot nomi','text',{full:true,required:true}),F('date','Sana','date',{required:true}),F('time','Vaqt','time'),F('kind','Mashg‘ulot turi','select',{options:{'Kuch':'Kuch','Yugurish':'Yugurish','Yurish':'Yurish','Suzish':'Suzish','Velosiped':'Velosiped','Cho‘zilish':'Cho‘zilish','Boshqa':'Boshqa'}}),F('duration','Davomiylik, daqiqa','number',{min:1,max:1440,default:30,required:true}),F('calories','Sarflangan kaloriya · ixtiyoriy','number',{min:0,default:0}),F('exercises','Mashqlar · set / takror / og‘irlik','textarea',{full:true,placeholder:'Masalan:\nBench press 3×10 · 60kg\nSquat 4×8 · 80kg'}),F('notes','Natija yoki izoh','textarea',{full:true}),F('done','Mashg‘ulot bajarildi','checkbox',{full:true})]},
 meals:{title:'taom',fields:[F('title','Taom nomi','text',{full:true,required:true}),F('date','Sana','date',{required:true}),F('time','Vaqt','time'),F('mealType','Ovqatlanish','select',{options:{'Nonushta':'Nonushta','Tushlik':'Tushlik','Kechki ovqat':'Kechki ovqat','Tamaddi':'Tamaddi'}}),F('portion','Porsiya','text',{placeholder:'Masalan: 1 kosa, 200 g'}),F('calories','Energiya, kcal','number',{min:0,default:0}),F('protein','Oqsil, g','number',{min:0,step:0.1,default:0}),F('carbs','Uglevod, g','number',{min:0,step:0.1,default:0}),F('fat','Yog‘, g','number',{min:0,step:0.1,default:0}),F('notes','Izoh yoki tarkib','textarea',{full:true}),F('eaten','Iste’mol qilindi','checkbox',{full:true})]},
 books:{title:'kitob',fields:[F('title','Kitob nomi','text',{full:true,required:true}),F('author','Muallif'),F('status','Holati','select',{options:{reading:'O‘qilyapti',planned:'Rejada',done:'Tugatildi'}}),F('total','Jami sahifa','number',{min:1,default:200,required:true}),F('current','Hozirgi sahifa','number',{min:0,default:0,required:true}),F('rating','Baho (0–5)','number',{min:0,max:5,default:0}),F('quotesText','Iqtiboslar / ta’kidlar (har qatorda bittadan)','textarea',{full:true,placeholder:'Yoqqan jumla yoki fikr...'}),F('notes','Kitobdan fikrlar','textarea',{full:true})]},
 transactions:{title:'moliya yozuvi',fields:[F('title','Nomi','text',{full:true,required:true}),F('type','Amaliyot','select',{options:{expense:'Xarajat',income:'Daromad'}}),F('date','Sana','date',{required:true}),F('amount','Summa, so‘m','money',{min:1,required:true}),F('category','Turkum','select',{options:{'Ish':'Ish','Uy va oila':'Uy va oila','Oziq-ovqat':'Oziq-ovqat','Transport':'Transport','Sport':'Sport','Ta’lim':'Ta’lim','Texnika':'Texnika','Dam olish':'Dam olish','__other__':'Boshqa…'},other:true}),F('projectId','Loyiha · ixtiyoriy','project'),F('notes','Izoh','textarea',{full:true})]},
 notes:{title:'qayd',fields:[F('title','Sarlavha','text',{full:true,required:true}),F('category','Turkum','select',{options:{'G‘oya':'G‘oya','Ish':'Ish','Shaxsiy':'Shaxsiy','O‘rganish':'O‘rganish','Haftalik xulosa':'Haftalik xulosa'},full:true}),F('body','Qayd','textarea',{full:true,rows:12}),F('tags','Teglar · vergul bilan','text',{full:true,placeholder:'ish, g‘oya, loyiha'}),F('color','Rang','select',{options:{'':'Standart','amber':'Sariq','rose':'Marjon','emerald':'Yashil','violet':'Siyohrang','aqua':'Aqua'},full:true}),F('pinned','Ajratib qo‘yish','checkbox',{full:true})]},
 contacts:{title:'inson',fields:[F('title','Ism','text',{full:true,required:true}),F('relation','Aloqangiz','select',{options:{'Oila':'Oila','Do‘st':'Do‘st','Hamkasb':'Hamkasb','Ustoz':'Ustoz','Boshqa':'Boshqa'}}),F('phone','Telefon · ixtiyoriy','tel'),F('birthday','Tug‘ilgan kun · ixtiyoriy','date'),F('date','Keyingi aloqa sanasi','date'),F('lastContact','Oxirgi aloqa','date'),F('cadence','Aloqa davriyligi (kun) · ixtiyoriy','number',{min:0,default:0}),F('notes','Eslab qolmoqchi bo‘lgan narsalar','textarea',{full:true})]}
};
function fieldHTML(f,value){let v=value??f.default??'';if(f.type==='weekdays'){const values=Array.isArray(v)?v:[0,1,2,3,4,5,6];return `<div class="field full"><label>${f.label}</label><div class="weekday-picker">${[1,2,3,4,5,6,0].map(d=>`<label>${dow[d]}<input type="checkbox" name="weekdays" value="${d}" ${values.includes(d)?'checked':''}></label>`).join('')}</div></div>`}if(f.type==='checkbox')return `<div class="field ${f.full?'full':''}"><label class="checkbox-field"><input type="checkbox" name="${f.name}" ${v?'checked':''}>${f.label}</label></div>`;let control;const common=`name="${f.name}" id="field-${f.name}" ${f.required?'required':''}`;if(f.type==='select'||f.type==='project'){const options=f.type==='project'?{'':'Loyihasiz',...Object.fromEntries(db.projects.map(p=>[p.id,p.title]))}:f.options;let sel=v,otherVal='';if(f.other&&v&&!(v in options)){sel='__other__';otherVal=v}control=`<select ${common}>${Object.entries(options).map(([val,label])=>`<option value="${esc(val)}" ${val===sel?'selected':''}>${esc(label)}</option>`).join('')}</select>`;if(f.other)control+=`<input type="text" class="other-input" name="${f.name}__other" id="field-${f.name}-other" value="${esc(otherVal)}" placeholder="O‘z turkumingizni yozing" maxlength="40" ${sel==='__other__'?'':'hidden'}>`}else if(f.type==='textarea')control=`<textarea ${common} rows="${f.rows||3}" placeholder="${esc(f.placeholder||'')}" maxlength="50000">${esc(v)}</textarea>`;else if(f.type==='money')control=`<input type="text" inputmode="numeric" class="money-input" ${common} value="${esc(fmtThousands(v))}" placeholder="0">`;else control=`<input type="${f.type}" ${common} value="${esc(v)}" placeholder="${esc(f.placeholder||'')}" ${f.min!==undefined?`min="${f.min}"`:''} ${f.max!==undefined?`max="${f.max}"`:''} ${f.type==='number'?`step="${f.step||1}"`:'maxlength="500"'}>`;return `<div class="field ${f.full?'full':''}"><label for="field-${f.name}">${f.label}</label>${control}${f.hint?`<p class="hint">${f.hint}</p>`:''}</div>`}
function openEditor(type,id='',defaults={}){const schema=schemas[type];if(!schema)return;const existing=id?db[type].find(r=>r.id===id):null;if(id&&!existing)return;const data={...(!existing&&['tasks','workouts','meals','transactions'].includes(type)?{date:selected}:{}),...(!existing&&type==='habits'?{start:selected}:{}),...defaults,...existing};if(type==='goals'||type==='projects')data.milestonesText=(data.milestones||[]).map(m=>m.title).join('\n');if(type==='tasks')data.subtasksText=(data.subtasks||[]).map(s=>s.title).join('\n');modal((id?'Tahrirlash: ':'Yangi ')+schema.title,`<form id="record-form" data-type="${type}" data-id="${id}"><div class="modal-body"><p class="form-error" id="form-error" hidden></p><div class="form-grid">${schema.fields.map(f=>fieldHTML(f,data[f.name])).join('')}</div></div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Saqlash','record-save','check','primary','type="submit"')}</div></form>`, '',type==='notes');}
function saveRecord(form){const type=form.dataset.type,id=form.dataset.id,schema=schemas[type],existing=id?db[type].find(r=>r.id===id):null;const fd=new FormData(form),r={...existing,id:existing?.id||C.uid(),createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};for(const f of schema.fields){if(f.type==='checkbox')r[f.name]=fd.has(f.name);else if(f.type==='weekdays')r[f.name]=fd.getAll(f.name).map(Number);else if(f.type==='money')r[f.name]=Number(String(fd.get(f.name)||'').replace(/[^\d]/g,''))||0;else if(f.type==='number')r[f.name]=Number(fd.get(f.name)||0);else r[f.name]=String(fd.get(f.name)||'').trim()}for(const f of schema.fields){if(f.other&&r[f.name]==='__other__')r[f.name]=String(fd.get(f.name+'__other')||'').trim()||'Boshqa'}
let error='';if(!r.title)error='Nomini kiriting.';if(type==='tasks'){if(r.repeat!=='none'&&!r.date)error='Takrorlanuvchi vazifa uchun boshlanish sanasi kerak.';if(r.until&&r.until<r.date)error='Tugash sanasi boshlanishdan oldin bo‘la olmaydi.';r.doneDates=r.doneDates||[];const oldS=existing?.subtasks||[];r.subtasks=(r.subtasksText||'').split('\n').map(t=>t.trim()).filter(Boolean).map(title=>({title,done:oldS.find(s=>s.title===title)?.done||false}));delete r.subtasksText;}if(type==='habits'){if(!r.weekdays.length)error='Kamida bitta kunni tanlang.';r.logs=r.logs||{}}if(type==='books'){if(r.current>r.total)error='Hozirgi sahifa jami sahifadan katta bo‘la olmaydi.';r.logs=r.logs||[];if(r.status==='done')r.current=r.total;else if(r.current===r.total)r.status='done';if(r.status==='done'){if(!r.finishedAt)r.finishedAt=C.day()}else r.finishedAt='';if(+r.rating>5)r.rating=5;if(+r.rating<0)r.rating=0}if(type==='goals'){if(r.current>r.target&&!r.milestonesText)error='Natija maqsaddan katta bo‘la olmaydi.';const old=existing?.milestones||[];r.milestones=r.milestonesText.split('\n').map(t=>t.trim()).filter(Boolean).map(title=>({title,done:old.find(m=>m.title===title)?.done||false}));delete r.milestonesText;}if(type==='projects'){const old=existing?.milestones||[];r.milestones=(r.milestonesText||'').split('\n').map(t=>t.trim()).filter(Boolean).map(title=>({title,done:old.find(m=>m.title===title)?.done||false}));delete r.milestonesText;}if(error){$('#form-error').hidden=false;$('#form-error').textContent=error;return}
const candidate={...db,[type]:existing?db[type].map(x=>x.id===id?r:x):[...db[type],r]};try{C.validate(candidate)}catch(e){$('#form-error').hidden=false;$('#form-error').textContent=e.message;return}db=candidate;closeModal();commit('Saqlandi.');}
function confirmDelete(type,id){const item=db[type]?.find(x=>x.id===id);if(!item)return;modal('Yozuvni o‘chirish',`<div class="modal-body"><p class="detail-text">“${esc(item.title||'Fokus sessiyasi')}” o‘chirilsinmi?</p>${type==='projects'?'<p class="muted small mt">Loyihaga bog‘langan vazifalar qoladi, loyiha bog‘lanishi olib tashlanadi.</p>':''}</div>`,btn('Bekor qilish','modal-close')+btn('O‘chirish','delete-confirm','trash','danger',`data-type="${type}" data-id="${id}"`));}
function executeDelete(type,id){const item=db[type].find(x=>x.id===id);const index=db[type].indexOf(item);const linked=type==='projects'?db.tasks.filter(t=>t.projectId===id).map(t=>t.id):[];db[type]=db[type].filter(x=>x.id!==id);if(type==='projects')db.tasks.forEach(t=>{if(t.projectId===id)t.projectId=''});undoAction=()=>{if(!db[type].some(x=>x.id===id))db[type].splice(index,0,item);for(const tid of linked){const t=db.tasks.find(t=>t.id===tid);if(t&&!t.projectId)t.projectId=id}commit('Yozuv qaytarildi.')};closeModal();persist();render();toast('Yozuv o‘chirildi.',true);}
function projectDetail(id){const p=db.projects.find(p=>p.id===id);if(!p)return;const tasks=db.tasks.filter(t=>t.projectId===id);const ms=p.milestones||[];const spent=db.transactions.filter(t=>t.projectId===id&&t.type==='expense').reduce((s,t)=>s+t.amount,0);const over=p.budget>0&&spent>p.budget;modal(esc(p.title),`<div class="modal-body">${p.next?`<p class="detail-text"><strong>Keyingi qadam:</strong> ${esc(p.next)}</p>`:''}<p class="detail-text">${esc(p.notes||'')}</p>${p.budget>0?`<div class="flex between small mt"><span class="muted">Byudjet (reja vs sarf)</span><span class="${over?'rose':'muted'}">${fmtMoney(spent)} / ${fmtMoney(p.budget)}</span></div><div class="progress ${over?'rose-bar':''}"><span style="width:${percent(spent,p.budget)}%"></span></div>`:''}${ms.length?`<h3 class="mt">Bosqichlar · ${ms.filter(m=>m.done).length}/${ms.length}</h3>${ms.map((m,i)=>`<label class="milestone"><input type="checkbox" data-project="${p.id}" data-index="${i}" ${m.done?'checked':''}>${esc(m.title)}</label>`).join('')}`:''}<h3 class="mt">Vazifalar</h3>${tasks.length?tasks.map(t=>taskRow(t,selected,true)).join(''):empty('Hali vazifa yo‘q','Loyihani aniq qadamlarga ajrating.','tasks')}</div>`,btn('Loyihani tahrirlash','edit','pen','',`data-type="projects" data-id="${id}"`)+btn('AI bo‘lib ber','project-breakdown','star','',`data-id="${id}"`)+btn('Vazifa qo‘shish','project-task','plus','primary',`data-id="${id}"`),true)}
function bookPlan(id){const b=db.books.find(b=>b.id===id);if(!b)return;const rem=Math.max(0,(+b.total||0)-(+b.current||0));const sugg=Math.max(1,Math.ceil(rem/14));modal('O‘qish rejasi',`<form id="book-plan-form" data-id="${id}"><div class="modal-body"><p class="muted small mb">${esc(b.title)} · ${rem} sahifa qoldi (${b.current||0} / ${b.total||0})</p><div class="form-grid">${fieldHTML(F('perday','Kuniga necha bet o‘qiysiz?','number',{min:1,max:rem,required:true}),sugg)}${fieldHTML(F('finish','Yoki qachongacha tugatasiz? (ixtiyoriy)','date',{}),'')}</div><p class="muted small">Kunlik betni kiritsangiz, dastur tugatish sanasini o‘zi hisoblaydi. Har kuni Bugun bo‘limida “bugun ~N bet o‘qidingizmi?” eslatmasi chiqadi, o‘qiganingizni belgilasangiz jarayon yangilanadi.</p><p class="form-error" id="form-error" hidden></p></div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Reja tuzish','book-plan-save','check','primary','type="submit"')}</div></form>`)}
function bookLog(id){const b=db.books.find(b=>b.id===id);if(!b)return;modal('O‘qishni qayd etish',`<form id="book-log-form" data-id="${id}"><div class="modal-body"><p class="muted small mb">${esc(b.title)} · ${b.current} / ${b.total} sahifa</p><div class="form-grid">${fieldHTML(F('date','O‘qilgan sana','date',{required:true}),selected)}${fieldHTML(F('pages','Necha sahifa o‘qidingiz?','number',{min:1,max:Math.max(1,b.total-b.current),required:true}),Math.min(10,Math.max(1,b.total-b.current)))}</div><p class="form-error" id="form-error" hidden></p></div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Qayd etish','book-log-save','check','primary','type="submit"')}</div></form>`)}
function goalProgress(id){const g=db.goals.find(g=>g.id===id);if(!g)return;modal('Maqsad natijasi',`<form id="goal-progress-form" data-id="${id}"><div class="modal-body"><p class="muted small mb">${esc(g.title)} · maqsad: ${g.target} ${esc(g.unit)}</p>${fieldHTML(F('current','Hozirgi natija','number',{min:0,max:g.target,required:true}),g.current)}</div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Saqlash','goal-progress-save','check','primary','type="submit"')}</div></form>`)}
function budgetSettings(){const s=db.settings,budgets=s.budgets||{};const base=['Ish','Uy va oila','Oziq-ovqat','Transport','Sport','Ta’lim','Texnika','Dam olish'];const cats=[...new Set([...base,...db.transactions.map(t=>t.category).filter(Boolean),...Object.keys(budgets)])];modal('Byudjetni sozlash',`<form id="budget-form"><div class="modal-body"><p class="muted small mb">Oylik umumiy va turkum byudjetini belgilang. Bo‘sh yoki 0 — byudjetsiz.</p><div class="field full"><label>Umumiy oylik byudjet</label><input type="text" inputmode="numeric" class="money-input" id="budget-monthly" value="${esc(fmtThousands(s.monthlyBudget||0))}" placeholder="0"></div><div class="divider"></div>${cats.map(c=>`<div class="flex between" style="margin:8px 0;align-items:center;gap:12px"><span class="small">${esc(c)}</span><input type="text" inputmode="numeric" class="money-input" data-cat="${esc(c)}" value="${esc(fmtThousands(budgets[c]||0))}" placeholder="0" style="width:170px;text-align:right"></div>`).join('')}</div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Saqlash','budget-save','check','primary','type="submit"')}</div></form>`,'',true)}
function savingsContribute(id){const g=db.savings.find(x=>x.id===id);if(!g)return;modal('Hissa qo‘shish',`<form id="savings-contribute-form" data-id="${id}"><div class="modal-body"><p class="muted small mb">${esc(g.title)} · ${fmtMoney(g.current||0)} / ${fmtMoney(g.target)}</p><div class="field full"><label>Qo‘shiladigan summa</label><input type="text" inputmode="numeric" class="money-input" name="amount" required placeholder="0"></div></div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Qo‘shish','savings-contribute-save','plus','primary','type="submit"')}</div></form>`)}
function dayTemplate(){modal('Kuningiz uchun boshlang‘ich shablon',`<form id="template-form"><div class="modal-body"><p class="muted small mb">${fmtDate(selected,true)} uchun tanlang. Vaqt va nomlarni keyin o‘zgartirasiz. Bir xil shablon qayta qo‘shilmaydi.</p><div class="stack" style="gap:10px">${[['work','09:00','Eng muhim ishga fokus'],['sport','07:00','Ertalabki harakat'],['book','21:00','Kitob o‘qish'],['plan','22:00','Kunni yakunlash va ertangi reja']].map(([v,t,l])=>`<label class="checkbox-field"><input type="checkbox" name="template" value="${v}" checked>${t} · ${l}</label>`).join('')}</div><div class="divider"></div><label class="checkbox-field"><input type="checkbox" name="habits" checked>“Kitob o‘qish” va “Harakat” odatlarini qo‘shish</label><p class="muted small mt">Bu boshlang‘ich reja. O‘zingizning kun tartibingizga moslang.</p></div><div class="modal-footer">${btn('Bekor qilish','modal-close')}${btn('Kunimga qo‘shish','template-save','plus','primary','type="submit"')}</div></form>`)}
function onboard(){modal('Life Planner’ga xush kelibsiz',`<form id="onboard-form"><div class="modal-body"><div class="label">YOUR LIFE. IN ORDER.</div><h1 class="welcome-title">Hayotingiz uchun<br>bitta sokin makon.</h1><p class="onboard-sub">Ishingiz, sog‘lig‘ingiz va shaxsiy rejalaringiz — har biri o‘z joyida. Sizni qanday chaqiraylik?</p><input name="name" value="${esc(db.settings.name)}" required maxlength="50" class="mt" aria-label="Ismingiz"><div class="intro-features"><div>${icon('sun')}Kun va taqvim</div><div>${icon('target')}Ish va maqsadlar</div><div>${icon('heart')}Sport va ovqatlanish</div><div>${icon('book')}Kitoblar va kundalik</div></div><p class="muted small">Ma’lumotlar faqat shu qurilmada saqlanadi. Xohlagan payt zaxira nusxasini olasiz.</p></div><div class="modal-footer">${btn('Boshlash','onboard-save','arrow','primary','type="submit"')}</div></form>`)}
function searchModal(){modal('Qidirish',`<div class="modal-body"><input class="search-input" id="global-search" aria-label="Barcha bo‘limlardan qidirish" placeholder="Vazifa, kitob, qayd yoki bo‘lim…"><div class="search-results" id="search-results"></div><p class="muted small mt">Esc — yopish</p></div>`,'',true);updateSearch('');}
function updateSearch(q){const s=q.toLowerCase().trim(),found=[];for(const [id,p] of Object.entries(pageInfo)){if(!s||p.title.toLowerCase().includes(s))found.push({title:p.title,desc:'Bo‘lim',ico:p.ico,action:'search-nav',attrs:`data-page-target="${id}"`})}if(s){for(const type of ['tasks','projects','goals','habits','workouts','meals','books','transactions','notes','contacts'])for(const x of db[type])if((x.title+' '+(x.notes||'')+' '+(x.body||'')).toLowerCase().includes(s))found.push({title:x.title,desc:pageInfo[type]?.title||'',ico:pageInfo[type]?.ico||'note',action:'search-edit',attrs:`data-type="${type}" data-id="${x.id}"`});for(const j of db.journal)if((j.wins+' '+j.body+' '+j.gratitude).toLowerCase().includes(s))found.push({title:fmtDate(j.date,true),desc:'Kundalik',ico:'pen',action:'search-journal',attrs:`data-date="${j.date}"`})}$('#search-results').innerHTML=found.slice(0,40).map(x=>`<button class="search-result" data-action="${x.action}" ${x.attrs}>${icon(x.ico)}<div>${esc(x.title)}<small>${x.desc}</small></div></button>`).join('')||'<div class="inline-empty">Natija topilmadi.</div>'}
let readOnly=false;
function setDaily(k,v){db.daily[selected]={...C.daily(db,selected),[k]:v};commit()}
function timerSeconds(){return db.focus.running?Math.max(0,Math.ceil((db.focus.endAt-Date.now())/1000)):Math.max(0,Math.round(db.focus.remaining))}
function timerPaint(){const el=$('#timer-display');if(el){const n=timerSeconds();el.textContent=`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`}}
function finishFocus(automatic=false){const f=db.focus,rem=timerSeconds(),minutes=automatic?f.duration:Math.floor((f.duration*60-rem)/60);const id=f.sessionId||C.uid();if(minutes>0&&!db.focusSessions.some(s=>s.id===id))db.focusSessions.push({id,title:f.label||'Fokus sessiyasi',date:automatic&&f.endAt?C.day(new Date(f.endAt)):C.day(),minutes,createdAt:new Date().toISOString()});db.focus={running:false,remaining:db.settings.focusMinutes*60,endAt:null,duration:db.settings.focusMinutes,label:f.label||''};commit(minutes?'Fokus sessiyasi saqlandi.':'Qayd uchun kamida 1 daqiqa kerak.');if(automatic){toast('Fokus vaqti tugadi. Tanaffus qiling.');window.desktop?.notify('Life Planner · Fokus tugadi','Sessiya saqlandi. Tanaffus uchun vaqt ajrating.').catch(()=>{});}}
async function exportBackup(){await saving;if(window.desktop){try{if(await window.desktop.export(db))toast('Zaxira nusxasi saqlandi.')}catch(e){toast(e.message,false,true)}}else{const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Life-Planner-'+C.day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Zaxira nusxasi yuklab olindi.')}}
let pendingImport=null;
async function importBackup(){try{let data;if(window.desktop)data=await window.desktop.import();else data=await new Promise((resolve,reject)=>{const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{const f=input.files[0];if(!f){resolve(null);return}if(f.size>30*1024*1024)throw Error('Fayl 30 MB dan katta.');resolve(JSON.parse(await f.text()))}catch(e){reject(e)}};input.addEventListener('cancel',()=>resolve(null));input.click()});if(!data)return;C.validate(data);pendingImport=data;modal('Zaxiradan tiklash',`<div class="modal-body"><p class="detail-text">Tanlangan nusxada ${data.tasks.length} vazifa, ${data.projects.length} loyiha va ${data.notes.length} qayd bor. Joriy ma’lumotlar ushbu nusxa bilan almashtiriladi.</p><p class="muted small mt">Hozirgi nusxani saqlab qo‘ymoqchi bo‘lsangiz, avval Eksport tugmasidan foydalaning.</p></div>`,btn('Bekor qilish','modal-close')+btn('Avval eksport','export','download')+btn('Tiklash','import-confirm','upload','primary'));}catch(e){toast('Nusxani ochib bo‘lmadi: '+e.message,false,true)}}
async function restoreBackup(){if(!pendingImport)return;const incoming=pendingImport;try{C.validate(incoming);await saving;if(window.desktop)await window.desktop.restore(incoming);else{localStorage.setItem('life-planner-before-import',JSON.stringify(db));localStorage.setItem('life-planner-v1',JSON.stringify(incoming))}db=incoming;readOnly=false;errorMessage='';pendingImport=null;undoAction=null;closeModal();render();toast('Ma’lumotlar tiklandi.')}catch(e){toast('Tiklash amalga oshmadi: '+e.message,false,true)}}
async function action(a,el){const id=el?.dataset?.id,type=el?.dataset?.type,value=el?.dataset?.value;if(a!=='profile-menu')closeProfileMenu();if(a==='profile-menu'){openProfileMenu();return}if(a==='telegram'){openTelegramModal();return}if(a==='telegram-disconnect'){const tg=window.desktop&&window.desktop.telegram;if(tg){try{await tg.disconnect();toast('Telegram bot uzildi.')}catch(e){toast('Uzilmadi: '+e.message,false,true)}await paintTg()}return}if(a==='telegram-ai-clear'){const tg=window.desktop&&window.desktop.telegram;if(tg){try{await tg.setAi('','','');toast('AI o‘chirildi.')}catch(e){toast('O‘chmadi: '+e.message,false,true)}await paintTg()}return}if(a==='update-install'){if(!window.desktop?.installUpdate)return;window.desktop.installUpdate().catch(e=>{if(!/Bekor/.test(e.message||''))toast('O\u2018rnatib bo\u2018lmadi: '+e.message,false,true)});return}if(a==='update-cancel-auto'){window.desktop?.cancelAutoInstall?.().then(()=>toast('O\u2018rnatish keyinga qoldirildi.')).catch(()=>{});return}if(a==='update-download'||a==='update-retry'){window.desktop?.downloadUpdate?.().catch(e=>toast('Yuklab bo\u2018lmadi: '+e.message,false,true));return}if(a==='update-open'){return window.desktop?.openUpdate().then(()=>toast('Yuklab olish sahifasi brauzerda ochildi.')).catch(e=>toast('Ochib bo\u2018lmadi: '+e.message,false,true))}if(a==='update-dismiss'){dismissUpdate();return}
if(a==='sync-now'){if(window.desktop&&window.desktop.syncNow){window.desktop.syncNow();toast('Sinxronlanmoqda…')}return}if(a==='logout'){if(window.desktop&&window.desktop.auth)window.desktop.auth.logout();return}if(a==='open-settings'){openSettingsModal(el?.dataset.section);return}if(a==='settings-nav'){switchSettingsSection(el?.dataset.section);return}if(a==='theme-set'){const id=el?.dataset.theme;if(THEMES[id]){db.settings.theme=id;applyTheme(id);commit('Rang mavzusi o‘zgartirildi.');switchSettingsSection('appearance')}return}if(a.startsWith('nav:')){setPage(a.slice(4));return}if(a.startsWith('new:')){if(el?.dataset.date)selected=el.dataset.date;openEditor(a.slice(4),'',el?.dataset.kind?{type:el.dataset.kind}:{});return}
switch(a){case'modal-close':closeModal();break;case'mobile-nav':$('.sidebar').classList.toggle('open');break;case'edit':openEditor(type,id);break;case'delete':confirmDelete(type,id);break;case'delete-confirm':executeDelete(type,id);break;case'nudge-later':dismissNudge();break;case'log-del':{const item=db.logs.find(x=>x.id===id);if(!item)break;const index=db.logs.indexOf(item);db.logs=db.logs.filter(x=>x.id!==id);undoAction=()=>{if(!db.logs.some(x=>x.id===id))db.logs.splice(index,0,item);commit('Yozuv qaytarildi.')};persist();render();toast('Yozuv o‘chirildi.',true);break}case'undo':if(undoAction){undoAction();undoAction=null;$('#toasts').innerHTML=''}break;
case'select-day':selected=el.dataset.date;render();break;case'day-prev':selected=C.add(selected,-1);render();break;case'day-next':selected=C.add(selected,1);render();break;case'day-today':selected=C.day();render();break;case'journal-day':selected=el.dataset.date;render();break;
case'task-toggle':{const t=db.tasks.find(t=>t.id===id);if(!t)break;const d=el.dataset.date||selected;if(t.repeat&&t.repeat!=='none'&&!C.occurs(t,d))return;C.toggleTask(t,d);popId=id;persist();const project=$('#modal-root .modal');render();if(project&&t.projectId)projectDetail(t.projectId);break}
case'task-filter':taskFilter=value;render();break;case'book-filter':bookFilter=value;render();break;case'project-filter':projectFilter=value;render();break;case'overdue':taskFilter='overdue';setPage('tasks');break;case'finance-cat':financeCat=value;render();break;case'goal-filter':goalFilter=value;render();break;case'note-tag':noteTag=value;render();break;case'cal-filter':calFilter=value;render();break;
case'budget-settings':budgetSettings();break;case'finance-review':financeReview();break;case'journal-ai':journalDraft();break;
case'advice-next':{const s=el.dataset.sec;adviceAi[s]='';adviceIdx[s]=(adviceIdx[s]||0)+1;render();break}
case'advice-ai':sectionAdvice(el.dataset.sec);break;
case'savings-contribute':savingsContribute(id);break;
case'debt-toggle':{const d=db.debts.find(x=>x.id===id);if(d){d.settled=!d.settled;popId=id;commit(d.settled?'Qarz yopildi.':'Qayta ochildi.')}break}
case'recurring-apply':{const r=db.recurring.find(x=>x.id===id);if(r){if(db.transactions.some(t=>t.recurringId===r.id&&t.date.startsWith(financeMonth))){toast('Bu oyga allaqachon qo‘shilgan.');break}const dd=String(Math.min(Math.max(1,r.dayOfMonth||1),28)).padStart(2,'0');db.transactions.push({id:C.uid(),title:r.title,type:r.type,date:financeMonth+'-'+dd,amount:r.amount,category:r.category||'Boshqa',notes:'',recurringId:r.id,createdAt:new Date().toISOString()});commit('Takroriy to‘lov qo‘shildi.')}break}
case'habit-step':{const h=db.habits.find(h=>h.id===id),d=el.dataset.date||selected;if(!h||d>C.day()||!C.scheduled(h,d))break;h.logs=h.logs||{};h.logs[d]=C.habitDone(h,d)?0:(h.logs[d]||0)+1;popId=id;commit();break}
case'workout-toggle':{const w=db.workouts.find(w=>w.id===id);if(w){w.done=!w.done;popId=id;commit()}break}
case'meal-toggle':{const m=db.meals.find(m=>m.id===id);if(m){m.eaten=!m.eaten;popId=id;commit()}break}
case'water-plus':setDaily('water',Math.min(100,(C.daily(db,selected).water||0)+1));break;case'water-minus':setDaily('water',Math.max(0,(C.daily(db,selected).water||0)-1));break;case'water-set':setDaily('water',Number(value));break;
case'mood':{const form=$('#health-form');if(form){if(!form.reportValidity())return;const fd=new FormData(form);db.daily[selected]={...C.daily(db,selected),sleep:Number(fd.get('sleep')||0),weight:Number(fd.get('weight')||0),note:String(fd.get('note')||'')}}setDaily('mood',Number(value));break;}
case'cal-view':calView=value;render();break;case'cal-today':selected=C.day();calendarMonth=selected.slice(0,7);render();break;case'cal-prev':case'cal-next':{const dir=a==='cal-next'?1:-1;if(calView==='week')selected=C.add(selected,7*dir);else{const dt=C.date(calendarMonth+'-01');dt.setMonth(dt.getMonth()+dir);calendarMonth=C.day(dt).slice(0,7)}render();break}
case'cal-day':{selected=el.dataset.date;const events=calendarEvents(selected);modal(fmtDate(selected,true),`<div class="modal-body">${events.length?events.map(e=>`<div class="mini-row">${icon(pageInfo[e.type].ico)}<div class="grow"><h3>${esc(e.title)}</h3><p>${esc(e.time||'Vaqt belgilanmagan')} · ${e.done?'Bajarilgan':'Rejada'}</p></div>${ib('pen','edit','Tahrirlash',`data-type="${e.type}" data-id="${e.id}"`)}</div>`).join(''):empty('Bu kun uchun reja yo‘q','Birinchi rejangizni kiriting.','calendar')}</div>`,btn('Kunni ochish','open-day','sun')+btn('Reja qo‘shish','new:tasks','plus','primary'));break}
case'open-day':closeModal();setPage('today');break;case'project-detail':projectDetail(id);break;case'project-task':openEditor('tasks','',{projectId:id,date:selected,category:'work'});break;case'book-log':bookLog(id);break;case'book-plan':bookPlan(id);break;case'book-quick-log':{const b=db.books.find(b=>b.id===id);if(!b)break;const today=C.day();const t=db.tasks.find(x=>x.bookId===b.id&&x.repeat&&x.repeat!=='none'&&C.occurs(x,today));const rem=Math.max(0,(+b.total||0)-(+b.current||0));if(rem<=0)break;const per=Math.max(1,Math.min(rem,+(t&&t.perDay)||Math.ceil(rem/7)));b.current+=per;b.logs=b.logs||[];b.logs.push({id:C.uid(),date:today,pages:per});b.status=b.current>=(+b.total||0)?'done':'reading';if(b.status==='done'){if(!b.finishedAt)b.finishedAt=today;db.tasks=db.tasks.filter(x=>!(x.bookId===b.id&&x.repeat&&x.repeat!=='none'));}else if(t){t.doneDates=t.doneDates||[];if(!t.doneDates.includes(today))t.doneDates.push(today)}commit(readEncourage(b));break}case'goal-progress':goalProgress(id);break;case'note-pin':{const n=db.notes.find(n=>n.id===id);if(n){n.pinned=!n.pinned;commit()}break}case'contact-log':{const c=db.contacts.find(c=>c.id===id);if(c){c.lastContact=C.day();commit('Bugungi aloqa qayd etildi.')}break}
case'timer-toggle':{if(db.focus.running){db.focus.remaining=timerSeconds();db.focus.running=false;db.focus.endAt=null}else{if(db.focus.remaining<=0)db.focus.remaining=db.settings.focusMinutes*60;db.focus.sessionId=db.focus.sessionId||C.uid();db.focus.running=true;db.focus.endAt=Date.now()+db.focus.remaining*1000}commit();break}
case'timer-reset':modal('Taymerni qayta boshlash',`<div class="modal-body"><p class="detail-text">Joriy tugallanmagan vaqt qayd etilmaydi. Taymer boshidan boshlansinmi?</p></div>`,btn('Bekor qilish','modal-close')+btn('Qayta boshlash','timer-reset-confirm','reset','primary'));break;
case'timer-reset-confirm':db.focus={running:false,remaining:db.settings.focusMinutes*60,endAt:null,duration:db.settings.focusMinutes,label:db.focus.label||''};closeModal();commit();break;case'timer-finish':finishFocus();break;
case'search':searchModal();break;case'search-nav':closeModal();setPage(el.dataset.pageTarget);break;case'search-edit':setPage(type);openEditor(type,id);break;case'search-journal':selected=el.dataset.date;closeModal();setPage('journal');break;
case'day-template':dayTemplate();break;case'goal-breakdown':goalBreakdown(id);break;case'project-breakdown':projectBreakdown(id);break;case'week-review':weeklyReview();break;case'week-review-clear':weekReviewClear();break;case'plan-day':planDay(false);break;case'plan-replan':planDay(true);break;case'plan-toggle':planToggle(id);break;case'plan-report':dayReport();break;case'plan-clear':planClear();break;case'plan-clear-confirm':planClearConfirm();break;case'export':await exportBackup();break;case'import':await importBackup();break;case'import-confirm':await restoreBackup();break;case'backups':window.desktop?.backups().catch(e=>toast(e.message,false,true));break;
}}
let popoverEl=null;
function closeProfileMenu(){if(popoverEl){popoverEl.remove();popoverEl=null;document.removeEventListener('click',onPopoverOutside,true)}}
function onPopoverOutside(e){if(popoverEl&&!popoverEl.contains(e.target)&&!e.target.closest('[data-action="profile-menu"]'))closeProfileMenu()}
function openProfileMenu(){
 if(popoverEl){closeProfileMenu();return}
 const trigger=$('.profile-btn');if(!trigger)return;const r=trigger.getBoundingClientRect();
 const loggedIn=!!accountUser;
 const el=document.createElement('div');el.id='profile-pop';el.className='profile-pop';el.setAttribute('role','menu');
 el.innerHTML=`<div class="pop-head"><div class="avatar">${esc((db.settings.name.charAt(0)||'A').toUpperCase())}</div><div><strong>${esc(db.settings.name||'Shaxsiy makon')}</strong><small>${esc(loggedIn&&accountUser.email?accountUser.email:'Shaxsiy makon')}</small></div></div><div class="pop-sep"></div><button class="pop-item" data-page="settings">${icon('settings')}Sozlamalar</button>${loggedIn?`<button class="pop-item" data-action="telegram">${icon('send')}Telegram bot</button>`:''}<button class="pop-item" data-action="export">${icon('download')}Zaxira eksport</button>${loggedIn?`<div class="pop-sep"></div><button class="pop-item danger" data-action="logout">${icon('logout')}Chiqish</button>`:''}`;
 document.body.append(el);
 el.style.left=Math.max(12,r.left)+'px';el.style.bottom=(window.innerHeight-r.top+8)+'px';el.style.minWidth=Math.max(230,r.width)+'px';
 popoverEl=el;
 setTimeout(()=>document.addEventListener('click',onPopoverOutside,true),0);
}
async function openTelegramModal(){modal('Telegram bot','<div class="modal-body" id="tg-body"><p class="muted">Yuklanmoqda…</p></div>');await paintTg();}
function remBlock(){
 const r=(db.settings&&db.settings.reminders)||{};
 const ck=k=>r[k]!==false?'checked':'';
 const ckOff=k=>r[k]===true?'checked':'';
 const row=(name,label,checked)=>`<label class="flex" style="gap:8px;align-items:center;margin:6px 0;cursor:pointer"><input type="checkbox" name="${name}" ${checked}><span class="small">${label}</span></label>`;
 return `<div class="divider"></div><p><strong>🔔 Aqlli eslatmalar</strong></p><p class="muted small">Bot o‘z vaqtida Telegram orqali turtadi. Vaqtlar — Toshkent bo‘yicha.</p>
 <form id="telegram-reminders-form">
 ${row('enabled','Eslatmalarni yoqish',ck('enabled'))}
 <div style="margin-left:18px">
 ${row('morning','Ertalabki turtki (vazifa, to‘lov, tug‘ilgan kun, kun rejasi)',ck('morning'))}
 ${row('evening','Kechqurungi turtki (bajarilmagan odatlar)',ck('evening'))}
 ${row('report','Kechqurun AI kun hisoboti',ck('report'))}
 ${row('payments','Bugungi to‘lovlar',ck('payments'))}
 ${row('meetings','Vaqtli ishlar / uchrashuvlar',ck('meetings'))}
 ${row('midday','Kunduzgi check-in (“nima ulgurdingiz?”)',ck('midday'))}
 ${row('blocks','Reja bloki boshida turtki (tez-tez ping kerak)',ckOff('blocks'))}
 <div class="flex wrap" style="gap:12px;align-items:center;margin-top:8px"><span class="small">Ertalab</span><input type="time" name="morningTime" value="${esc((r.morningTime)||'08:00')}" style="padding:4px 8px"><span class="small">Kunduzi</span><input type="time" name="middayTime" value="${esc((r.middayTime)||'14:00')}" style="padding:4px 8px"><span class="small">Kechqurun</span><input type="time" name="eveningTime" value="${esc((r.eveningTime)||'21:00')}" style="padding:4px 8px"></div>
 </div>
 <div class="divider"></div>
 ${row('nudge','Ilova ochiq bo‘lsa, vaqti-vaqti bilan “nima qildingiz?” deb so‘rab tursin',ck('nudge'))}
 <p class="muted small" style="margin-left:18px">Har ~3 soatda bir marta kichik, yopiladigan so‘rov chiqadi — darhol Kunlik yozuvga qo‘shasiz.</p>
 <div class="flex mt">${btn('Eslatmalarni saqlash','telegram-reminders-save','check','primary','type="submit"')}</div>
 </form>`;
}
async function paintTg(){
 const body=$('#tg-body');if(!body)return;
 const tg=window.desktop&&window.desktop.telegram;
 if(!tg){body.innerHTML='<p class="muted">Bu funksiya hozircha faqat Mac ilovasida mavjud.</p>';return}
 let st={};try{st=await tg.status()||{}}catch{st={}}
 if(st.connected){
  const prov=st.aiProvider||'claude';
  const provSel=p=>`<select name="provider" id="tg-ai-prov" style="width:100%;padding:8px 10px;margin-bottom:8px">${Object.keys(TG_AI_LABELS).map(k=>`<option value="${k}" ${k===p?'selected':''}>${TG_AI_LABELS[k]}</option>`).join('')}</select>`;
  const aiBlock=st.aiConnected
   ?`<p>AI yordamchi ulangan <strong>✓</strong> <span class="muted small">(${esc(TG_AI_LABELS[prov]||prov)} · ${esc(st.aiModel||'')})</span></p><p class="muted small">Botga oddiy gapiring yoki ovozli xabar yuboring: «erta turdim», «3 stakan suv ichdim», «ertaga onamga qo‘ng‘iroq».${prov==='claude'?' <br>Eslatma: ovozli xabar uchun Gemini yoki OpenAI tanlang.':' Ovozni ham tushunadi.'}</p><form id="telegram-ai-form"><p class="form-error" id="ai-error" hidden></p>${provSel(prov)}<input name="apiKey" type="password" id="tg-ai-key" placeholder="Kalitni almashtirish (ixtiyoriy)…" autocomplete="off" spellcheck="false"><input name="model" id="tg-ai-model" placeholder="Model" value="${esc(st.aiModel||'')}" autocomplete="off" spellcheck="false" style="margin-top:8px"><div class="flex mt">${btn('Saqlash','telegram-ai-save','check','primary','type="submit"')}${btn('AI ni o‘chirish','telegram-ai-clear','close','danger')}</div></form>`
   :`<p class="muted small">Bot sizni oddiy gapda va <b>ovozli xabar</b>da ham tushunsin. AI provayderini tanlang va o‘z API kalitingizni kiriting. Kalit serverda saqlanadi, har bir xabarda sizning hisobingizdan foydalanadi. Ovoz uchun Gemini yoki OpenAI tavsiya etiladi.</p><form id="telegram-ai-form"><p class="form-error" id="ai-error" hidden></p>${provSel('claude')}<input name="apiKey" type="password" id="tg-ai-key" placeholder="${TG_AI_KEYHINT.claude}" autocomplete="off" spellcheck="false" required><input name="model" id="tg-ai-model" placeholder="Model" value="${TG_AI_DEFAULTS.claude}" autocomplete="off" spellcheck="false" style="margin-top:8px"><div class="flex mt">${btn('AI ni ulash','telegram-ai-save','send','primary','type="submit"')}</div></form>`;
  body.innerHTML=`<p>Botingiz ulangan: <strong>@${esc(st.username||'')}</strong></p><p class="muted small mt">Telegram’da botingizga <b>/start</b> yozing. Buyruqlar: <b>bugun</b>, <b>+ Matn</b>, <b>bajar 1</b>, <b>hafta</b>.${st.active?'':' <br>(Hali botga hech kim yozmagan.)'}</p><div class="divider"></div>${aiBlock}${remBlock()}<div class="divider"></div><div class="flex mt">${btn('Botni uzish','telegram-disconnect','close','danger')}</div>`;
 }else{
  body.innerHTML=`<p class="muted small">Har kim o‘zining shaxsiy Telegram botini ulashi mumkin. Bot rejalaringizni Telegram orqali boshqaradi — Mac ochiq bo‘lmasa ham ishlaydi.</p><ol class="tg-steps"><li>Telegram’da <b>@BotFather</b> ga <b>/newbot</b> yozib, bot yarating.</li><li>U bergan <b>tokenni</b> nusxalang.</li><li>Tokenni shu yerga joylab, <b>Ulash</b> bosing.</li></ol><form id="telegram-form"><p class="form-error" id="form-error" hidden></p><input name="botToken" placeholder="123456789:ABCdef..." autocomplete="off" spellcheck="false" required><div class="flex mt">${btn('Ulash','telegram-connect','send','primary','type="submit"')}</div></form>`;
 }
}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='tg-ai-prov'){const p=e.target.value,m=$('#tg-ai-model'),k=$('#tg-ai-key');if(m)m.value=TG_AI_DEFAULTS[p]||'';if(k)k.placeholder=TG_AI_KEYHINT[p]||'';}});
const submitActions=new Set(['record-save','book-log-save','book-plan-save','goal-progress-save','template-save','onboard-save','health-save','journal-save','settings-save','focus-config','telegram-connect','telegram-ai-save','budget-save','savings-contribute-save']);
document.addEventListener('click',e=>{if(e.target.classList.contains('settings-backdrop')){closeModal();return}const navEl=e.target.closest('[data-page]');if(navEl){setPage(navEl.dataset.page);return}const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action;if(submitActions.has(a))return;e.preventDefault();Promise.resolve(action(a,el)).catch(err=>toast('Amal bajarilmadi: '+err.message,false,true))});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')){const el=e.target.closest&&e.target.closest('[data-action][role="button"]');if(el&&el===e.target){e.preventDefault();el.click()}}});
document.addEventListener('submit',async e=>{e.preventDefault();const form=e.target;if(!form.reportValidity())return;const fd=new FormData(form);switch(form.id){
case'telegram-form':{const token=String(fd.get('botToken')||'').trim();const tg=window.desktop&&window.desktop.telegram;const err=$('#form-error'),bt=form.querySelector('[data-action="telegram-connect"]');if(!tg){if(err){err.hidden=false;err.textContent='Bu funksiya faqat Mac ilovasida ishlaydi.'}return}if(bt)bt.disabled=true;try{const r=await tg.connect(token);if(r&&r.ok){toast('Telegram bot ulandi: @'+(r.username||''));await paintTg()}else{if(err){err.hidden=false;err.textContent=(r&&r.error)||'Ulanmadi. Tokenni tekshiring.'}if(bt)bt.disabled=false}}catch(ex){if(err){err.hidden=false;err.textContent=ex.message}if(bt)bt.disabled=false}break}
case'telegram-reminders-form':{const hm=x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x);let mt=String(fd.get('morningTime')||'08:00'),et=String(fd.get('eveningTime')||'21:00'),mdt=String(fd.get('middayTime')||'14:00');if(!hm(mt))mt='08:00';if(!hm(et))et='21:00';if(!hm(mdt))mdt='14:00';const prevH=(db.settings.reminders&&db.settings.reminders.nudgeHours)||3;const nr={enabled:fd.has('enabled'),morning:fd.has('morning'),evening:fd.has('evening'),habits:fd.has('evening'),payments:fd.has('payments'),meetings:fd.has('meetings'),report:fd.has('report'),blocks:fd.has('blocks'),midday:fd.has('midday'),nudge:fd.has('nudge'),nudgeHours:prevH,morningTime:mt,eveningTime:et,middayTime:mdt};db.settings={...db.settings,reminders:nr};persist();toast(nr.enabled?'Eslatmalar saqlandi.':'Eslatmalar o‘chirildi.');await paintTg();break}
case'telegram-ai-form':{const apiKey=String(fd.get('apiKey')||'').trim();const model=String(fd.get('model')||'').trim();const provider=String(fd.get('provider')||'claude').trim();const tg=window.desktop&&window.desktop.telegram;const err=$('#ai-error'),bt=form.querySelector('[data-action="telegram-ai-save"]');if(!tg){if(err){err.hidden=false;err.textContent='Bu funksiya faqat Mac ilovasida ishlaydi.'}return}if(bt)bt.disabled=true;try{const r=await tg.setAi(apiKey,model,provider);if(r&&r.ok){toast(r.aiConnected?'AI yordamchi ulandi: '+(TG_AI_LABELS[r.aiProvider]||r.aiProvider||''):'AI o‘chirildi.');await paintTg()}else{if(err){err.hidden=false;err.textContent=(r&&r.error)||'Saqlanmadi.'}if(bt)bt.disabled=false}}catch(ex){if(err){err.hidden=false;err.textContent=ex.message}if(bt)bt.disabled=false}break}
case'record-form':saveRecord(form);break;
case'quick-task':{const title=String(fd.get('title')||'').trim();if(!title)return;db.tasks.push({id:C.uid(),title,date:selected,time:'',category:'personal',priority:'normal',repeat:'none',done:false,doneDates:[],createdAt:new Date().toISOString()});commit();$('#quick-task input')?.focus();break}
case'nudge-form':{const title=String(fd.get('title')||'').trim();if(!title){dismissNudge();break}db.logs.push({id:C.uid(),title:title.slice(0,500),time:nowHM(),date:C.day(),createdAt:new Date().toISOString()});try{localStorage.setItem('lp-nudge-ts',String(Date.now()))}catch{}document.getElementById('nudge-card')?.remove();commit('Kunlik yozuvga qo‘shildi.');break}
case'log-add':{const title=String(fd.get('title')||'').trim();if(!title)return;let time=String(fd.get('time')||'').trim();if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))time=nowHM();db.logs.push({id:C.uid(),title:title.slice(0,500),time,date:C.day(),createdAt:new Date().toISOString()});commit('Yozuv qo‘shildi.');const inp=$('#log-add input[name="title"]');if(inp){inp.value='';inp.focus()}const tm=$('#log-add input[name="time"]');if(tm)tm.value=nowHM();break}
case'health-form':{const wk=String(fd.get('wake')||'').trim();db.daily[selected]={...C.daily(db,selected),sleep:Number(fd.get('sleep')||0),weight:Number(fd.get('weight')||0),note:String(fd.get('note')||'').trim(),wake:/^([01]\d|2[0-3]):[0-5]\d$/.test(wk)?wk:''};commit('Holat saqlandi.');break}
case'journal-form':{const old=db.journal.find(j=>j.date===selected);const entry={id:old?.id||C.uid(),title:fmtDate(selected,true),date:selected,wins:String(fd.get('wins')||'').trim(),body:String(fd.get('body')||'').trim(),gratitude:String(fd.get('gratitude')||'').trim(),tomorrow:String(fd.get('tomorrow')||'').trim(),updatedAt:new Date().toISOString()};if(!entry.wins&&!entry.body&&!entry.gratitude&&!entry.tomorrow){toast('Kamida bitta fikr yozing.');return}if(old)db.journal=db.journal.map(j=>j.id===old.id?entry:j);else db.journal.push(entry);commit('Kundalik saqlandi.');break}
case'settings-form':db.settings={...db.settings,name:String(fd.get('name')).trim()||'Abdulloh',waterGoal:Number(fd.get('waterGoal')),sleepGoal:Number(fd.get('sleepGoal')),focusMinutes:Number(fd.get('focusMinutes')),calorieGoal:fd.has('calorieGoal')?Number(fd.get('calorieGoal')||0):(db.settings.calorieGoal||0),proteinGoal:fd.has('proteinGoal')?Number(fd.get('proteinGoal')||0):(db.settings.proteinGoal||0),readingGoal:fd.has('readingGoal')?Number(fd.get('readingGoal')||0):(db.settings.readingGoal||0)};commit('Sozlamalar saqlandi.');break;
case'focus-config':if(db.focus.running||db.focus.sessionId){toast('Avval joriy sessiyani yakunlang yoki taymerni tiklang.');return}db.focus={running:false,duration:Number(fd.get('minutes')),remaining:Number(fd.get('minutes'))*60,endAt:null,label:String(fd.get('label')||'').trim()};commit('Taymer sozlandi.');break;
case'book-log-form':{const b=db.books.find(b=>b.id===form.dataset.id),pages=Number(fd.get('pages')),d=String(fd.get('date'));if(!b)return;if(d>C.day()||b.current+pages>b.total){$('#form-error').hidden=false;$('#form-error').textContent=d>C.day()?'Kelajakdagi o‘qishni hozir qayd etib bo‘lmaydi.':'Jami sahifalar sonidan oshib ketmoqda.';return}b.current+=pages;b.logs.push({id:C.uid(),date:d,pages});b.status=b.current===b.total?'done':'reading';if(b.status==='done'){if(!b.finishedAt)b.finishedAt=C.day();db.tasks=db.tasks.filter(x=>!(x.bookId===b.id&&x.repeat&&x.repeat!=='none'));}closeModal();commit('O‘qilgan sahifalar qayd etildi.');break}
case'book-plan-form':{const b=db.books.find(b=>b.id===form.dataset.id);if(!b)return;const today=C.day(),rem=Math.max(0,(+b.total||0)-(+b.current||0));if(rem<=0){$('#form-error').hidden=false;$('#form-error').textContent='Bu kitob allaqachon tugatilgan.';return}let perDay=Math.floor(Number(fd.get('perday'))||0);const finishIn=String(fd.get('finish')||'');let finish;if(perDay>=1){if(perDay>rem)perDay=rem;finish=C.add(today,Math.max(0,Math.ceil(rem/perDay)-1))}else if(C.validDate(finishIn)&&finishIn>=today){const days=Math.round((C.date(finishIn)-C.date(today))/86400000)+1;perDay=Math.max(1,Math.ceil(rem/days));finish=finishIn}else{$('#form-error').hidden=false;$('#form-error').textContent='Kuniga necha bet o‘qishni yoki tugatish sanasini kiriting.';return}const clone=JSON.parse(JSON.stringify(db));clone.tasks=clone.tasks.filter(t=>!(t.bookId===b.id&&t.repeat&&t.repeat!=='none'));clone.tasks.push({id:C.uid(),title:`O‘qish: ${b.title} (~${perDay} bet/kun)`.slice(0,500),date:today,repeat:'daily',until:finish,done:false,doneDates:[],bookId:b.id,perDay,category:'personal'});try{C.validate(clone)}catch(e){$('#form-error').hidden=false;$('#form-error').textContent=e.message;return}db=clone;closeModal();commit(`O‘qish rejasi tuzildi: kuniga ~${perDay} bet, ${fmtDate(finish)} gacha.`);break}
case'goal-progress-form':{const g=db.goals.find(g=>g.id===form.dataset.id);if(g){g.current=Number(fd.get('current'));closeModal();commit('Natija yangilandi.')}break}
case'template-form':{const values=fd.getAll('template');const templates={work:['Eng muhim ishga fokus','09:00','work'],book:['Kitob o‘qish','21:00','learning'],plan:['Kunni yakunlash va ertangi reja','22:00','personal']};for(const v of values){if(v==='sport'){if(!db.workouts.some(w=>w.date===selected&&w.templateKey==='morning'))db.workouts.push({id:C.uid(),title:'Ertalabki harakat',date:selected,time:'07:00',kind:'Yurish',duration:20,exercises:'',notes:'Shaxsiy rejangizga moslang.',done:false,templateKey:'morning'})}else{const [title,time,category]=templates[v];if(!db.tasks.some(t=>t.date===selected&&t.templateKey===v))db.tasks.push({id:C.uid(),title,time,category,date:selected,repeat:'none',priority:v==='work'?'high':'normal',done:false,doneDates:[],templateKey:v})}}if(fd.has('habits'))for(const [title,category]of [['Kitob o‘qish','learning'],['Harakat','health']])if(!db.habits.some(h=>h.title===title))db.habits.push({id:C.uid(),title,category,target:1,unit:'marta',start:selected,weekdays:[0,1,2,3,4,5,6],logs:{}});closeModal();commit('Tanlangan reja kuningizga qo‘shildi.');break}
case'onboard-form':db.settings.name=String(fd.get('name')).trim()||'Abdulloh';db.settings.onboarded=true;closeModal();commit();break;
case'budget-form':{const monthly=Number(String($('#budget-monthly')?.value||'').replace(/[^\d]/g,''))||0;const budgets={};$$('#budget-form [data-cat]').forEach(inp=>{const v=Number(String(inp.value||'').replace(/[^\d]/g,''))||0;if(v>0)budgets[inp.dataset.cat]=v});db.settings={...db.settings,monthlyBudget:monthly,budgets};closeModal();commit('Byudjet saqlandi.');break}
case'savings-contribute-form':{const g=db.savings.find(x=>x.id===form.dataset.id);if(g){const add=Number(String(fd.get('amount')||'').replace(/[^\d]/g,''))||0;if(add<=0){toast('Summani kiriting.');return}g.current=(Number(g.current)||0)+add;closeModal();commit('Jamg‘armaga qo‘shildi.')}break}
}});
document.addEventListener('change',e=>{const el=e.target;if(el.tagName==='SELECT'&&el.parentElement){const other=el.parentElement.querySelector('.other-input');if(other){other.hidden=el.value!=='__other__';if(!other.hidden)other.focus()}}if(el.classList.contains('date-control')){if(C.validDate(el.value)){selected=el.value;render()}}if(el.id==='finance-month'&&/^\d{4}-\d{2}$/.test(el.value)){financeMonth=el.value;render()}if(el.dataset.goal){const g=db.goals.find(g=>g.id===el.dataset.goal);if(g?.milestones?.[Number(el.dataset.index)]){g.milestones[Number(el.dataset.index)].done=el.checked;commit()}}if(el.dataset.project){const p=db.projects.find(p=>p.id===el.dataset.project);if(p?.milestones?.[Number(el.dataset.index)]){p.milestones[Number(el.dataset.index)].done=el.checked;commit()}}if(el.dataset.subtask){const t=db.tasks.find(x=>x.id===el.dataset.subtask);if(t?.subtasks?.[Number(el.dataset.index)]){t.subtasks[Number(el.dataset.index)].done=el.checked;commit()}}});
document.addEventListener('input',e=>{if(e.target.classList.contains('money-input')){const el=e.target,before=el.value.slice(0,el.selectionStart).replace(/[^\d]/g,'').length,f=fmtThousands(el.value);el.value=f;let pos=0,seen=0;while(pos<f.length&&seen<before){if(/\d/.test(f[pos]))seen++;pos++}el.setSelectionRange(pos,pos);return}if(e.target.id==='global-search')updateSearch(e.target.value);if(e.target.id==='list-search'){const pos=e.target.selectionStart;query=e.target.value;render();const input=$('#list-search');input?.focus();input?.setSelectionRange(pos,pos)}});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchModal()}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='n'){e.preventDefault();openEditor('tasks')}if(e.key==='Escape'){closeModal();closeProfileMenu()}if(e.key==='Enter'&&e.target.matches('.calendar-day')){e.preventDefault();action('cal-day',e.target)}if(e.key==='Tab'&&$('.modal')){const items=$$('button:not([disabled]),input:not([disabled]),textarea,select,[tabindex="0"]',$('.modal'));const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}});
async function init(){if(window.desktop&&window.desktop.auth){try{const s=await window.desktop.auth.status();accountUser=s&&s.user||null}catch{}}if(window.desktop&&window.desktop.onSyncStatus){try{syncInfo=await window.desktop.syncStatus()}catch{}window.desktop.onSyncStatus(s=>{syncInfo=s;updateSyncLine()})}try{if(window.desktop){const result=await window.desktop.load();if(result.error)throw Error(result.error);db=C.validate(result.data)}else{const stored=localStorage.getItem('life-planner-v1');if(stored)db=C.validate(JSON.parse(stored))}}catch(e){readOnly=true;errorMessage='Saqlangan ma’lumotni ochib bo‘lmadi. Sozlamalardan zaxirangizni tiklang. '+e.message;db=C.blank();db.settings.onboarded=true}applyTheme(db.settings&&db.settings.theme);render();if(!db.settings.onboarded)onboard();if(db.focus.running&&timerSeconds()<=0&&!readOnly)finishFocus(true);setInterval(()=>{timerPaint();if(db.focus.running&&timerSeconds()<=0&&!readOnly)finishFocus(true)},1000);setTimeout(maybeNudge,45000);setInterval(maybeNudge,120000);
if(window.desktop?.onExternalChange)window.desktop.onExternalChange(()=>reloadFromDisk());
 if(window.desktop?.onMigrated)window.desktop.onMigrated(from=>toast(`Ma\u2019lumotlaringiz \u201c${from}\u201d dan ko\u2018chirildi.`));
 if(window.desktop?.onUpdateAvailable){window.desktop.onUpdateAvailable(info=>showUpdate(info));window.desktop.updateState?.().then(i=>i&&showUpdate(i)).catch(()=>{})}
 if(window.desktop?.onUpdatePhase){window.desktop.onUpdatePhase(p=>{updatePhase=p;paintUpdateBar()});window.desktop.updatePhase?.().then(p=>{if(p){updatePhase=p;paintUpdateBar()}}).catch(()=>{})}}

/* --- Yangilanish ogohlantirishi ---
   Tarmoqni asosiy jarayon kuzatadi; bu yer faqat xabarni ko'rsatadi. */
let updateInfo=null,updatePhase=null,updCountdownTimer=null,_dlMeter={t:0,r:0,bps:0};
function updResetMeter(received){_dlMeter={t:Date.now(),r:+received||0,bps:0}}
function updMB(b){b=+b||0;return (b/1048576).toFixed(b>=10485760?0:1)}
function updMeta(received,total){
 received=+received||0;total=+total||0;const now=Date.now();
 if(received>0&&_dlMeter.t&&received>=_dlMeter.r){const dt=(now-_dlMeter.t)/1000;if(dt>=0.5){const inst=(received-_dlMeter.r)/dt;_dlMeter={t:now,r:received,bps:_dlMeter.bps>0?_dlMeter.bps*0.65+inst*0.35:inst}}}
 else if(received<_dlMeter.r){_dlMeter={t:now,r:received,bps:0}}
 const bps=_dlMeter.bps,parts=[];
 if(total>0)parts.push(`${updMB(received)} / ${updMB(total)} MB`);
 else if(received>0)parts.push(`${updMB(received)} MB`);
 if(bps>0){
  parts.push(`${(bps/1048576).toFixed(bps>=10485760?0:1)} MB/s`);
  if(total>0&&received<total){const rem=(total-received)/bps;parts.push(rem>=90?`~${Math.ceil(rem/60)} daqiqa qoldi`:`~${Math.max(1,Math.ceil(rem))} soniya qoldi`)}
 }
 return parts.join(' · ');
}
function ensureUpdCountdown(){if(updCountdownTimer)return;updCountdownTimer=setInterval(()=>{const ph=updatePhase;if(ph&&ph.phase==='ready'&&ph.autoInstallAt)paintUpdateBar();else stopUpdCountdown()},1000)}
function stopUpdCountdown(){if(updCountdownTimer){clearInterval(updCountdownTimer);updCountdownTimer=null}}
function showUpdate(info){
 if(!info||!info.version)return;
 if(!info.required&&localStorage.getItem('life-planner-skip-version')===info.version)return;
 updateInfo=info;
 paintUpdateBar();
}
function dismissUpdate(){
 if(updateInfo&&!updateInfo.required)localStorage.setItem('life-planner-skip-version',updateInfo.version);
 updateInfo=null;
 paintUpdateBar();
}
function paintUpdateBar(){
 const host=$('#update-bar');
 if(!host)return;
 if(!updateInfo){stopUpdCountdown();host.dataset.sig='';host.innerHTML='';return}
 const i=updateInfo,ph=updatePhase||{phase:'idle'};
 // Faqat Mac ilovasi o'zini yangilay oladi; web yoki boshqa holatda saytga yo'naltiramiz.
 const self=!!(window.desktop&&window.desktop.installUpdate);
 // Imzo bir xil bo'lsa (masalan yuklash % yoki sanoq har 300ms yangilansa) butun barni
 // qayta chizmaymiz — faqat o'zgaruvchan qismlarni joyida yangilaymiz. Shunda miltillamaydi
 // va progress chizig'i CSS transition bilan silliq siljiydi.
 const sig=[self?'s':'w',ph.phase,i.version,i.required?'r':'',(self&&ph.phase==='ready'&&ph.autoInstallAt)?'a':''].join('|');
 if(host.dataset.sig===sig&&host.firstChild){
  if(self&&ph.phase==='downloading'){
   const pct=Math.max(0,Math.min(100,Math.round((ph.progress||0)*100)));
   const span=host.querySelector('.update-prog span');if(span)span.style.width=pct+'%';
   const pc=host.querySelector('.update-pct');if(pc)pc.textContent=pct+'%';
   const mt=host.querySelector('.update-meta');if(mt){const m=updMeta(ph.received,ph.total);mt.textContent=m?'· '+m:''}
   return;
  }
  if(self&&ph.phase==='ready'&&ph.autoInstallAt){
   const secs=Math.max(0,Math.ceil((ph.autoInstallAt-Date.now())/1000));
   const cd=host.querySelector('.update-cd');if(cd)cd.textContent=secs;
   return;
  }
  return;
 }
 host.dataset.sig=sig;
 let right,line,prog='';
 // Desktop ilovada avtomatik yuklash yonida "o'zim yuklab olaman" tugmasi:
 // bosilganda .pkg havolasi brauzerda ochiladi (saytdagi yuklab-olish bilan bir xil),
 // foydalanuvchi o'zi o'rnatadi. Avtomatik yuklash davom etayotgan bo'lsa to'xtaydi.
 const manualBtn=self?' '+btn('O‘zim yuklab olaman','update-open','upload','small'):'';
 if(!self){
  stopUpdCountdown();
  right=btn('Yuklab olish','update-open','upload','primary small');
  line=i.notes?esc(String(i.notes).slice(0,160)):('Hozirgi versiya: '+esc(i.currentVersion||''));
 }else if(ph.phase==='downloading'){
  stopUpdCountdown();
  updResetMeter(ph.received);
  const pct=Math.max(0,Math.min(100,Math.round((ph.progress||0)*100)));
  const meta=updMeta(ph.received,ph.total);
  right=btn('Yuklab olinmoqda…','update-busy','','primary small','disabled')+manualBtn;
  line='Yangilanish fon rejimida yuklab olinmoqda. <span class="update-pct">'+pct+'%</span> <span class="update-meta">'+(meta?'· '+meta:'')+'</span>';
  prog=`<div class="update-prog"><span style="width:${pct}%"></span></div>`;
 }else if(ph.phase==='ready'){
  if(ph.autoInstallAt){
   const secs=Math.max(0,Math.ceil((ph.autoInstallAt-Date.now())/1000));
   right=btn('Hozir o‘rnatish','update-install','check','primary small')+' '+btn('Keyinroq','update-cancel-auto','','small')+manualBtn;
   line=`Yangilanish <span class="update-cd">${secs}</span> soniyadan so‘ng o‘zi o‘rnatiladi (Mac parolingiz bir marta so‘raladi). To‘xtatish uchun "Keyinroq".`;
   ensureUpdCountdown();
  }else{
   stopUpdCountdown();
   right=btn('O‘rnatish va qayta ishga tushirish','update-install','check','primary small')+manualBtn;
   line='Tayyor. Bir bosishda o‘rnatiladi — bir marta Mac parolingiz so‘raladi, so‘ng ilova o‘zi qayta ochiladi. Yoki "O‘zim yuklab olaman" bilan brauzerdan oling.';
  }
 }else if(ph.phase==='installing'){
  stopUpdCountdown();
  right=btn('O‘rnatilmoqda…','update-busy','','primary small','disabled');
  line='Ilova yangilanmoqda va hozir qayta ishga tushadi…';
 }else if(ph.phase==='error'){
  stopUpdCountdown();
  right=btn('Qayta urinish','update-retry','refresh','primary small')+' '+btn('O‘zim yuklab olaman','update-open','upload','small');
  line=esc(ph.message||'Yuklab bo‘lmadi.');
 }else{
  stopUpdCountdown();
  right=btn('Hozir yuklab olish','update-download','upload','primary small')+manualBtn;
  line=i.notes?esc(String(i.notes).slice(0,160)):'Yangi versiya tayyorlanmoqda…';
 }
 host.innerHTML=`<div class="update-bar${i.required?' required':''}" role="status">
  <span class="update-dot"></span>
  <div class="update-text">
    <strong>Yangi versiya ${esc(i.version)} ${ph.phase==='ready'?'tayyor':'chiqdi'}</strong>
    <small>${line}</small>
    ${prog}
  </div>
  ${right}
  ${(i.required||ph.phase==='installing')?'':ib('close','update-dismiss','Keyinroq')}
 </div>`;
}

/* Telegram ko'prigi faylga yozganda ekranni yangilaymiz.
   Modal ochiq bo'lsa (foydalanuvchi nimadir yozyapti) kutib turamiz. */
async function reloadFromDisk(){
 if(!window.desktop)return;
 if($('#modal-root')?.children.length){reloadPending=true;return}
 reloadPending=false;
 try{
  const result=await window.desktop.load();
  if(result.error)throw Error(result.error);
  const next=C.validate(result.data);
  const before=JSON.stringify(db);
  if(JSON.stringify(next)===before)return;
  db=next;readOnly=false;errorMessage='';
  render();
  toast('Telegramdan yangilandi');
 }catch(e){toast('Yangilab bo\u2018lmadi: '+e.message,false,true)}
}
/* ===================== Suzuvchi AI yordamchi (o'ng past) ===================== */
let asstCollapsed=false,asstNoPref=true,asstBusy=false,asstMounted=false,aiPlanBusy=false,goalBreakBusy='',weekReviewBusy=false;
let asstMsgs=[]; /* {role:'ai'|'user', text, actions?} */
let asstRec=null,asstRecChunks=[],asstRecTimer=null; /* ovoz yozish holati */
const ASST_ICON='<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M10 3.5l1.7 4.3 4.3 1.7-4.3 1.7L10 15.5l-1.7-4.3L4 9.5l4.3-1.7z"/><path d="M17.5 13.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/></svg>';
const MIC_ICON='<svg viewBox="0 0 24 24" class="icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>';

/** Yordamchiga pul miqdorini tozalab beradi (mijoz tomoni). */
function asstMoney(v){
 if(typeof v==='number'&&Number.isFinite(v))return Math.round(v)>0?Math.round(v):null;
 let s=String(v==null?'':v).toLowerCase().trim();if(!s)return null;
 let mult=1;if(/mln|million/.test(s))mult=1e6;else if(/\d\s*(ming|k)\b/.test(s))mult=1e3;
 const digits=s.replace(/[^\d]/g,'');if(!digits)return null;
 let n=parseInt(digits,10);if(!Number.isFinite(n))return null;
 if(mult>1&&n<1000)n=n*mult;return n>0?n:null;
}
const asstInt=(v,min,max,dflt)=>{let n=Math.round(Number(v));if(!Number.isFinite(n))n=dflt;return Math.max(min,Math.min(max,n));};
const asstStr=(v,max=500)=>String(v==null?'':v).trim().slice(0,max);

/** Joriy bo'lim bo'yicha qisqa kontekst (AI ga yuboriladi — butun baza emas). */
function buildAssistantContext(sec){
 const today=C.day(),L=[];
 const openTasks=db.tasks.filter(t=>C.occurs(t,today)&&!C.completed(t,today)).map(t=>t.title);
 const d=C.daily(db,today);
 if(sec==='today'||sec==='tasks'||sec==='calendar'){
  L.push('Bugungi ochiq vazifalar ('+openTasks.length+'): '+(openTasks.slice(0,20).join('; ')||'yo‘q'));
  L.push('Suv: '+(d.water||0)+'/'+(db.settings.waterGoal||8)+' stakan');
  const habs=db.habits.filter(h=>C.scheduled(h,today));
  L.push('Bugungi odatlar: '+(habs.map(h=>h.title+(C.habitDone(h,today)?'✓':'')).join(', ')||'yo‘q'));
 }else if(sec==='transactions'){
  const m=selected.slice(0,7),ms=C.monthStats(db,m),cat=C.catSpend(db,m,'expense'),bs=C.budgetStatus(db,m);
  L.push('Oy: '+m);
  L.push('Daromad: '+fmtMoney(ms.income)+' · Xarajat: '+fmtMoney(ms.expense));
  const top=Object.entries(cat).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+': '+fmtMoney(v));
  L.push('Xarajat turkumlari: '+(top.join(' · ')||'yo‘q'));
  if(bs.monthlyBudget>0)L.push('Oylik byudjet: '+fmtMoney(bs.monthlyBudget)+' · qoldi: '+fmtMoney(bs.remaining));
 }else if(sec==='workouts'){
  const wk=C.week(today),mins=db.workouts.filter(w=>w.date>=wk&&w.done).reduce((s,w)=>s+(+w.duration||0),0);
  const last=db.workouts.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,6).map(w=>w.date+' '+(w.kind||'')+' '+(w.duration||0)+'daq');
  L.push('Shu hafta sport: '+mins+' daqiqa');
  L.push('Oxirgi mashg‘ulotlar: '+(last.join(' · ')||'yo‘q'));
 }else if(sec==='meals'){
  const tm=db.meals.filter(m=>m.date===today);
  const cals=tm.reduce((s,m)=>s+(+m.calories||0),0),prot=tm.reduce((s,m)=>s+(+m.protein||0),0);
  L.push('Bugungi ovqatlar: '+(tm.map(m=>m.title).join(', ')||'yo‘q'));
  L.push('Kaloriya: '+cals+(db.settings.calorieGoal?'/'+db.settings.calorieGoal:'')+' · Protein: '+prot+'g');
 }else if(sec==='habits'){
  L.push('Odatlar: '+(db.habits.map(h=>h.title+' (streak '+C.streak(h,today)+')').join(' · ')||'yo‘q'));
 }else if(sec==='goals'){
  L.push('Maqsadlar: '+(db.goals.map(g=>g.title+' '+(g.current||0)+'/'+(g.target||0)+(g.unit?' '+g.unit:'')).join(' · ')||'yo‘q'));
 }else if(sec==='projects'){
  L.push('Loyihalar: '+(db.projects.map(p=>p.title+' ['+(p.status||'active')+']').join(' · ')||'yo‘q'));
 }else if(sec==='books'){
  L.push('Kitoblar: '+(db.books.map(b=>b.title+' '+(b.current||0)+'/'+(b.total||0)+' ['+(b.status||'')+']').join(' · ')||'yo‘q'));
 }else if(sec==='health'){
  L.push('Bugun: uyqu '+(d.sleep||0)+' soat · vazn '+(d.weight||0)+' kg · kayfiyat '+(d.mood||0)+'/5');
  L.push('Uyqu maqsadi: '+(db.settings.sleepGoal||8)+' soat');
 }else if(sec==='focus'){
  const fm=db.focusSessions.filter(f=>f.date===today).reduce((s,f)=>s+(+f.minutes||0),0);
  L.push('Bugungi fokus: '+fm+' daqiqa · standart sessiya: '+(db.settings.focusMinutes||25)+' daq');
 }else if(sec==='contacts'){
  L.push('Yaqinlar: '+(db.contacts.map(c=>c.title+(c.relation?' ('+c.relation+')':'')).join(', ')||'yo‘q'));
 }else if(sec==='journal'){
  const j=db.journal.find(x=>x.date===today);L.push('Bugungi kundalik: '+(j?'yozilgan':'hali yozilmagan'));
 }else if(sec==='review'){
  const st=C.dayStats(db,today);
  L.push('Bugun: vazifa '+st.done+'/'+st.tasks+' · odat '+st.habitsDone+'/'+st.habits+' · sport '+st.workouts+' daq · fokus '+st.focus+' daq');
 }else{
  L.push('Bugungi ochiq vazifalar: '+(openTasks.slice(0,10).join('; ')||'yo‘q'));
 }
 return L.join('\n');
}

/** AI qaytargan amallarni ilovaga qo'llaydi. @returns {string[]} bajarilganlar */
/* ===== Aqlli kunlik rejalashtiruvchi (AI day planner) ===== */
const PLAN_KINDS=['task','habit','focus','meeting','break','meal','routine'];
function planKindMeta(k){return ({task:['check','Vazifa'],habit:['habit','Odat'],focus:['clock','Fokus'],meeting:['users','Uchrashuv'],break:['leaf','Tanaffus'],meal:['meal','Ovqat'],routine:['sun','Tartib']})[k]||['calendar','Reja']}
function nowHM(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function aiPlanPanel(){
 const t=C.day(),dd=db.daily[t]||{},plan=Array.isArray(dd.plan)?dd.plan:[];
 const asstReady=!!(window.desktop&&window.desktop.assistant);
 const title='AI kun rejasi'+(plan.length?` · ${plan.filter(b=>b.done).length}/${plan.length}`:'');
 const head=`<div class="panel ai-plan">${panelHead(title)}`;
 if(!plan.length){
  return head+`<p class="card-description">AI bugungi vazifa, odat va fokuslaringizni ko‘rib chiqib, kuningizni vaqtli bloklarga bo‘lib beradi. Kun davomida qayta moslashtiradi va kechqurun qisqa hisobot tayyorlaydi.</p><div class="flex wrap mt">${btn('AI bilan kunni rejalashtir','plan-day','star','primary',aiPlanBusy?'disabled':'')}</div>${aiPlanBusy?'<p class="muted small mt">Reja tuzilmoqda…</p>':(asstReady?'':'<p class="muted small mt">AI yordamchi kaliti Telegram bot bo‘limida ulansa ishlaydi.</p>')}</div>`;
 }
 const now=nowHM();
 const rows=plan.map(b=>{const[ic,lbl]=planKindMeta(b.kind),cur=!b.done&&(b.start||'')<=now&&now<(b.end||'99:99');return `<div class="plan-block ${b.done?'done':''} ${cur?'current':''}"><button class="task-check ${b.done?'done':''}" data-action="plan-toggle" data-id="${b.id}" aria-label="Blokni belgilash">${b.done?icon('check'):''}</button><div class="plan-time"><strong>${esc(b.start||'')}</strong>${b.end?`<small>${esc(b.end)}</small>`:''}</div><div class="plan-main">${icon(ic)}<div class="grow"><h3>${esc(b.title)}</h3><p>${esc(lbl)}${cur?' · hozir':''}</p></div></div></div>`}).join('');
 const busy=aiPlanBusy?'disabled':'';
 return head+`<div class="plan-list">${rows}</div><div class="flex wrap mt">${btn('Qayta rejalashtir','plan-replan','refresh','small',busy)}${btn('Kun hisoboti','plan-report','chart','small',busy)}${btn('Tozalash','plan-clear','trash','small')}</div>${aiPlanBusy?'<p class="muted small mt">Ishlanmoqda…</p>':''}${dd.report?`<div class="plan-report">${panelHead('Kun hisoboti')}<p>${esc(dd.report).replace(/\n/g,'<br>')}</p></div>`:''}</div>`;
}
function aiPlanItems(){
 const t=C.day(),L=[];
 const tasks=db.tasks.filter(x=>C.occurs(x,t)&&!C.completed(x,t));
 L.push('Bajarilmagan vazifalar:');
 if(tasks.length)tasks.forEach(x=>L.push('- '+(x.time?x.time+' ':'')+x.title+(x.priority&&x.priority!=='normal'?' ['+x.priority+']':'')));else L.push('- yo‘q');
 const habs=db.habits.filter(h=>C.scheduled(h,t)&&!C.habitDone(h,t));
 L.push('Bajarilishi kerak odatlar: '+(habs.map(h=>h.title).join(', ')||'yo‘q'));
 const wk=db.workouts.filter(w=>w.date===t&&!w.done);
 if(wk.length)L.push('Sport: '+wk.map(w=>w.title+(w.time?' '+w.time:'')).join(', '));
 const meals=db.meals.filter(m=>m.date===t&&!m.eaten);
 if(meals.length)L.push('Rejadagi ovqatlar: '+meals.map(m=>m.title+(m.time?' '+m.time:'')).join(', '));
 L.push('Fokus maqsadi: kuniga kamida '+(db.settings.focusMinutes||25)+' daqiqa jamlangan ish.');
 L.push('Uyqu maqsadi: '+(db.settings.sleepGoal||8)+' soat.');
 return L.join('\n');
}
function buildPlanBlocks(raw){
 const t=C.day();
 const openTasks=db.tasks.filter(x=>C.occurs(x,t)&&!C.completed(x,t));
 const habs=db.habits.filter(h=>C.scheduled(h,t));
 const tm=v=>(typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v))?v:'';
 const match=(list,ref)=>list.find(x=>{const n=String(x.title||'').toLowerCase();return n&&(n===ref||n.includes(ref)||ref.includes(n))});
 const out=[];
 for(const b of (Array.isArray(raw)?raw.slice(0,30):[])){
  if(!b||typeof b!=='object')continue;
  const start=tm(b.start);if(!start)continue;
  const title=String(b.title||'').trim().slice(0,120);if(!title)continue;
  let kind=PLAN_KINDS.includes(b.kind)?b.kind:'task';
  const blk={id:C.uid(),start,end:tm(b.end),title,kind,done:false};
  const ref=String(b.ref||title).toLowerCase();
  const mt=match(openTasks,ref);
  if(mt){blk.refType='task';blk.refId=mt.id;if(kind==='routine')blk.kind='task';}
  else{const mh=match(habs,ref);if(mh){blk.refType='habit';blk.refId=mh.id;if(kind==='task'||kind==='routine')blk.kind='habit';}}
  out.push(blk);
 }
 out.sort((a,b)=>(a.start||'').localeCompare(b.start||''));
 return out;
}
async function planDay(replan){
 if(aiPlanBusy)return;
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 const t=C.day(),dd=db.daily[t]||{};
 let ctx=aiPlanItems();
 if(replan){ctx+='\n\nHozirgi vaqt: '+nowHM()+'. Faqat shu vaqtdan keyingi qolgan ishlarni qayta taqsimla.';const doneTitles=(Array.isArray(dd.plan)?dd.plan:[]).filter(b=>b.done).map(b=>b.title);if(doneTitles.length)ctx+='\nAllaqachon bajarilgan: '+doneTitles.join(', ');}
 aiPlanBusy=true;render();
 let r;try{r=await asst({mode:'plan',message:replan?'Kunimni qolgan vaqt uchun qayta rejalashtir.':'Bugungi kunimni vaqtli bloklarga bo‘lib rejalashtir.',section:'today',sectionTitle:'Bugun',context:ctx,history:[]});}catch(e){r={ok:false,reply:e.message};}
 aiPlanBusy=false;
 if(!r||!r.ok){toast((r&&r.reply)||'Reja tuzilmadi. AI kalitini tekshiring.',false,true);render();return}
 const blocks=buildPlanBlocks(r.plan);
 if(!blocks.length){toast('AI reja qaytarmadi. Qayta urinib ko‘ring.',false,true);render();return}
 const clone=JSON.parse(JSON.stringify(db));
 if(!clone.daily[t]||typeof clone.daily[t]!=='object')clone.daily[t]={water:0,sleep:0,mood:0,weight:0};
 clone.daily[t].plan=blocks;clone.daily[t].planAt=new Date().toISOString();
 try{C.validate(clone);}catch(e){toast('Reja saqlanmadi: '+e.message,false,true);render();return}
 db=clone;commit(replan?'Reja yangilandi.':'Kun rejasi tayyor.');
}
function planToggle(id){
 const t=C.day(),dd=db.daily[t];if(!dd||!Array.isArray(dd.plan))return;
 const b=dd.plan.find(x=>x.id===id);if(!b)return;
 b.done=!b.done;
 if(b.done&&b.refType&&b.refId){
  if(b.refType==='task'){const tk=db.tasks.find(x=>x.id===b.refId);if(tk&&!C.completed(tk,t))C.toggleTask(tk,t);}
  else if(b.refType==='habit'){const h=db.habits.find(x=>x.id===b.refId);if(h){if(!h.logs||typeof h.logs!=='object')h.logs={};if(!C.habitDone(h,t))h.logs[t]=(h.logs[t]||0)+1;}}
 }
 commit();
}
async function dayReport(){
 if(aiPlanBusy)return;
 const asst=window.desktop&&window.desktop.assistant;if(!asst){toast('AI yordamchi ulanmagan.',false,true);return}
 const t=C.day(),dd=db.daily[t]||{},plan=Array.isArray(dd.plan)?dd.plan:[],st=C.dayStats(db,t);
 const ctx=['Bugungi reja bloklari:',...(plan.length?plan.map(b=>'- '+(b.start||'')+' '+b.title+(b.done?' ✓ bajarildi':' — bajarilmadi')):['- reja tuzilmagan']),'','Natijalar: vazifa '+st.done+'/'+st.tasks+', odat '+st.habitsDone+'/'+st.habits+', fokus '+Math.round(st.focus)+' daqiqa.'].join('\n');
 aiPlanBusy=true;render();
 let r;try{r=await asst({mode:'report',message:'Bugungi kunim bo‘yicha qisqa, iliq hisobot ber va ertangi kun uchun 1-2 ta aniq maslahat qo‘sh.',section:'today',sectionTitle:'Bugun',context:ctx,history:[]});}catch(e){r={ok:false,reply:e.message};}
 aiPlanBusy=false;
 const rep=r&&r.ok?(r.report||r.reply):'';
 if(!rep){toast((r&&r.reply)||'Hisobot olinmadi.',false,true);render();return}
 const clone=JSON.parse(JSON.stringify(db));
 if(!clone.daily[t]||typeof clone.daily[t]!=='object')clone.daily[t]={water:0,sleep:0,mood:0,weight:0};
 clone.daily[t].report=String(rep).slice(0,4000);
 try{C.validate(clone);db=clone;commit('Kun hisoboti tayyor.');}catch(e){toast('Saqlanmadi: '+e.message,false,true);render();}
}
function planClear(){modal('Rejani tozalash',`<div class="modal-body"><p class="detail-text">Bugungi AI kun rejasi va hisoboti o‘chiriladi. Vazifalar va odatlar o‘zgarmaydi.</p></div>`,btn('Bekor qilish','modal-close')+btn('Tozalash','plan-clear-confirm','trash','primary'));}
function planClearConfirm(){const t=C.day(),dd=db.daily[t];if(dd){delete dd.plan;delete dd.planAt;delete dd.report;}closeModal();commit('Reja tozalandi.');}
/* ===== AI haftalik tahlil (weekly review) ===== */
function aiWeeklyPanel(ds){
 const ws=ds[0],dd=db.daily[ws]||{},review=dd.weekReview;
 const asstReady=!!(window.desktop&&window.desktop.assistant);
 const head=`<div class="panel ai-plan mt">${panelHead('AI haftalik tahlil')}`;
 if(!review){
  return head+`<p class="card-description">AI shu haftangizdagi vazifa, odat, fokus, sport, o‘qish, uyqu va moliya natijalarini ko‘rib chiqib, iliq tahlil va keyingi hafta uchun aniq maslahatlar beradi.</p><div class="flex wrap mt">${btn('AI bilan haftani tahlil qil','week-review','star','primary',weekReviewBusy?'disabled':'')}</div>${weekReviewBusy?'<p class="muted small mt">Tahlil tayyorlanmoqda…</p>':(asstReady?'':'<p class="muted small mt">AI yordamchi kaliti Telegram bot bo‘limida ulansa ishlaydi.</p>')}</div>`;
 }
 const busy=weekReviewBusy?'disabled':'';
 return head+`<div class="plan-report"><p>${esc(review).replace(/\n/g,'<br>')}</p></div><div class="flex wrap mt">${btn('Yangilash','week-review','refresh','small',busy)}${btn('Tozalash','week-review-clear','trash','small')}</div>${weekReviewBusy?'<p class="muted small mt">Ishlanmoqda…</p>':''}</div>`;
}
async function weeklyReview(){
 if(weekReviewBusy)return;
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 const ds=C.days(C.week(selected),7),ws=ds[0];
 const st=ds.map(d=>C.dayStats(db,d)),sum=k=>st.reduce((s,v)=>s+v[k],0);
 const sl=ds.filter(d=>C.daily(db,d).sleep>0);
 const inc=db.transactions.filter(t=>ds.includes(t.date)&&t.type==='income').reduce((s,t)=>s+t.amount,0);
 const exp=db.transactions.filter(t=>ds.includes(t.date)&&t.type==='expense').reduce((s,t)=>s+t.amount,0);
 const habTop=db.habits.map(h=>{let d=0,sc=0;ds.forEach(x=>{if(C.scheduled(h,x)){sc++;if(C.habitDone(h,x))d++}});return sc?h.title+' '+d+'/'+sc:null}).filter(Boolean).slice(0,8);
 const ctx=['Hafta: '+fmtDate(ds[0])+' — '+fmtDate(ds[6]),
  'Vazifalar: '+sum('done')+'/'+sum('tasks')+' bajarildi',
  'Odatlar (bajarildi/rejalashtirilgan): '+(habTop.join(', ')||'yo‘q'),
  'Fokus: '+Math.round(sum('focus'))+' daqiqa',
  'Sport: '+sum('workouts')+' daqiqa',
  'O‘qish: '+sum('pages')+' sahifa',
  'Uyqu: '+(sl.length?(sl.reduce((s,d)=>s+C.daily(db,d).sleep,0)/sl.length).toFixed(1)+' soat o‘rtacha ('+sl.length+' kun qayd)':'qayd yo‘q'),
  'Moliya: kirim '+fmtMoney(inc)+', xarajat '+fmtMoney(exp)+', farq '+fmtMoney(inc-exp),
  'Kundalik yozuvlar: '+db.journal.filter(j=>ds.includes(j.date)).length+' ta'].join('\n');
 weekReviewBusy=true;render();
 let r;try{r=await asst({mode:'review',message:'Shu haftamni tahlil qil va keyingi hafta uchun maslahat ber.',section:'review',sectionTitle:'Haftalik tahlil',context:ctx,history:[]});}catch(e){r={ok:false,reply:e.message};}
 weekReviewBusy=false;
 const rev=r&&r.ok?(r.review||r.reply):'';
 if(!rev){toast((r&&r.reply)||'Tahlil olinmadi. AI kalitini tekshiring.',false,true);render();return}
 const clone=JSON.parse(JSON.stringify(db));
 if(!clone.daily[ws]||typeof clone.daily[ws]!=='object')clone.daily[ws]={water:0,sleep:0,mood:0,weight:0};
 clone.daily[ws].weekReview=String(rev).slice(0,4000);clone.daily[ws].weekReviewAt=new Date().toISOString();
 try{C.validate(clone);db=clone;commit('Haftalik tahlil tayyor.');}catch(e){toast('Saqlanmadi: '+e.message,false,true);render();}
}
function weekReviewClear(){const ws=C.days(C.week(selected),7)[0],dd=db.daily[ws];if(dd){delete dd.weekReview;delete dd.weekReviewAt;}commit('Tahlil tozalandi.');}
/* ===== AI bilan kundalik qoralama ===== */
async function journalDraft(){
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 const d=selected,st=C.dayStats(db,d),dd=C.daily(db,d);
 const doneTasks=db.tasks.filter(t=>t.date&&C.occurs(t,d)&&C.completed(t,d)).map(t=>t.title);
 const habitsDone=db.habits.filter(h=>C.scheduled(h,d)&&C.habitDone(h,d)).map(h=>h.title);
 const ctx=['Sana: '+d,
  'Bajarilgan vazifalar: '+(doneTasks.slice(0,20).join(', ')||'yo‘q'),
  'Bajarilgan odatlar: '+(habitsDone.join(', ')||'yo‘q'),
  'Fokus: '+Math.round(st.focus)+' daqiqa · Sport: '+st.workouts+' daqiqa',
  'Kayfiyat: '+(dd.mood?dd.mood+'/5':'kiritilmagan')+' · Uyqu: '+(dd.sleep||'—')+' soat'].join('\n');
 const btnEl=$('[data-action="journal-ai"]');if(btnEl)btnEl.disabled=true;
 toast('AI qoralama tayyorlanmoqda…');
 let r;try{r=await asst({mode:'journal',message:'Shu kun uchun kundalik qoralamasini yoz.',section:'journal',sectionTitle:'Kundalik',context:ctx,history:[]});}catch(e){r={ok:false,reply:e.message};}
 if(btnEl)btnEl.disabled=false;
 if(!r||!r.ok){toast((r&&r.reply)||'Qoralama olinmadi. AI kalitini tekshiring.',false,true);return}
 const set=(name,val)=>{const el=document.querySelector(`#journal-form [name="${name}"]`);if(el&&val&&!String(el.value||'').trim())el.value=val;};
 set('wins',r.wins);set('body',r.body);set('gratitude',r.gratitude);set('tomorrow',r.tomorrow);
 toast('AI qoralama tayyor. Ko‘rib chiqing, tahrirlang va saqlang.');
}
/* ===== AI oylik moliya tahlili (ephemeral modal) ===== */
async function financeReview(){
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 const m=financeMonth,s=C.monthStats(db,m),bud=C.budgetStatus(db,m),sav=C.savingsTotal(db),cat=C.catSpend(db,m,'expense');
 const top=Object.entries(cat).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+': '+fmtMoney(v));
 const ctx=['Oy: '+m,'Daromad: '+fmtMoney(s.income),'Xarajat: '+fmtMoney(s.expense),'Oy qoldig‘i: '+fmtMoney(s.income-s.expense)];
 if(bud.monthlyBudget>0)ctx.push('Oylik byudjet: '+fmtMoney(bud.monthlyBudget)+' · sarflangan: '+fmtMoney(bud.expense)+' · qoldi: '+fmtMoney(bud.remaining));
 ctx.push('Eng katta xarajat turkumlari: '+(top.join(' · ')||'yo‘q'));
 if(sav.target>0)ctx.push('Jamg‘arma: '+fmtMoney(sav.saved)+' / '+fmtMoney(sav.target));
 else if(sav.saved>0)ctx.push('Jamg‘arma yig‘ilgan: '+fmtMoney(sav.saved));
 modal('AI oylik moliya tahlili',`<div class="modal-body" id="fin-rev-body"><p class="muted">Tahlil tayyorlanmoqda…</p></div>`,btn('Yopish','modal-close'));
 let r;try{r=await asst({mode:'finance',message:m+' oyi uchun moliyamni tahlil qil va tejash bo‘yicha maslahat ber.',section:'transactions',sectionTitle:'Moliya',context:ctx.join('\n'),history:[]});}catch(e){r={ok:false,reply:e.message};}
 const body=$('#fin-rev-body');if(!body)return;
 const text=r&&r.ok?(r.review||r.reply):'';
 if(!text){body.innerHTML=`<p class="rose">${esc((r&&r.reply)||'Tahlil olinmadi. AI kalitini tekshiring.')}</p>`;return}
 body.innerHTML=`<p class="muted small mb">${esc(m)} oyi</p><div class="detail-text">${esc(text).replace(/\n/g,'<br>')}</div>`;
}
/* ===== Loyihani AI bilan bosqich va vazifalarga bo'lish ===== */
let projBreakBusy=false;
async function projectBreakdown(id){
 if(projBreakBusy)return;
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 const p=db.projects.find(x=>x.id===id);if(!p)return;
 const today=C.day();
 const ctx=['Loyiha: '+p.title];
 if(p.client)ctx.push('Mijoz/yo‘nalish: '+p.client);
 if(p.notes)ctx.push('Tavsif: '+p.notes);
 if(p.next)ctx.push('Keyingi qadam: '+p.next);
 if(p.date)ctx.push('Muddat: '+p.date);else ctx.push('Muddat: belgilanmagan — 30 kun ichida real reja tuz.');
 ctx.push('Bugungi sana: '+today);
 const existing=(p.milestones||[]).map(m=>m.title);
 if(existing.length)ctx.push('Mavjud bosqichlar (saqlab qol yoki yaxshilab to‘ldir): '+existing.join('; '));
 projBreakBusy=true;toast('AI loyihani bosqich va vazifalarga bo‘lyapti…');
 let r;try{r=await asst({mode:'breakdown',message:'Bu loyihani bosqich (milestone) va aniq bajariladigan vazifalarga bo‘lib, muddatga qarab jadvalga joyla.',section:'projects',sectionTitle:'Loyihalar',context:ctx.join('\n'),history:[]});}catch(e){r={ok:false,reply:e.message};}
 projBreakBusy=false;
 if(!r||!r.ok){toast((r&&r.reply)||'Loyiha bo‘linmadi. AI kalitini tekshiring.',false,true);return}
 const clone=JSON.parse(JSON.stringify(db));
 const proj=clone.projects.find(x=>x.id===id);if(!proj)return;
 const old=proj.milestones||[];
 const ms=Array.isArray(r.milestones)?r.milestones:[];
 if(ms.length){proj.milestones=ms.map(m=>{const title=asstStr(m&&m.title,500);return title?{title,done:old.find(o=>o.title===title)?.done||false}:null}).filter(Boolean);}
 const deadline=C.validDate(proj.date)?proj.date:'';
 const tasks=Array.isArray(r.tasks)?r.tasks:[];
 const seen=new Set(clone.tasks.filter(t=>t.projectId===id).map(t=>String(t.title||'').toLowerCase()));
 let added=0;
 for(const t of tasks){
  const title=asstStr(t&&t.title,500);if(!title||seen.has(title.toLowerCase()))continue;
  const repeat=['none','daily','weekdays','weekly'].includes(t.repeat)?t.repeat:'none';
  let date=C.validDate(t.date)?t.date:'';
  if(date&&date<today)date=today;
  if(deadline&&date&&date>deadline)date=deadline;
  if(repeat!=='none'&&!date)date=today;
  const task={id:C.uid(),title,date,repeat,done:false,projectId:id,category:'work'};
  if(repeat!=='none'){task.doneDates=[];let until=C.validDate(t.until)?t.until:(deadline||'');if(until&&(!date||until>=date)){if(deadline&&until>deadline)until=deadline;task.until=until;}}
  if(['low','normal','high'].includes(t.priority))task.priority=t.priority;
  clone.tasks.push(task);seen.add(title.toLowerCase());added++;
 }
 try{C.validate(clone);}catch(e){toast('Saqlanmadi: '+e.message,false,true);return}
 db=clone;commit((proj.milestones?.length||0)+' bosqich, '+added+' vazifa qo‘shildi.');
 projectDetail(id);
}
/* ===== Maqsadni AI bilan bosqich va kunlik vazifalarga bo'lish ===== */
async function goalBreakdown(id){
 if(goalBreakBusy)return;
 const asst=window.desktop&&window.desktop.assistant;
 if(!asst){toast('AI yordamchi ulanmagan. Telegram bot bo‘limidan AI provayderi va kalitini kiriting.',false,true);return}
 const g=db.goals.find(x=>x.id===id);if(!g)return;
 const today=C.day();
 const ctx=['Maqsad: '+g.title];
 if(g.notes)ctx.push('Nega muhim: '+g.notes);
 if(g.date)ctx.push('Muddat: '+g.date);else ctx.push('Muddat: belgilanmagan — 60 kun ichida real reja tuz.');
 if(g.target)ctx.push('Maqsad qiymati: '+g.target+(g.unit?' '+g.unit:''));
 ctx.push('Bugungi sana: '+today);
 const existing=(g.milestones||[]).map(m=>m.title);
 if(existing.length)ctx.push('Mavjud bosqichlar (saqlab qol yoki yaxshilab to‘ldir): '+existing.join('; '));
 goalBreakBusy=id;render();
 let r;try{r=await asst({mode:'breakdown',message:'Bu maqsadni bosqich (milestone) va aniq kunlik/haftalik vazifalarga bo‘lib, muddatga qarab jadvalga joyla.',section:'goals',sectionTitle:'Maqsadlar',context:ctx.join('\n'),history:[]});}catch(e){r={ok:false,reply:e.message};}
 goalBreakBusy='';
 if(!r||!r.ok){toast((r&&r.reply)||'Maqsad bo‘linmadi. AI kalitini tekshiring.',false,true);render();return}
 const clone=JSON.parse(JSON.stringify(db));
 const goal=clone.goals.find(x=>x.id===id);if(!goal){render();return}
 const old=goal.milestones||[];
 const ms=Array.isArray(r.milestones)?r.milestones:[];
 if(ms.length){goal.milestones=ms.map(m=>{const title=asstStr(m&&m.title,500);return title?{title,done:old.find(o=>o.title===title)?.done||false}:null}).filter(Boolean);}
 const deadline=C.validDate(goal.date)?goal.date:'';
 const tasks=Array.isArray(r.tasks)?r.tasks:[];
 const seen=new Set(clone.tasks.filter(t=>t.goalId===id).map(t=>String(t.title||'').toLowerCase()));
 let added=0;
 for(const t of tasks){
  const title=asstStr(t&&t.title,500);if(!title||seen.has(title.toLowerCase()))continue;
  const repeat=['none','daily','weekdays','weekly'].includes(t.repeat)?t.repeat:'none';
  let date=C.validDate(t.date)?t.date:'';
  if(date&&date<today)date=today;
  if(deadline&&date&&date>deadline)date=deadline;
  if(repeat!=='none'&&!date)date=today;
  const task={id:C.uid(),title,date,repeat,done:false,goalId:id,category:goal.category||'personal'};
  if(repeat!=='none'){task.doneDates=[];let until=C.validDate(t.until)?t.until:(deadline||'');if(until&&(!date||until>=date)){if(deadline&&until>deadline)until=deadline;task.until=until;}}
  if(['low','normal','high'].includes(t.priority))task.priority=t.priority;
  clone.tasks.push(task);seen.add(title.toLowerCase());added++;
 }
 try{C.validate(clone);}catch(e){toast('Saqlanmadi: '+e.message,false,true);render();return}
 db=clone;commit((goal.milestones?.length||0)+' bosqich, '+added+' vazifa qo‘shildi.');
}
function applyAssistantActions(actions){
 if(!Array.isArray(actions)||!actions.length)return [];
 const today=C.day();
 const clone=JSON.parse(JSON.stringify(db));
 const done=[];let goFocus=false;
 const ensureDaily=d=>{if(!clone.daily||typeof clone.daily!=='object'||Array.isArray(clone.daily))clone.daily={};if(!clone.daily[d]||typeof clone.daily[d]!=='object')clone.daily[d]={water:0,sleep:0,mood:0,weight:0};return clone.daily[d];};
 const findHabit=name=>{const q=asstStr(name).toLowerCase();if(!q)return null;return (clone.habits||[]).find(h=>{const t=String(h.title||'').toLowerCase();return t===q||t.includes(q)||q.includes(t);})||null;};
 for(const a of actions){
  if(!a||typeof a!=='object')continue;
  const type=String(a.type||'');
  try{
   if(type==='add_task'){
    const title=asstStr(a.title);if(!title)continue;
    const date=C.validDate(a.date)?a.date:today;
    const time=(typeof a.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time))?a.time:'';
    const category=cats[a.category]?a.category:'personal';
    clone.tasks.push({id:C.uid(),title,date,time,category,priority:'normal',repeat:'none',done:false,doneDates:[],createdAt:new Date().toISOString()});
    done.push('➕ Vazifa: '+title+(date!==today?' ('+date+')':''));
   }else if(type==='complete_task'){
    const q=asstStr(a.title).toLowerCase();
    const open=clone.tasks.filter(t=>C.occurs(t,today)&&!C.completed(t,today));
    const t=open.find(x=>String(x.title||'').toLowerCase().includes(q))||(q?null:open[0]);
    if(t){C.toggleTask(t,today);done.push('✅ Bajarildi: '+t.title);}
   }else if(type==='add_expense'||type==='add_income'){
    const amount=asstMoney(a.amount!=null?a.amount:a.title);if(!amount)continue;
    const isInc=type==='add_income';
    const title=asstStr(a.title)||(isInc?'Daromad':'Xarajat');
    const category=asstStr(a.category,50)||'Boshqa';
    clone.transactions.push({id:C.uid(),title,type:isInc?'income':'expense',amount,date:today,category,createdAt:new Date().toISOString()});
    done.push((isInc?'💰 Daromad: ':'💸 Xarajat: ')+fmtMoney(amount)+' — '+title);
   }else if(type==='add_note'){
    const text=asstStr(a.text!=null?a.text:a.title,5000);if(!text)continue;
    clone.notes.push({id:C.uid(),title:text.split('\n')[0].slice(0,80),body:text,category:'G‘oya',createdAt:new Date().toISOString()});
    done.push('📝 Qayd qo‘shildi');
   }else if(type==='add_log'){
    const text=asstStr(a.text!=null?a.text:a.title,500);if(!text)continue;
    const time=(typeof a.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time))?a.time:nowHM();
    if(!Array.isArray(clone.logs))clone.logs=[];
    clone.logs.push({id:C.uid(),title:text,time,date:today,createdAt:new Date().toISOString()});
    done.push('📒 Kunlik yozuv: '+time+' — '+text);
   }else if(type==='log_habit'){
    const h=findHabit(a.name!=null?a.name:a.title);
    if(h){if(!h.logs||typeof h.logs!=='object')h.logs={};h.logs[today]=asstInt((h.logs[today]||0)+1,0,100,1);done.push('🔥 Odat: '+h.title);}
    else{const name=asstStr(a.name!=null?a.name:a.title,500);if(!name)continue;if(!Array.isArray(clone.logs))clone.logs=[];clone.logs.push({id:C.uid(),title:name,time:nowHM(),date:today,createdAt:new Date().toISOString()});done.push('📒 Kunlik yozuv: '+name);}
   }else if(type==='set_water'||type==='add_water'){
    const d=ensureDaily(today),cups=asstInt(a.cups,0,100,0);
    d.water=type==='add_water'?asstInt((d.water||0)+cups,0,100,0):cups;
    done.push('💧 Suv: '+d.water+' stakan');
   }else if(type==='set_sleep'){const d=ensureDaily(today);d.sleep=asstInt(a.hours,0,24,0);done.push('😴 Uyqu: '+d.sleep+' soat');
   }else if(type==='set_weight'){const d=ensureDaily(today);d.weight=asstInt(a.kg,0,500,0);done.push('⚖️ Vazn: '+d.weight+' kg');
   }else if(type==='set_mood'){const d=ensureDaily(today);d.mood=asstInt(a.value,0,5,0);done.push('🙂 Kayfiyat: '+d.mood+'/5');
   }else if(type==='set_wake'){const w=typeof a.time==='string'?a.time.trim():'';if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(w))continue;const d=ensureDaily(today);d.wake=w;done.push('🌅 Uyg‘onish: '+w);
   }else if(type==='add_workout'){
    const title=asstStr(a.title)||'Mashg‘ulot';const duration=asstInt(a.duration,1,1440,30);
    const kind=asstStr(a.kind,50)||'Kuch';
    clone.workouts.push({id:C.uid(),title,date:today,time:'',kind,duration,done:true,createdAt:new Date().toISOString()});
    done.push('🏋️ Sport: '+title+' ('+duration+' daq)');
   }else if(type==='add_meal'){
    const title=asstStr(a.title)||'Taom';const mealType=asstStr(a.mealType,50)||'Tushlik';
    const meal={id:C.uid(),title,date:today,time:'',mealType,eaten:true,createdAt:new Date().toISOString()};
    const cal=asstInt(a.calories,0,100000,0);if(cal)meal.calories=cal;
    const pr=asstInt(a.protein,0,100000,0);if(pr)meal.protein=pr;
    clone.meals.push(meal);done.push('🍽️ Ovqat: '+title);
   }else if(type==='add_goal'){
    const title=asstStr(a.title);if(!title)continue;
    const target=asstInt(a.target,1,1e12,1);
    clone.goals.push({id:C.uid(),title,category:'personal',target,current:0,unit:asstStr(a.unit,50)||'',milestones:[],createdAt:new Date().toISOString()});
    done.push('🎯 Maqsad: '+title);
   }else if(type==='add_book'){
    const title=asstStr(a.title);if(!title)continue;
    const total=asstInt(a.total,1,1e9,200);
    clone.books.push({id:C.uid(),title,author:asstStr(a.author)||'',status:'planned',total,current:0,logs:[],createdAt:new Date().toISOString()});
    done.push('📚 Kitob: '+title);
   }else if(type==='add_project'){
    const title=asstStr(a.title);if(!title)continue;
    const status=['active','paused','done'].includes(a.status)?a.status:'active';
    clone.projects.push({id:C.uid(),title,client:'',status,priority:'normal',milestones:[],createdAt:new Date().toISOString()});
    done.push('📁 Loyiha: '+title);
   }else if(type==='add_contact'){
    const title=asstStr(a.title);if(!title)continue;
    clone.contacts.push({id:C.uid(),title,relation:asstStr(a.relation,50)||'Boshqa',phone:asstStr(a.phone,50)||'',createdAt:new Date().toISOString()});
    done.push('👤 Inson: '+title);
   }else if(type==='start_focus'){
    if(clone.focus&&(clone.focus.running))continue;
    const mins=asstInt(a.minutes,1,180,db.settings.focusMinutes||25);
    clone.focus={running:false,duration:mins,remaining:mins*60,endAt:null,label:asstStr(a.label)||''};
    goFocus=true;done.push('⏱️ Fokus taymeri '+mins+' daqiqaga tayyor');
   }
  }catch(e){/* bitta amal yiqilsa — qolganlari davom etadi */}
 }
 if(!done.length)return [];
 try{C.validate(clone);}catch(e){toast('Amalni qo‘llab bo‘lmadi: '+e.message,false,true);return [];}
 db=clone;commit();
 if(goFocus)setPage('focus');
 return done;
}

function asstMsgHTML(m){
 const body=esc(m.text).replace(/\n/g,'<br>');
 let acts='';
 if(m.role==='ai'&&m.done&&m.done.length)acts='<div class="asst-actions">'+m.done.map(d=>'<div class="asst-act">'+esc(d)+'</div>').join('')+'</div>';
 return '<div class="asst-msg '+m.role+'"><div class="asst-bubble">'+body+acts+'</div></div>';
}
function renderAsstMsgs(){
 const list=$('#asst-list');if(!list)return;
 if(!asstMsgs.length){
  const title=pageInfo[page]?.title||'bo‘lim';
  list.innerHTML='<div class="asst-welcome">'+ASST_ICON+'<p><strong>AI yordamchi</strong></p><p class="muted small">“'+esc(title)+'” bo‘limi bo‘yicha savol bering yoki ish buyuring. Masalan: maslahat so‘rang, vazifa qo‘shdiring, xarajatlaringizni tahlil qildiring.</p></div>';
 }else{
  list.innerHTML=asstMsgs.map(asstMsgHTML).join('')+(asstBusy?'<div class="asst-msg ai"><div class="asst-bubble asst-typing"><span></span><span></span><span></span></div></div>':'');
 }
 renderAsstChips();
 list.scrollTop=list.scrollHeight;
}
function asstChips(){
 const m={
  today:['Kunimni rejalashtir','Eng muhim 3 ishni ayt'],
  tasks:['Vazifalarimni ustuvorlashtir','Ertaga uchun reja ber'],
  transactions:['Xarajatlarimni tahlil qil','Qayerda tejashim mumkin?'],
  workouts:['Haftalik sport reja tuz','Bugun uchun mashq ber'],
  meals:['Sog‘lom tushlik taklif qil','Protein yetadimi?'],
  habits:['Yangi odat tavsiya et','Streakni qanday saqlayman?'],
  goals:['Maqsadimni qadamlarga bo‘l','Keyingi qadam nima?'],
  projects:['Loyihani bosqichlarga bo‘l','Keyingi qadamni ayt'],
  books:['O‘qish rejasi tuz','Kitob tavsiya et'],
  health:['Uyqumni yaxshilash','Bugungi holatim haqida'],
  focus:['Diqqatni qanday jamlayman?','25 daqiqa fokus boshla'],
  journal:['Bugun nima yozsam?','Mulohaza uchun savol ber'],
  contacts:['Kim bilan bog‘lanay?','Aloqani qanday saqlayman?'],
  review:['Haftamni sarhisob qil','Nimani yaxshilashim kerak?']
 };
 return m[page]||['Nima qila olasan?','Kunimni rejalashtir'];
}
function renderAsstChips(){
 const host=$('#asst-chips');if(!host)return;
 if(asstMsgs.length){host.innerHTML='';return;}
 host.innerHTML=asstChips().map(c=>'<button type="button" class="asst-chip" data-asst-chip="'+esc(c)+'">'+esc(c)+'</button>').join('');
}

async function sendAssistant(text){return asstSend({text:String(text||'')});}

async function asstSend({text,audio}){
 const msg=String(text||'').trim();
 if((!msg&&!audio)||asstBusy)return;
 const asst=window.desktop&&window.desktop.assistant;
 const userEntry={role:'user',text:audio?(msg||'🎤 Ovozli buyruq…'):msg};
 asstMsgs.push(userEntry);
 asstBusy=true;renderAsstMsgs();
 const inp=$('#asst-input');if(inp){inp.value='';inp.style.height='auto';}
 if(!asst){asstBusy=false;asstMsgs.push({role:'ai',text:'AI yordamchi hisobingizga ulangan ilovada ishlaydi. Avval tizimga kiring.'});renderAsstMsgs();return;}
 const payload={
  message:msg,section:page,sectionTitle:pageInfo[page]?.title||page,
  context:buildAssistantContext(page),
  history:asstMsgs.slice(-7,-1).map(m=>({role:m.role,text:m.text}))
 };
 if(audio)payload.audio=audio;
 let r;
 try{r=await asst(payload);}catch(e){r={ok:false,reply:'Xatolik: '+(e.message||'noma’lum')};}
 asstBusy=false;
 if(audio&&r&&typeof r.transcript==='string'&&r.transcript.trim()){userEntry.text='🎤 '+r.transcript.trim().slice(0,400);}
 const reply=(r&&r.reply)||'Javob olinmadi.';
 const actions=(r&&r.ok&&Array.isArray(r.actions))?r.actions:[];
 let done=[];
 if(actions.length)done=applyAssistantActions(actions);
 asstMsgs.push({role:'ai',text:reply,done});
 renderAsstMsgs();
}

/* ------------------------- Ovoz bilan boshqarish ------------------------- */
function asstMicSupported(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);}
function asstPickMime(){
 const opts=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/webm','audio/mp4'];
 for(const m of opts){try{if(window.MediaRecorder.isTypeSupported(m))return m;}catch{}}
 return '';
}
function setMicUi(recording){
 const b=$('#asst-mic');if(!b)return;
 b.classList.toggle('rec',!!recording);
 b.setAttribute('aria-label',recording?'Yozishni to‘xtatish':'Ovoz bilan ayting');
 b.title=recording?'To‘xtatish':'Ovoz bilan ayting';
}
async function asstToggleMic(){
 if(asstRec){asstStopMic();return;}
 if(asstBusy)return;
 if(!asstMicSupported()){toast('Bu qurilmada mikrofon mavjud emas.',false,true);return;}
 let stream;
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}
 catch(e){toast('Mikrofonga ruxsat berilmadi.',false,true);return;}
 const mime=asstPickMime();
 let rec;try{rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);}
 catch(e){try{rec=new MediaRecorder(stream);}catch(_){stream.getTracks().forEach(t=>t.stop());toast('Yozib bo‘lmadi.',false,true);return;}}
 asstRec=rec;asstRecChunks=[];
 rec.ondataavailable=e=>{if(e.data&&e.data.size)asstRecChunks.push(e.data);};
 rec.onstop=async()=>{
  const tracks=stream.getTracks();tracks.forEach(t=>t.stop());
  clearTimeout(asstRecTimer);asstRecTimer=null;asstRec=null;setMicUi(false);
  const chunks=asstRecChunks;asstRecChunks=[];
  if(!chunks.length)return;
  const blob=new Blob(chunks,{type:chunks[0].type||mime||'audio/webm'});
  if(blob.size<1200){toast('Ovoz juda qisqa — qaytadan urinib ko‘ring.',false,true);return;}
  if(blob.size>5_000_000){toast('Ovoz juda uzun (maks. ~1 daqiqa).',false,true);return;}
  const data=await asstBlobToB64(blob);
  if(!data)return;
  asstSend({audio:{data,mime:(blob.type||'audio/webm').split(';')[0]}});
 };
 rec.start();setMicUi(true);
 // Xavfsizlik uchun 60 soniyadan keyin avtomatik to'xtaydi.
 asstRecTimer=setTimeout(()=>{asstStopMic();},60000);
}
function asstStopMic(){if(asstRec&&asstRec.state!=='inactive'){try{asstRec.stop();}catch{}}else{setMicUi(false);}}
function asstBlobToB64(blob){
 return new Promise(res=>{
  const fr=new FileReader();
  fr.onloadend=()=>{const s=String(fr.result||'');const i=s.indexOf(',');res(i>=0?s.slice(i+1):'');};
  fr.onerror=()=>res('');
  fr.readAsDataURL(blob);
 });
}

function asstIsNarrow(){return window.matchMedia('(max-width:900px)').matches;}
function asstSync(){const sub=$('#asst-sub');if(sub)sub.textContent=pageInfo[page]?.title||'';paintAsstAdvice();if(!asstCollapsed)renderAsstMsgs();}
function applyAsstState(){document.body.classList.toggle('asst-collapsed',asstCollapsed);$('#asst-fab')?.setAttribute('aria-expanded',String(!asstCollapsed));const cb=$('#asst-collapse');if(cb)cb.setAttribute('aria-label',asstCollapsed?'Yordamchini ochish':'Yordamchini yig‘ish');if(!asstCollapsed)asstSync();}
function expandAssistant(){asstCollapsed=false;asstNoPref=false;applyAsstState();try{localStorage.setItem('asstCollapsed','0');}catch{}setTimeout(()=>$('#asst-input')?.focus(),80);}
function collapseAssistant(){asstCollapsed=true;asstNoPref=false;applyAsstState();try{localStorage.setItem('asstCollapsed','1');}catch{}}
function toggleAssistant(){asstCollapsed?expandAssistant():collapseAssistant();}
/* Orqaga moslik uchun eski nomlar saqlanadi. */
function openAssistant(){expandAssistant();}
function closeAssistant(){collapseAssistant();}

function mountAssistant(){
 if(asstMounted||document.getElementById('asst-wrap'))return;asstMounted=true;
 const wrap=document.createElement('div');wrap.id='asst-wrap';wrap.className='asst-wrap';
 wrap.innerHTML=
  '<div class="asst-panel" role="dialog" aria-label="AI yordamchi">'
  +'<div class="asst-head"><div class="asst-head-l">'+ASST_ICON+'<div><strong>AI yordamchi</strong><small id="asst-sub" class="muted"></small></div></div>'
  +'<button class="icon-btn" id="asst-collapse" data-asst="collapse" aria-label="Yordamchini yig‘ish" title="Yig‘ish">'+icon('right')+'</button></div>'
  +'<div class="asst-advice" id="asst-advice"></div>'
  +'<div class="asst-list" id="asst-list"></div>'
  +'<div class="asst-chips" id="asst-chips"></div>'
  +'<form class="asst-input-row" id="asst-form"><textarea id="asst-input" rows="1" placeholder="Yozing yoki 🎤 bilan ayting…" aria-label="Xabar"></textarea>'
  +'<button class="asst-mic" id="asst-mic" type="button" data-asst="mic" aria-label="Ovoz bilan ayting" title="Ovoz bilan ayting">'+MIC_ICON+'</button>'
  +'<button class="asst-send" type="submit" aria-label="Yuborish">'+icon('send')+'</button></form>'
  +'</div>';
 document.body.appendChild(wrap);
 /* FAB wrap'dan TASHQARIDA — panel yig'ilganda ham ko'rinib tursin (qayta ochish). */
 const fab=document.createElement('button');
 fab.className='asst-fab';fab.id='asst-fab';fab.type='button';fab.dataset.asst='toggle';
 fab.setAttribute('aria-label','AI yordamchini ochish');fab.setAttribute('aria-expanded','true');
 fab.setAttribute('title','AI yordamchi');
 fab.innerHTML=ASST_ICON;
 fab.addEventListener('click',()=>toggleAssistant());
 document.body.appendChild(fab);

 wrap.addEventListener('click',e=>{
  const b=e.target.closest('[data-asst]');if(b){const v=b.dataset.asst;if(v==='toggle')toggleAssistant();else if(v==='collapse'||v==='close')collapseAssistant();else if(v==='mic')asstToggleMic();return;}
  const chip=e.target.closest('[data-asst-chip]');if(chip){sendAssistant(chip.dataset.asstChip);}
 });
 $('#asst-form').addEventListener('submit',e=>{e.preventDefault();sendAssistant($('#asst-input').value);});
 const inp=$('#asst-input');
 inp.addEventListener('input',()=>{inp.style.height='auto';inp.style.height=Math.min(120,inp.scrollHeight)+'px';});
 inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendAssistant(inp.value);}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!asstCollapsed&&asstIsNarrow())collapseAssistant();});
 /* Tor ekranda avtomatik yig'iladi; foydalanuvchi tanlovi saqlanadi. */
 window.addEventListener('resize',()=>{if(asstNoPref){const n=asstIsNarrow();if(n!==asstCollapsed){asstCollapsed=n;applyAsstState();}}});
 const sub=$('#asst-sub');if(sub)sub.textContent='';
 try{const saved=localStorage.getItem('asstCollapsed');if(saved===null){asstCollapsed=asstIsNarrow();asstNoPref=true;}else{asstCollapsed=saved==='1';asstNoPref=false;}}catch{asstCollapsed=asstIsNarrow();}
 applyAsstState();
}

init();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountAssistant);else mountAssistant();
