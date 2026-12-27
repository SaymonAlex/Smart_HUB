'use strict';
// JARVIS HUB — Firebase synchronization. Guest and account data are separate.
(()=>{
const cfg=window.JARVIS_FIREBASE_CONFIG||{};
const configured=Boolean(cfg.apiKey&&cfg.authDomain&&cfg.databaseURL&&cfg.projectId&&cfg.appId);
const prefix='jarvis.hub.cloud.'+(cfg.projectId||'unset')+'.';
const marker=prefix+'session';
const fallbackPrefs={launch:'reuse',size:'normal',theme:'blue'};
let guest={apps:structuredClone(apps),prefs:{...prefs}};
let auth,db,api,ref,stopValue,stopConnection,uid=null,connected=false,ready=false,pending=false,confirmed=null,latest=null,generation=0,starting=configured,loadError='',initializing=false,emptySeen=false;
function normalize(data){
 if(!data||!Array.isArray(data.apps)||data.apps.length>200)throw Error('Неверный список приложений');
 const seen=new Set();
 const list=data.apps.map(a=>{
  if(!a||typeof a.id!=='string'||!a.id||a.id.length>100||seen.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>60||typeof a.url!=='string')throw Error('Некорректная плитка');
  seen.add(a.id);return {id:a.id,name:a.name,url:validURL(a.url),icon:Object.hasOwn(icons,a.icon)?a.icon:'grid',color:palette.includes(a.color)?a.color:palette[0]};
 });
 return {apps:list,prefs:{launch:data.prefs?.launch==='same'?'same':'reuse',size:data.prefs?.size==='large'?'large':'normal',theme:['blue','green','purple'].includes(data.prefs?.theme)?data.prefs.theme:'blue'}};
}
function readState(v){if(!v||!Number.isSafeInteger(v.revision)||v.revision<1||typeof v.payload!=='string')throw Error('Неверные облачные данные');return {...normalize(JSON.parse(v.payload)),revision:v.revision}}
function makeState(data,revision){const payload=JSON.stringify(normalize(data));if(payload.length>220000)throw Error('Слишком большой список');return {revision,payload}}
function cacheKey(id){return prefix+'cache.'+id}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
function forget(k){try{localStorage.removeItem(k)}catch{}}
function snapshot(){return {apps:structuredClone(apps),prefs:{...prefs}}}
function apply(data,closeEditor=false){
 const nextApps=structuredClone(data.apps);for(const [id,item] of windows)if(!nextApps.some(a=>a.id===id&&a.url===item.url))windows.delete(id);apps=nextApps;prefs={...fallbackPrefs,...data.prefs};
 if(closeEditor&&$('#appDialog').open){$('#appDialog').close();toast('Список обновлён с другого устройства.')}
 render();$('#launchMode').value=prefs.launch;$('#sizeMode').value=prefs.size;
}
function status(){
 let text,action,state;
 if(!configured){text='Локально · Firebase не настроен';action='Настройка';state='local'}
 else if(starting){text='Подключение к Firebase…';action='Аккаунт';state='pending'}
 else if(loadError){text=loadError;action='Аккаунт';state='error'}
 else if(!uid){text='Локально · вход не выполнен';action='Войти';state='local'}
 else if(pending){text='Сохранение в облако…';action='Аккаунт';state='pending'}
 else if(!connected){text='Офлайн · облако недоступно';action='Аккаунт';state='error'}
 else if(!ready){text='Загрузка облачного списка…';action='Аккаунт';state='pending'}
 else{text='Firebase · синхронизировано';action='Аккаунт';state='ok'}
 $('#cloudStatus').textContent=text;$('#cloudDot').dataset.state=state;$('#cloudAction').textContent=action;
 if($('#accountDialog').open)updateAccount();
}
function updateAccount(){
 $('#loginForm').hidden=!(configured&&auth&&!uid&&!starting);$('#logout').hidden=!uid||!auth;$('#logout').disabled=pending;
 $('#retryCloud').hidden=!(configured&&loadError&&!auth);
 $('#accountInfo').textContent=!configured?'Заполни firebase-config.js параметрами своего веб-приложения. Инструкция в архиве.':uid?(auth?.currentUser?.email||'Облачный аккаунт')+' · '+$('#cloudStatus').textContent:auth?'Войди с Email и паролем, созданными в Firebase Authentication.':'Подключение ещё недоступно. Проверь сеть и конфигурацию.';
}
function canChange(){
 if(starting||uid&&(!ready||!connected||pending||loadError)){toast('Дождись подключения и синхронизации. Открывать сохранённые ссылки можно.');return false}
 return true;
}
function accept(d,close=false){confirmed=d;ready=true;store(cacheKey(uid),d);apply(d,close);status()}
function disconnect(){stopValue?.();stopConnection?.();stopValue=stopConnection=null;ref=null;ready=false;connected=false;pending=false;confirmed=null;latest=null;initializing=false;emptySeen=false}
function errorText(e){let c=e?.code||'';return ({'auth/invalid-credential':'Неверный Email или пароль.','auth/wrong-password':'Неверный пароль.','auth/user-not-found':'Пользователь не найден.','auth/network-request-failed':'Нет связи с Firebase.','auth/too-many-requests':'Слишком много попыток. Попробуй позже.','auth/operation-not-allowed':'Включи Email/Password в Firebase.'})[c]||e?.message||'Ошибка Firebase.'}
async function seed(id,token){
 if(initializing||!connected||ready)return;initializing=true;
 if(!confirm('Облако пока пустое. Перенести в него список с этого устройства? ('+guest.apps.length+' плиток)\nОтмена — выход без изменений.')){
  if(token===generation)await api.signOut(auth);return;
 }
 try{
  const seedData=makeState(guest,1);
  const res=await api.runTransaction(ref,current=>current===null?seedData:undefined,{applyLocally:false});
  if(token!==generation)return;
  const val=res.snapshot.val();if(val)accept(readState(val));else throw Error('Не удалось создать список');
 }catch(e){if(token===generation){loadError='Ошибка облака';toast(errorText(e));status()}}
 finally{if(token===generation)initializing=false}
}
function onUser(user){
 const token=++generation;disconnect();starting=false;loadError='';
 if(!user){if(uid)forget(cacheKey(uid));uid=null;forget(marker);apply(guest,true);status();return}
 uid=user.uid;store(marker,uid);const c=load(cacheKey(uid),null);
 if(c){try{confirmed={...normalize(c),revision:c.revision};apply(confirmed,true)}catch{apply({apps:[],prefs:fallbackPrefs},true)}}
 else apply({apps:[],prefs:fallbackPrefs},true);
 const id=uid;ref=api.ref(db,'hubUsers/'+uid+'/state');
 stopConnection=api.onValue(api.ref(db,'.info/connected'),snap=>{if(token!==generation)return;connected=snap.val()===true;if(connected&&emptySeen&&!ready&&!loadError)seed(id,token);status()});
 stopValue=api.onValue(ref,snap=>{
  if(token!==generation)return;
  try{
   const value=snap.val();
   if(value===null){emptySeen=true;if(!ready)seed(id,token);else{ready=false;loadError='Облачный список удалён';status()}return}
   emptySeen=false;const data=readState(value);
   if(pending){if(!latest||data.revision>=latest.revision)latest=data;return}
   if(!confirmed||data.revision>=confirmed.revision||!ready){loadError='';accept(data,ready&&data.revision!==confirmed?.revision)}
  }catch(e){loadError='Ошибка данных';ready=false;status();toast(errorText(e))}
 },e=>{if(token!==generation)return;ready=false;loadError='Нет доступа к Firebase';status();toast('Проверь Database Rules. '+errorText(e))});
 status();
}
async function saveCloud(){
 if(!uid||!ready||!connected||pending||!confirmed){if(confirmed)apply(confirmed);status();return}
 const token=generation,base=confirmed.revision,old=confirmed;pending=true;latest=null;status();
 try{
  const proposed=makeState(snapshot(),base+1);
  const result=await api.runTransaction(ref,current=>current&&current.revision===base?proposed:undefined,{applyLocally:false});
  if(token!==generation)return;
  const remote=result.snapshot.val();if(!remote)throw Error('Облачный список отсутствует');
  let data=readState(remote);if(latest&&latest.revision>data.revision)data=latest;
  accept(data);toast(result.committed?'Сохранено в Firebase':'Изменения с другого устройства. Повтори правку.');
 }catch(e){if(token===generation){accept(latest||old);toast('Не сохранено: '+errorText(e))}}
 finally{if(token===generation){pending=false;latest=null;status()}}
}
window.hubCloud={active:()=>!!uid,canChange,save:saveCloud};
$('#account').innerHTML=svg('user');
function showAccount(){$('#accountError').textContent='';$('#accountDialog').showModal();updateAccount()}
$('#account').onclick=showAccount;$('#cloudAction').onclick=showAccount;
$('#loginForm').onsubmit=async e=>{e.preventDefault();if(!auth)return;$('#loginButton').disabled=true;$('#accountError').textContent='';guest=snapshot();try{await api.signInWithEmailAndPassword(auth,$('#loginEmail').value.trim(),$('#loginPassword').value);$('#accountDialog').close()}catch(err){$('#accountError').textContent=errorText(err)}finally{$('#loginPassword').value='';$('#loginButton').disabled=false}};
$('#logout').onclick=async()=>{if(!auth||pending)return;try{await api.signOut(auth);$('#accountDialog').close()}catch(e){$('#accountError').textContent=errorText(e)}};
$('#retryCloud').onclick=()=>location.reload();
async function init(){
 if(!configured){starting=false;status();return}
 const last=load(marker,null);
 if(typeof last==='string'&&last){const c=load(cacheKey(last),null);if(c){try{const data=normalize(c);uid=last;confirmed={...data,revision:c.revision};apply(data)}catch{}}}
 status();
 try{
  const base='https://www.gstatic.com/firebasejs/13.5.1/';
  const [appSDK,authSDK,dbSDK]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]);
  api={...authSDK,...dbSDK};const fb=appSDK.initializeApp(cfg);
  auth=api.getAuth(fb);db=api.getDatabase(fb);
  await api.setPersistence(auth,api.browserLocalPersistence);
  api.onAuthStateChanged(auth,onUser,e=>{starting=false;loadError='Ошибка авторизации';status();toast(errorText(e))});
 }catch(e){starting=false;loadError='Firebase недоступен';status();toast(errorText(e))}
}
init();
})();
