'use strict';
const $=s=>document.querySelector(s);
const icons={
 home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
 monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 radio:'<rect x="3" y="8" width="18" height="13" rx="2"/><path d="m4 8 15-5M6 13h6m-6 4h4"/><circle cx="16.5" cy="15" r="2.5"/>',
 film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4m-4 8h4m10-8h4m-4 8h4"/><path d="m10 9 4 3-4 3z"/>',
 stairs:'<path d="M3 21h6v-6h6V9h6V3M3 3h6v6h6"/>',
 folder:'<path d="M3 7V5h7l2 2h9v13H3z"/><path d="M3 10h18"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3 3v4l3 3 3 1 1 3h4l1-3 3-1 3-3v-4l-3-3-3-1-1-3z"/>',
 link:'<path d="M13 5h6v6m0-6-9 9"/><path d="M19 13v6H5V5h6"/>',
 car:'<path d="m5 8 2-4h10l2 4 2 4v6H3v-6zM3 18v2m18-2v2M5 13h3m8 0h3M5 8h14"/>',
 tool:'<path d="M14 6a5 5 0 0 0-6 6L3 17l4 4 5-5a5 5 0 0 0 6-6l-3 3-4-4z"/>',
 wifi:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r="1"/>',
 bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',
 box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 5 9-5m-9 5v9"/>',
 note:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 7h7M9 11h7m-7 4h4M3 7h3m-3 5h3m-3 5h3"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.grid)+'</svg>';
const palette=['#46cafd','#5be6a6','#ae9bff','#f7c76b','#ff8c9a','#82aaff','#e0eaf3','#fa9f60'];
const defaults=[
{id:'home',name:'Smart Home',url:'',icon:'home',color:palette[0]},
{id:'pc',name:'PC Control',url:'',icon:'monitor',color:palette[1]},
{id:'radio',name:'JARVIS Radio',url:'',icon:'radio',color:palette[2]},
{id:'cinema',name:'Family Cinema',url:'',icon:'film',color:palette[3]},
{id:'cinema-admin',name:'Cinema Admin',url:'',icon:'film',color:palette[5]},
{id:'stairs',name:'Лестница',url:'',icon:'stairs',color:palette[7]},
{id:'usb',name:'USB Bridge',url:'',icon:'folder',color:palette[4]}
];
const APPKEY='jarvis.hub.apps.v1', SETTINGS='jarvis.hub.settings.v1';
function load(key,fallback){try{const v=localStorage.getItem(key);return v?JSON.parse(v):fallback}catch{return fallback}}
let apps=load(APPKEY,defaults),prefs={launch:'reuse',size:'normal',theme:'blue',...load(SETTINGS,{})};
if(!Array.isArray(apps))apps=defaults;
let editing=false,selectedId=null,pickedIcon='grid',pickedColor=palette[0],deferredInstall=null,toastTimer;
const windows=new Map();
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function save(){if(window.hubCloud?.active()){window.hubCloud.save();return false}try{localStorage.setItem(APPKEY,JSON.stringify(apps));localStorage.setItem(SETTINGS,JSON.stringify(prefs));return true}catch{toast('Не удалось сохранить данные. Экспортируй список.');return false}}
function canChange(){return !window.hubCloud || window.hubCloud.canChange()}
function validURL(value){if(value.length>2048)throw Error('Ссылка слишком длинная.');if(!value.trim())return '';const u=new URL(value.trim());if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Введи ссылку http:// или https:// без логина и пароля.');return u.href}
function openApp(app){if(editing||!app.url){editApp(app);return}let url;try{url=validURL(app.url)}catch{toast('Некорректная ссылка');return}if(prefs.launch==='same'){location.assign(url);return}
const known=windows.get(app.id);if(known&&known.url===url){try{if(!known.win.closed){known.win.focus();return}}catch{}}
try{const w=window.open('about:blank','jarvis_'+app.id);if(!w)throw Error();try{w.opener=null}catch{}w.location.replace(url);windows.set(app.id,{win:w,url});w.focus()}catch{location.assign(url)}}
function applyTheme(){const theme=['blue','green','purple'].includes(prefs.theme)?prefs.theme:'blue';document.body.dataset.theme=theme;document.querySelectorAll('.theme-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===theme)));document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.body).getPropertyValue('--bg').trim()}
document.querySelectorAll('.theme-switch button').forEach(b=>b.onclick=()=>{if(!canChange())return;prefs.theme=b.dataset.theme;applyTheme();save()});
function render(){applyTheme();document.body.classList.toggle('large',prefs.size==='large');$('#summary').textContent=apps.filter(a=>a.url).length+' / '+apps.length;$('#editToggle').textContent=editing?'Готово':'Изменить';$('#editToggle').setAttribute('aria-pressed',editing);$('#add').hidden=!editing;
const tiles=$('#tiles');tiles.replaceChildren();if(!apps.length){const e=document.createElement('div');e.className='empty';e.textContent='Нет приложений. Добавь первое.';tiles.append(e)}
apps.forEach((app,i)=>{const card=document.createElement('article');card.className='tile';card.style.setProperty('--tile',palette.includes(app.color)?app.color:palette[0]);
// A genuine HTTPS link with a new, non-auxiliary context gives Chromium's
// desktop navigation capture the chance to launch the installed app.
let directURL='';if(!editing&&app.url&&prefs.launch==='reuse'&&/Windows/i.test(navigator.userAgent)){try{directURL=validURL(app.url)}catch{}}
const btn=document.createElement(directURL?'a':'button');btn.className='launch';if(directURL){btn.href=directURL;btn.target='_blank';btn.rel='noopener'}else btn.type='button';btn.setAttribute('aria-label',(editing||!app.url?'Настроить ':'Открыть ')+app.name);
const ico=document.createElement('span');ico.className='tile-icon';ico.innerHTML=svg(app.icon);const name=document.createElement('span');name.className='tile-name';name.textContent=app.name;const status=document.createElement('span');status.className='tile-status'+(!app.url?' missing':'');status.innerHTML=app.url?svg('link'):'＋';status.append(document.createTextNode(editing?'Редактировать':app.url?'Открыть':'Указать ссылку'));btn.append(ico,name,status);if(!directURL)btn.onclick=()=>openApp(app);card.append(btn);
if(editing){const bar=document.createElement('div');bar.className='editbar';for(const [direction,path] of [[-1,'M19 12H5m6-6-6 6 6 6'],[1,'M5 12h14m-6-6 6 6-6 6']]){
const b=document.createElement('button');b.type='button';b.className='move-button';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';b.disabled=i+direction<0||i+direction>=apps.length;b.title=direction===-1?'Передвинуть раньше':'Передвинуть позже';b.setAttribute('aria-label',b.title);b.onclick=()=>{if(!canChange())return;[apps[i],apps[i+direction]]=[apps[i+direction],apps[i]];save();render()};bar.append(b)}
const b=document.createElement('button');b.type='button';b.className='edit-button';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 4v4m8 2v4m-6 2v4" stroke-width="3"/></svg>';b.title='Редактировать '+app.name;b.setAttribute('aria-label',b.title);b.onclick=()=>editApp(app);bar.append(b);card.append(bar)}tiles.append(card)})}
function paintPickers(){const p=$('#iconPicker');p.replaceChildren();Object.keys(icons).filter(k=>!['settings','link'].includes(k)).forEach(k=>{const b=document.createElement('button');b.type='button';b.innerHTML=svg(k);b.title=k;b.setAttribute('aria-label',k);b.setAttribute('aria-pressed',k===pickedIcon);b.classList.toggle('chosen',k===pickedIcon);b.onclick=()=>{pickedIcon=k;paintPickers()};p.append(b)});const c=$('#colorPicker');c.replaceChildren();palette.forEach(k=>{const b=document.createElement('button');b.type='button';b.style.setProperty('--swatch',k);b.setAttribute('aria-label','Цвет '+k);b.setAttribute('aria-pressed',k===pickedColor);b.classList.toggle('chosen',k===pickedColor);b.onclick=()=>{pickedColor=k;paintPickers()};c.append(b)})}
function editApp(a){if(!canChange())return;selectedId=a?.id??null;pickedIcon=a?.icon??'grid';pickedColor=a?.color??palette[0];$('#dialogTitle').textContent=a?'Редактировать приложение':'Новое приложение';$('#appName').value=a?.name??'';$('#appUrl').value=a?.url??'';$('#formError').textContent='';$('#remove').hidden=!a;paintPickers();$('#appDialog').showModal()}
$('#appForm').onsubmit=e=>{e.preventDefault();if(!canChange())return;try{const name=$('#appName').value.trim();if(!name)throw Error('Укажи название.');const url=validURL($('#appUrl').value);const a={id:selectedId||crypto.randomUUID(),name,url,icon:pickedIcon,color:pickedColor};if(selectedId){const i=apps.findIndex(v=>v.id===selectedId);if(i<0)throw Error('Плитка уже удалена на другом устройстве. Закрой окно.');if(apps[i].url!==url)windows.delete(selectedId);apps[i]=a}else{if(apps.length>=200)throw Error('Достигнут лимит 200 приложений.');apps.push(a)};const ok=save();render();$('#appDialog').close();if(ok)toast('Сохранено')}catch(err){$('#formError').textContent=err.message||'Проверь ссылку.'}};
$('#remove').onclick=()=>{if(!canChange())return;if(confirm('Удалить плитку? Само приложение не будет удалено.')){apps=apps.filter(a=>a.id!==selectedId);save();render();$('#appDialog').close()}};
$('#add').onclick=()=>editApp();$('#editToggle').onclick=()=>{if(!editing&&!canChange())return;editing=!editing;render()};
$('#settings').innerHTML=svg('settings');$('#settings').onclick=()=>{$('#launchMode').value=prefs.launch;$('#sizeMode').value=prefs.size;$('#settingsDialog').showModal()};
$('#launchMode').onchange=e=>{if(!canChange()){e.target.value=prefs.launch;return}prefs.launch=e.target.value;save();render()};$('#sizeMode').onchange=e=>{if(!canChange()){e.target.value=prefs.size;return}prefs.size=e.target.value;save();render()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.close).close());
$('#help').onclick=()=>$('#helpDialog').showModal();
$('#export').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,apps,prefs},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='JARVIS_HUB_backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('#import').onclick=()=>$('#importFile').click();$('#importFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>256000)throw Error('Файл слишком большой.');const data=JSON.parse(await f.text());if(!Array.isArray(data.apps)||data.apps.length>200)throw Error('Неверный формат файла.');const list=data.apps.map(a=>{if(typeof a.name!=='string'||!a.name.trim()||typeof a.url!=='string')throw Error('Неверная запись.');return{id:crypto.randomUUID(),name:a.name.trim().slice(0,60),url:validURL(a.url),icon:icons[a.icon]?a.icon:'grid',color:palette.includes(a.color)?a.color:palette[0]}});if(!canChange())return;if(!confirm('Заменить текущий список приложений импортированным?'))return;apps=list;windows.clear();if(data.prefs){prefs.launch=data.prefs.launch==='same'?'same':'reuse';prefs.size=data.prefs.size==='large'?'large':'normal';prefs.theme=['blue','green','purple'].includes(data.prefs.theme)?data.prefs.theme:'blue'}const ok=save();render();$('#settingsDialog').close();if(ok)toast('Список импортирован')}catch(err){toast('Импорт: '+err.message)}finally{e.target.value=''}};
function network(){const online=navigator.onLine;$('#network').textContent=online?'ONLINE':'OFFLINE';$('#networkDot').classList.toggle('offline',!online)}window.addEventListener('online',network);window.addEventListener('offline',network);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('#install').hidden=false;$('#help').hidden=true});
$('#install').onclick=async()=>{if(!deferredInstall)return;await deferredInstall.prompt();deferredInstall=null;$('#install').hidden=true;$('#help').hidden=false};
window.addEventListener('appinstalled',()=>{$('#install').hidden=true;$('#help').hidden=true});
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('#help').hidden=true;
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
render();network();
