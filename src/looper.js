/* Looper Zone shared frame v2: storage, themes, cat banner, tabs, settings, backup, sheets.
   APP.tabs: id:[title, line under it, view function, true for a page with a back button, function for a pencil button on that page].
   APP.news: lines shown once after an update. APP.extra() and APP.bindExtra(): more settings. upCard(): put it in the first tab. Load after cat.js, icons.js and when.js. The app file then defines: APP, EMPTY(), clean(o), alarms(), and calls boot(). */
const $=s=>document.querySelector(s),SITE='https://looper-zone.github.io/',app=window.Android,view=$('#view'),dlg=$('#dlg');
const D=['S','M','T','W','T','F','S'],DN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],M=['January','February','March','April','May','June','July','August','September','October','November','December'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const date=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const add=(k,n)=>{const d=date(k);d.setDate(d.getDate()+n);return key(d)};
const today=()=>key(new Date()),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const at=(k,t)=>{const d=date(k),[h,m]=t.split(':');d.setHours(+h,+m,0,0);return d.getTime()};
const some=(n,w,ws)=>n+' '+(n===1?w:ws||w+'s');
const dayName=k=>{const t=today(),d=date(k);return k===t?'Today':k===add(t,-1)?'Yesterday':DN[d.getDay()].slice(0,3)+', '+d.getDate()+' '+M[d.getMonth()].slice(0,3)};
const isDay=k=>/^\d{4}-\d\d-\d\d$/.test(k)&&key(date(k))===k,isTime=t=>/^\d\d:\d\d$/.test(t);
const ic=d=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,TICK=ic('M5 13l5 5L20 7'),L=ic('M15 5l-7 7 7 7'),R=ic('M9 5l7 7-7 7'),PLUS=ic('M12 5v14M5 12h14'),CROSS=ic('M6 6l12 12M18 6L6 18');
const LOGO=`<svg viewBox="80 95 840 1065" fill="currentColor" aria-hidden="true"><path d="${LZ}"/></svg>`;
const tile=n=>`<span class="em" aria-hidden="true">${icon(n)}</span>`,ring=(n,p)=>`<span class="lz-ring" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/>${p>0?`<circle class="p" cx="26" cy="26" r="23" stroke-dasharray="${(Math.min(1,p)*144.5).toFixed(1)} 200"/>`:''}</svg>${icon(n)}</span>`;
const NOTE=app?'':'<p class="note" style="margin:6px 2px 10px">Notifications come only in the Android app.</p>';
const SET=e=>({eve:e,theme:'bw',look:'light',cat:'Loopy',show:true,mark:1}),pick=a=>a[Math.floor(Math.random()*a.length)];
let S,tab,prev,seen=today();
function cleanSet(q,out){q=q||{};if(q.eve===''||isTime(q.eve))out.eve=q.eve;if(THEMES[q.theme])out.theme=q.theme;if(q.look==='light'||q.look==='dark'||(q.look==='auto'&&q.mark))out.look=q.look;/* before 'mark', auto was the default and not a choice; the default is light now */if(typeof q.cat==='string')out.cat=q.cat.slice(0,14);if(q.show===false)out.show=false;if(isDay(String(q.upd))||q.upd==='off')out.upd=q.upd;if(typeof q.ver==='string')out.ver=q.ver.slice(0,12)}
function save(){let ok=true;try{localStorage.setItem(APP.key,JSON.stringify(S))}catch(e){ok=false;toast('Could not save. Phone storage may be full.')}
  if(app&&app.setReminders)app.setReminders(JSON.stringify(alarms()));return ok}
let tt;function toast(m){(dlg.open?dlg:document.body).append($('#toast'));$('#toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',3500)}
const ask=()=>{if(app&&app.askNotify)app.askNotify()},buzz=()=>{if(navigator.vibrate)navigator.vibrate(15)};
function saveText(name,text,type){if(app&&app.saveFile)return app.saveFile(name,text);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}

const mq=matchMedia('(prefers-color-scheme: light)');
function paint(){const light=S.set.look==='light'||(S.set.look==='auto'&&mq.matches),v=themeVars(S.set.theme,light),r=document.documentElement;
  for(const k in v)r.style.setProperty('--'+k,v[k]);r.style.colorScheme=light?'light':'dark';$('meta[name=theme-color]').content=v.bg;if(app&&app.setBars)app.setBars(v.bg,v.card,light)}
mq.addEventListener('change',()=>paint());
const catName=()=>S.set.cat||'Your cat';
let say='',squish=false,sayT;
function speak(t){say=t;clearTimeout(sayT);sayT=setTimeout(()=>{say='';if(tab!=='settings')render()},2600)}
function stage(mood,big,text){const cat=S.set.show,h=`<div class="lz-stage ${squish?'squish':''} ${cat?'':'nocat'}">${mood===2&&cat?Array.from({length:14},(_,i)=>`<i class="lz-paper" style="left:${i*7.2+1}%;background:${['#ffd04a','#ff8f8f','#8fd3ff','#7fe0b8'][i%4]};animation-delay:${(i*.37%1.6).toFixed(2)}s"></i>`).join(''):''}<p><b>${esc(big)}</b><span>${esc(say||text)}</span></p>${cat?`<button data-cat aria-label="Pat ${esc(catName())}">${catSVG(mood,THEMES[S.set.theme].slice(7,10),'',APP.hold)}</button>`:''}</div>`;squish=false;return h}

const MENU=$('#menu').innerHTML;
function render(){const T=APP.tabs[tab]||['Settings','',vSettings];
  const sub=tab==='settings'||!!T[3];$('#ttl').textContent=T[0];$('#sum').textContent=T[1];$('#sum').hidden=!T[1];$('#back').hidden=!sub;$('#tabs').hidden=sub;$('#menu').hidden=sub&&!T[4];$('#menu').innerHTML=T[4]?icon('pencil'):MENU;$('#menu').setAttribute('aria-label',T[4]?'Edit':'Settings');document.body.classList.toggle('nonav',sub);
  document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const ae=document.activeElement,on=ae&&view.contains(ae),atts=on?[...ae.attributes].filter(a=>a.name.startsWith('data-')):[],fid=on&&ae.id,pos=on&&ae.type==='text'?ae.selectionStart:null;
  view.innerHTML=T[2]();if(tab==='settings')bindSettings();if(APP.after)APP.after();
  const e=fid?document.getElementById(fid):atts.length?view.querySelector(atts.map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join('')):null;
  if(e){e.focus({preventScroll:true});if(pos!==null&&e.setSelectionRange)e.setSelectionRange(pos,pos)}}
function go(t){say='';if(tab!=='settings')prev=tab;tab=t;render();scrollTo(0,0)}

function vSettings(){const m=APP.remind;return`${APP.extra?APP.extra():''}<h2 class="sec">Theme</h2><div class="themes">${Object.entries(THEMES).map(([k,x])=>`<button class="lz-card" data-theme="${k}" aria-pressed="${k===S.set.theme}"><i style="background:${k==='bw'?'linear-gradient(90deg,#17181a 50%,#fff 50%)':x[7]};color:${x[9]}">${k===S.set.theme&&k!=='bw'?TICK:''}</i>${x[0]}</button>`).join('')}</div>
  <h2 class="sec">Look</h2><div class="lz-seg">${[['light','Light'],['dark','Dark'],['auto','Same as phone']].map(([k,l])=>`<button data-look="${k}" aria-pressed="${k===S.set.look}">${l}</button>`).join('')}</div>
  <h2 class="sec">Your cat</h2><label class="lz-card set"><span style="flex:none">Name</span><input class="lz-input" id="cn" maxlength="14" value="${esc(S.set.cat)}" autocomplete="off"></label>
  <label class="lz-card set"><span>Show the cat</span><input type="checkbox" class="lz-switch" id="cs" ${S.set.show?'checked':''}></label>
  ${m?`<h2 class="sec">Reminders</h2><label class="lz-card set"><span>${m[0]}<small>${m[1]}</small></span><input type="checkbox" class="lz-switch" id="eo" ${S.set.eve?'checked':''}></label><label class="lz-card set" ${S.set.eve?'':'hidden'} id="ew"><span style="flex:none">Time</span>${WHEN.time('et',S.set.eve||m[2],m[0])}</label>${NOTE}`:''}
  ${APP.backup===false?'':`<h2 class="sec">Backup</h2><p class="note" style="margin:0 2px 10px">Your data stays only on this phone. Save a backup before you change phones. Restoring replaces everything now in the app.</p><div class="act"><button class="lz-btn main" id="bs">Save backup</button><button class="lz-btn" id="br">Restore</button></div>`}
  <h2 class="sec">About</h2><div class="lz-card set" style="cursor:default">${LOGO}<span>Made by Looper Zone<small>Free, no ads, no login. Version ${APP.version}</small></span></div><a class="lz-card set site" href="${SITE}" ${app?'':'target="_blank" rel="noopener"'}><span>More free apps<small>${SITE.replace(/^https:\/\/|\/$/g,'')}</small></span>${ic('M7 17L17 7M9 7h8v8')}</a>${app?`<a class="lz-card set site" href="${upURL()}"><span>Check for a new version<small>Opens our website</small></span>${ic('M7 17L17 7M9 7h8v8')}</a><label class="lz-card set"><span>Remind me to check<small>Every 2 months</small></span><input type="checkbox" class="lz-switch" id="uo" ${S.set.upd==='off'?'':'checked'}></label>`:''}${APP.about||''}`}
function bindSettings(){if(APP.bindExtra)APP.bindExtra();if($('#uo'))$('#uo').onchange=e=>{S.set.upd=e.target.checked?add(today(),60):'off';save()};
  $('#cn').oninput=e=>{S.set.cat=e.target.value.trim();save()};$('#cs').onchange=e=>{S.set.show=e.target.checked;save()};
  if($('#eo'))$('#eo').onchange=$('#et').onchange=()=>{const on=$('#eo').checked;S.set.eve=on?$('#et').value||APP.remind[2]:'';$('#ew').hidden=!on;save();if(on)ask()};
  if($('#bs')){$('#br').onclick=()=>$('#file').click();$('#bs').onclick=()=>saveText(APP.id+'-backup-'+today()+'.json',JSON.stringify({app:APP.id,...S}),'application/json')}}
if($('#file'))$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let n;try{n=clean(JSON.parse(await f.text()))}catch(_){return toast(`That file is not a ${APP.name} backup.`)}
  S=n;if(APP.start)APP.start();if(save())toast('Backup restored');paint();render()};

function openD(html,label,stay){const ae=dlg.open&&dlg.contains(document.activeElement)?document.activeElement:null,at=ae?[...ae.attributes].filter(a=>a.name.startsWith('data-')):[],y=stay?dlg.scrollTop:0;document.body.append($('#toast'));
  dlg.innerHTML=html;label?dlg.setAttribute('aria-label',label):dlg.removeAttribute('aria-label');if(!dlg.open)dlg.showModal();dlg.scrollTop=y;
  const e=ae&&(ae.id?document.getElementById(ae.id):at.length?dlg.querySelector(at.map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join('')):null);if(e&&dlg.contains(e))e.focus({preventScroll:true})}
const closeD=()=>{if(dlg.open)dlg.close()};dlg.addEventListener('close',()=>document.body.append($('#toast')));
/* the Android app has no internet, so it cannot know about a new version: the website can tell */
const upURL=()=>SITE+APP.id+'/?v='+APP.version,upCard=()=>app&&isDay(S.set.upd||'')&&S.set.upd<=today()?`<div class="lz-card up"><span><b>Is there a new version?</b><small>Your data stays as it is</small></span><a class="lz-btn main" href="${upURL()}" data-upx>Check</a><button class="lz-icon" data-upx aria-label="Not now">${CROSS}</button></div>`:'';
/* a delete button that needs a second tap */
function sure(b,text,run){b.onclick=()=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent=text;return}run()}}
dlg.addEventListener('click',e=>{const b=e.target.closest('button');if(e.target===dlg||(b&&'close'in b.dataset))closeD()});
view.addEventListener('click',e=>{if(e.target.closest('[data-upx]')){S.set.upd=add(today(),60);save();setTimeout(render,300);return}const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('cat'in d){squish=true;speak(pick(['Purrr...','Hehe, that tickles!',`I'm ${catName()}!`,...APP.lines]));buzz();render()}
  else if(d.theme){S.set.theme=d.theme;save();paint();render()}
  else if(d.look){S.set.look=d.look;save();paint();render()}
  else if(APP.click)APP.click(d,b)});
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;b.id==='new'?APP.add():go(b.dataset.tab)};
$('#menu').onclick=()=>{const T=APP.tabs[tab];T&&T[4]?T[4]():go('settings')};$('#back').onclick=()=>{lzBack();scrollTo(0,0)};
window.lzBack=()=>{if(WHEN.close())return true;if(dlg.open){closeD();return true}if(APP.back&&APP.back())return true;if(tab==='settings'){tab=prev;render();return true}const f=Object.keys(APP.tabs)[0];if(tab!==f){go(f);return true}return false};
document.addEventListener('visibilitychange',()=>{if(document.hidden||seen===today())return;seen=today();if(APP.start)APP.start();save();if(tab!=='settings'&&!dlg.open)render()});
function boot(){S=EMPTY();try{const r=localStorage.getItem(APP.key);if(r)S=clean(JSON.parse(r))}catch(e){}
  tab=prev=Object.keys(APP.tabs)[0];if(!S.set.upd)S.set.upd=add(today(),60);if(APP.start)APP.start();paint();render();
  if(APP.news&&S.set.ver&&S.set.ver!==APP.version)openD(`<h2>What is new</h2><ul class="news">${APP.news.map(n=>`<li>${n}</li>`).join('')}</ul><button class="lz-btn main wide" data-close>Nice</button>`,'What is new');S.set.ver=APP.version;save();
  if(!app&&'serviceWorker'in navigator&&$('link[rel=manifest]'))navigator.serviceWorker.register('sw.js').catch(()=>{})}
