/* PDF Tools. Everything happens on the phone. lib.js holds three engines: qpdf (join, split, turn, lock), pdf-lib (photo PDFs, smaller pictures) and PDF.js (draws pages). */
const EMPTY=()=>({v:1,set:SET('')}),clean=o=>{const out=EMPTY();cleanSet(o.set,out.set);return out},alarms=()=>[];
const TOOLS={photos:['Photos to PDF','Photos or papers in one PDF','photo'],join:['Join','Put PDFs together','files'],split:['Split','Take out some pages','scissors'],arrange:['Arrange pages','Move, turn or delete','arrows-sort'],small:['Make smaller','For email and forms','arrows-minimize'],lock:['Password','Add or remove a password','lock']};
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1),TOUCH=matchMedia('(pointer: coarse)').matches;
const LIMIT=200*1048576,PDF='application/pdf';
const size=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(n<10485760?1:0)+' MB',pages=n=>some(n,'page');
const base=n=>String(n).replace(/\.pdf$/i,'').replace(/[\u0000-\u001f\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim().slice(0,80).trim()||'PDF';
const stamp=()=>{const d=new Date;return d.getDate()+' '+M[d.getMonth()].slice(0,3)+' '+d.getFullYear()};
const fail=c=>Object.assign(Error(c),{code:c});

/* ---------- engine ---------- */
let lib;const engine=()=>window.PDFX?Promise.resolve():lib||(lib=new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib.js?v='+APP.version;s.onload=ok;s.onerror=()=>{lib=null;no(fail('engine'))};document.head.append(s)}));
/* runs qpdf commands on in-memory files in a fresh engine, so memory is given back after every job */
async function qpdf(files,cmds,step){await engine();const said=[],m=await PDFX.qpdf(s=>said.push(s)),res=[];for(const n in files)m.FS.writeFile(n,files[n]);
  for(const c of cmds){let r;said.length=0;try{r=m.callMain(c)}catch(e){r=e&&e.status!==undefined?e.status:9}
    if(r!==0&&r!==3)throw fail(/invalid password/.test(said.join(' '))?'password':'bad');const out=c[c.length-1];res.push(m.FS.readFile(out));m.FS.unlink(out);if(step)await step(res.length,cmds.length)}return res}
const bytes=async b=>new Uint8Array(await b.arrayBuffer());
/* opens a PDF; asks for its password when it has one */
async function load(blob,name){if(blob.size>LIMIT)throw fail('big');await engine();let doc;const b=await bytes(blob);
  try{doc=await PDFX.open(b).promise}catch(e){if(e&&e.name==='PasswordException'){const u=await unlock(name,blob);if(!u)throw fail('stop');return{...await load(u,name),was:true}}throw fail('bad')}
  return{id:uid(),name:base(name),blob,doc,n:doc.numPages}}
function unlock(name,blob){busyOff();return new Promise(ok=>{let got=null;
  openD(`<h2>This PDF has a password</h2><form id="uf"><p class="note" style="margin-bottom:12px">${esc(base(name))}</p>${pwBox('Password')}<p class="err" id="ue" role="alert"></p><div class="act"><button type="button" class="lz-btn" data-close>Cancel</button><button class="lz-btn main">Open</button></div></form>`);bindPw();$('#pw').focus();
  dlg.addEventListener('close',()=>ok(got),{once:true});
  $('#uf').onsubmit=async e=>{e.preventDefault();const p=$('#pw').value;if(!p)return $('#ue').textContent='Enter the password.';
    try{got=new Blob(await qpdf({i:await bytes(blob)},[['i','--password='+p,'--decrypt','o']]),{type:PDF});closeD()}catch(x){$('#ue').textContent=x.code==='password'?'Wrong password. Try again.':'Could not open this PDF.'}}})}
const pwBox=l=>`<div class="pw"><input class="lz-input" id="pw" type="password" maxlength="60" placeholder="${l}" aria-label="${l}" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="button" id="ps" aria-pressed="false">Show</button></div>`;
const bindPw=()=>$('#ps').onclick=e=>{const i=$('#pw'),on=i.type==='password';i.type=on?'text':'password';e.target.textContent=on?'Hide':'Show'};

/* ---------- work in progress ---------- */
let stopped=false;const bz=$('#busy');
const tick=()=>new Promise(r=>{const t=setTimeout(r,120);requestAnimationFrame(()=>setTimeout(()=>{clearTimeout(t);r()},0))});
const busyOff=()=>{if(bz.open)bz.close()};
async function busy(text,run){stopped=false;closeD();toast('');bz.innerHTML=`<div class="yay">${catSVG(1,THEMES[S.set.theme].slice(7,10),'',APP.hold)}</div><b>${text}</b><div class="lz-bar"><i style="width:4%"></i></div><button class="lz-btn">Stop</button>`;bz.querySelector('.yay').hidden=!S.set.show;bz.querySelector('button').onclick=()=>{stopped=true;bz.querySelector('b').textContent='Stopping...'};
  if(!bz.open)bz.showModal();await tick();
  const step=async(n,of)=>{if(stopped)throw fail('stop');const i=bz.querySelector('i');if(i)i.style.width=Math.max(4,n/of*100)+'%';await tick()};
  try{return await run(step)}catch(e){const c=e&&e.code;if(c!=='stop')toast({bad:'This file is damaged or is not a PDF.',big:'This file is over 200 MB. That is too big for this app.',engine:'Could not start. Close the app and open it again.',photo:'This photo could not be opened.',disk:'Could not write the file. Phone storage may be full.'}[c]||'Could not finish. The file may be too big for this phone.');if(!c)console.error(e);return null}finally{busyOff()}}
bz.addEventListener('cancel',e=>e.preventDefault());

/* ---------- My files (kept in the phone's own storage) ---------- */
let files=[];const DB=new Promise((ok,no)=>{try{const r=indexedDB.open('lz-pdf',1);r.onupgradeneeded=()=>{r.result.createObjectStore('info',{keyPath:'id'});r.result.createObjectStore('data')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}});DB.catch(()=>{});
const db=async(mode,run)=>{const d=await DB;return new Promise((ok,no)=>{const t=d.transaction(['info','data'],mode),q=run(t.objectStore('info'),t.objectStore('data'));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error||Error('db'))})};
const info=r=>({id:r.id,name:r.name,size:r.size,n:r.n,at:r.at,locked:!!r.locked});
const free=(name,id)=>{const has=n=>files.some(f=>f.id!==id&&f.name.toLowerCase()===n.toLowerCase());if(!has(name))return name;for(let i=2;;i++)if(!has(name+' '+i))return name+' '+i};
async function keep(name,data,n,locked){const r={id:uid(),name:free(base(name)),size:data.length,n,at:Date.now(),locked,blob:new Blob([data],{type:PDF})};files.unshift(r);
  try{await db('readwrite',(i,d)=>{i.put(info(r));d.put(r.blob,r.id)});if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){r.tmp=true}return r}
const blobOf=async r=>r.blob||(r.blob=await db('readonly',(i,d)=>d.get(r.id)));
async function drop(r){files=files.filter(f=>f!==r);if(!r.tmp)await db('readwrite',(i,d)=>{i.delete(r.id);d.delete(r.id)}).catch(()=>{})}
async function send(how,list){
  if(app&&app.fileStart){return busy(how==='share'?'Getting it ready...':'Saving...',async step=>{const all=list.reduce((a,r)=>a+r.size,0)||1,C=786432;let done=0;
      for(const r of list){const b=await blobOf(r);if(!app.fileStart(r.name+'.pdf',r===list[0]))throw fail('disk');
        for(let o=0;o<b.size;o+=C){const u=await new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result);f.onerror=()=>no(f.error);f.readAsDataURL(b.slice(o,o+C))});if(!app.fileChunk(u.slice(u.indexOf(',')+1)))throw fail('disk');done+=C;await step(Math.min(done,all),all)}
        if(!app.fileEnd())throw fail('disk')}
      app.fileSend(how)})}
  if(how==='share'){const fs=list.map(r=>new File([r.blob],r.name+'.pdf',{type:PDF}));if(navigator.canShare&&navigator.canShare({files:fs}))return navigator.share({files:fs}).catch(e=>{if(e.name!=='AbortError')toast('Could not share. Try again.')});toast('Sharing does not work in this browser, so it was downloaded.')}
  for(const r of list){const a=document.createElement('a');a.href=URL.createObjectURL(r.blob);a.download=r.name+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);if(list.length>1)await new Promise(k=>setTimeout(k,350))}}

/* ---------- choosing files ---------- */
let picked;function pickFile(kind,then,how){const i=$('#pick');i.value='';i.accept=kind==='photo'?'image/*':PDF+',.pdf';i.multiple=how==='many';how==='camera'?i.setAttribute('capture','environment'):i.removeAttribute('capture');picked=then;i.click()}
$('#pick').onchange=e=>{const l=[...e.target.files];if(l.length&&picked)picked(l)};
/* tool button: photos come from the gallery or camera, PDFs from the phone or from My files */
function choose(tool){const t=TOOLS[tool],many=tool==='join',add=job&&job.tool===tool;const run=l=>add?addTo(l):start(tool,l);
  if(tool==='photos'){const go=how=>pickFile('photo',run,how);if(!TOUCH||IOS)return go('many');openD(`<h2>${add?'Add photos':t[0]}</h2><div class="stack"><button class="lz-card en" id="cg">${tile('photo')}<span><b>Choose photos</b><small>You can pick many at once</small></span></button><button class="lz-card en" id="cc">${tile('camera')}<span><b>Use the camera</b><small>For papers, bills and notes</small></span></button></div><button class="lz-btn wide" data-close>Cancel</button>`);
    $('#cg').onclick=()=>{closeD();go('many')};$('#cc').onclick=()=>{closeD();go('camera')};return}
  const phone=()=>pickFile('pdf',run,many?'many':'one'),mine=files.slice(0,8);if(!mine.length)return phone();
  openD(`<h2>${many?'Choose PDFs':'Choose a PDF'}</h2><button class="lz-card en" id="cg">${tile('folder')}<span><b>From this phone</b><small>${many?'You can pick many at once':'Downloads, WhatsApp and more'}</small></span></button><h2 class="sec sm">My files</h2>${mine.map(r=>row(r,'data-mine')).join('')}<button class="lz-btn wide" data-close>Cancel</button>`);
  $('#cg').onclick=()=>{closeD();phone()};dlg.querySelectorAll('[data-mine]').forEach(b=>b.onclick=async()=>{const r=files.find(f=>f.id===b.dataset.mine);closeD();run([asFile(r,await blobOf(r))])})}
const asFile=(r,b)=>({blob:b,name:r.name});
const row=(r,a)=>`<button class="lz-card en" ${a}="${r.id}">${tile(r.locked?'lock':'file-text')}<span><b>${esc(r.name)}</b><small>${pages(r.n)}, ${size(r.size)}, ${dayName(key(new Date(r.at)))}</small></span></button>`;

/* ---------- a job: one tool working on some files ---------- */
let job=null,sel=new Set,seq=0;
const opt={page:'a4',q:1,cut:'pick',each:1,target:0};
const LEAVE=()=>{if(!job)return;for(const f of job.files||[])if(f.doc)f.doc.destroy().catch(()=>{});if(job.items)for(const i of job.items)if(i.cv)i.cv.width=0;job=null;sel.clear()};
function openJob(j,title,sub=''){LEAVE();job=j;APP.tabs[j.tool==='look'?'look':'work'].splice(0,2,title,sub);go(j.tool==='look'?'look':'work')}
const pageItems=f=>Array.from({length:f.n},(_,i)=>({id:'p'+ ++seq,f,page:i+1,rot:0}));
async function start(tool,list){
  if(tool==='photos'){const it=await busy('Opening your photos...',step=>photoItems(list,step));if(it&&it.length)openJob({tool,items:it,dirty:true},TOOLS.photos[0]);return}
  if(tool==='join'){const fs=await busy('Opening...',step=>openAll(list,step));if(fs&&fs.length)openJob({tool,files:fs,dirty:true},TOOLS.join[0]);return}
  const x=list[0],f=await busy('Opening...',()=>load(x.blob||x,x.name));if(!f)return;
  const j={tool,files:[f],f};if(tool==='split'||tool==='arrange')j.items=pageItems(f);openJob(j,tool==='look'?f.name:TOOLS[tool][0],tool==='look'?pages(f.n):f.name)}
async function openAll(list,step){const out=[];let bad=0;for(const x of list){try{out.push(await load(x.blob||x,x.name));if(!bz.open&&list.length>1)bz.showModal()}catch(e){if(e.code==='big')toast(`${base(x.name)} is over 200 MB. That is too big for this app.`);else if(e.code!=='stop')bad++;else if(stopped)throw e}await step(out.length,list.length)}
  if(bad)toast(bad===1&&list.length===1?'This file is damaged or is not a PDF.':`${some(bad,'file')} could not be opened.`);return out}
async function addTo(list){const j=job;if(j.tool==='photos'){const it=await busy('Opening your photos...',step=>photoItems(list,step));if(it&&job===j){j.items.push(...it);render()}}
  else{const fs=await busy('Opening...',step=>openAll(list,step));if(fs&&job===j){j.files.push(...fs);render()}}}

/* ---------- photos ---------- */
const picture=b=>new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(b);i.onload=()=>{i.free=()=>URL.revokeObjectURL(u);i.naturalWidth?ok(i):no(fail('photo'))};i.onerror=()=>{URL.revokeObjectURL(u);no(fail('photo'))};i.src=u});
/* draws a picture no larger than `max` on its long side, turned by rot, on white */
function draw(src,w,h,max,rot=0){const k=Math.min(1,max/Math.max(w,h)),a=Math.max(1,Math.round(w*k)),b=Math.max(1,Math.round(h*k)),c=document.createElement('canvas'),side=rot%180!==0;c.width=side?b:a;c.height=side?a:b;const x=c.getContext('2d');if(!x)throw Error('canvas');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.translate(c.width/2,c.height/2);x.rotate(rot*Math.PI/180);x.drawImage(src,-a/2,-b/2,a,b);return c}
const jpg=async(c,q)=>{const b=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(!b)throw Error('canvas');const u=await bytes(b);return u};
async function photoItems(list,step){const out=[];let bad=0;for(const f of list){try{const i=await picture(f);out.push({id:'p'+ ++seq,file:f,rot:0,cv:draw(i,i.naturalWidth,i.naturalHeight,240)});i.free()}catch(e){bad++}await step(out.length+bad,list.length)}
  if(bad)toast(`${some(bad,'photo')} could not be opened. Try a JPG or PNG.`);return out}
async function makePhotos(items,o,step){await engine();const d=await PDFX.PDFDocument.create(),[max,q]=[[1300,.62],[2200,.82],[4000,.92]][o.q];d.setTitle('Photos');d.setProducer('PDF Tools by Looper Zone');d.setCreator('PDF Tools by Looper Zone');
  for(let n=0;n<items.length;n++){const it=items[n],i=await picture(it.file),c=draw(i,i.naturalWidth,i.naturalHeight,max,it.rot);i.free();const w=c.width,h=c.height,data=await jpg(c,q);c.width=0;const img=await d.embedJpg(data),wide=w>h;
    if(o.page==='a4'){const P=wide?[841.89,595.28]:[595.28,841.89],k=Math.min((P[0]-40)/w,(P[1]-40)/h),p=d.addPage(P);p.drawImage(img,{x:(P[0]-w*k)/2,y:(P[1]-h*k)/2,width:w*k,height:h*k})}
    else{const k=Math.min((wide?841.89:595.28)/w,14000/h),p=d.addPage([w*k,h*k]);p.drawImage(img,{x:0,y:0,width:w*k,height:h*k})}
    await step(n+1,items.length+1)}
  return d.save()}

/* ---------- smaller ---------- */
const LV=[[2400,.82],[2000,.74],[1600,.66],[1300,.58],[1050,.5],[850,.42],[680,.36],[540,.3]];
/* camera details and colour profiles inside the picture are dropped, because PDF readers ignore them but browsers would turn or recolour the picture */
function bareJpeg(b){if(b[0]!==255||b[1]!==216)return null;const parts=[b.subarray(0,2)];let i=2,n=0,W=0,H=0;while(i<b.length-4){if(b[i]!==255)return null;const m=b[i+1];if(m===255){i++;continue}if(m===0xDA){parts.push(b.subarray(i));break}const len=b[i+2]<<8|b[i+3];if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC){H=b[i+5]<<8|b[i+6];W=b[i+7]<<8|b[i+8];n=b[i+9]}if(m!==0xE1&&m!==0xE2)parts.push(b.subarray(i,i+2+len));i+=2+len}return n===1||n===3?{blob:new Blob(parts,{type:'image/jpeg'}),W,H}:null}
function findPictures(d){const{PDFName:N,PDFRawStream,PDFArray,PDFNumber,PDFRef,PDFDict,PDFBool,decodePDFRawStream}=PDFX,cx=d.context,g=(x,k)=>x.lookup(N.of(k)),out=[],masks=new Set,num=x=>x instanceof PDFNumber?x.asNumber():0;
  const all=cx.enumerateIndirectObjects().filter(([,o])=>o instanceof PDFRawStream&&g(o.dict,'Subtype')===N.of('Image'));
  for(const[,o]of all)for(const k of['SMask','Mask']){const m=o.dict.get(N.of(k));if(m instanceof PDFRef)masks.add(m.toString())}
  const parts=c=>{if(c instanceof PDFArray&&c.size()===1)c=c.lookup(0);if(c===N.of('DeviceRGB'))return 3;if(c===N.of('DeviceGray'))return 1;if(c instanceof PDFArray){const t=c.lookup(0);if(t===N.of('CalRGB'))return 3;if(t===N.of('CalGray'))return 1;if(t===N.of('ICCBased')){const s=c.lookup(1);return s&&s.dict?num(g(s.dict,'N')):0}}return 0};
  for(const[ref,o]of all){const x=o.dict,w=num(g(x,'Width')),h=num(g(x,'Height')),len=o.contents.length;let f=g(x,'Filter');if(f instanceof PDFArray)f=f.size()===1?f.lookup(0):null;const n=parts(g(x,'ColorSpace'));
    if(masks.has(ref.toString())||len<12000||w<64||h<64||w*h>6e7||g(x,'Decode')||g(x,'DecodeParms')||g(x,'Mask')instanceof PDFArray||g(x,'ImageMask')===PDFBool.True||num(g(x,'BitsPerComponent'))!==8||(n!==1&&n!==3))continue;
    if(f===N.of('DCTDecode'))out.push({ref,dict:x,o,w,h,len,get:async()=>{const j=bareJpeg(o.contents);if(!j)return null;const i=await picture(j.blob);return[i,i.naturalWidth,i.naturalHeight,i.free]}});
    else if(f===N.of('FlateDecode'))out.push({ref,dict:x,o,w,h,len,get:async()=>{const r=decodePDFRawStream(o).decode();if(r.length<w*h*n)return null;const c=document.createElement('canvas');c.width=w;c.height=h;const t=c.getContext('2d'),im=t.createImageData(w,h),p=im.data;for(let i=0,k=0,e=w*h*4;i<e;i+=4){if(n===3){p[i]=r[k++];p[i+1]=r[k++];p[i+2]=r[k++]}else p[i]=p[i+1]=p[i+2]=r[k++];p[i+3]=255}t.putImageData(im,0,0);return[c,w,h,()=>c.width=0]}})}
  return out}
async function makeSmall(blob,target,step){const was=blob.size,{PDFName:N,PDFNumber,PDFRawStream}=PDFX;
  const pack=async b=>(await qpdf({i:b},[['i','--decrypt','--object-streams=generate','--recompress-flate','--compression-level=9','o']]))[0];
  const[flat]=await qpdf({i:await bytes(blob)},[['i','--decrypt','--object-streams=disable','--recompress-flate','o']]);await step(1,20);
  let best=await pack(flat);if(target&&best.length<=target&&was>target)return{data:best};
  let d;try{d=await PDFX.PDFDocument.load(flat,{updateMetadata:false,ignoreEncryption:true})}catch(e){return{data:best}}const pics=findPictures(d);if(!pics.length)return{data:best,text:true};
  const rest=best.length-pics.reduce((a,p)=>a+p.len,0),tried={};let work=0;
  const total=target?pics.length*3+1:pics.length+1,at=async lv=>{if(tried[lv])return tried[lv];const[max,q]=LV[lv],o=[];let sum=0;for(const p of pics){let data=null,w,h;try{const s=await p.get();if(s){const c=draw(s[0],s[1],s[2],max);s[3]();w=c.width;h=c.height;data=await jpg(c,q);c.width=0}}catch(e){if(e.code!=='photo')throw e}if(data&&data.length>=p.len*.95)data=null;o.push(data&&{data,w,h});sum+=data?data.length:p.len;await step(Math.min(++work,total-1),total)}return tried[lv]={o,sum}};
  let lv=1;if(target){let lo=0,hi=LV.length-1;while(lo<hi){const mid=(lo+hi)>>1;((await at(mid)).sum+Math.max(0,rest))*1.01<=target?hi=mid:lo=mid+1}lv=lo}
  for(;;lv++){const r=await at(lv);pics.forEach((p,i)=>{const y=r.o[i];if(!y)return d.context.assign(p.ref,p.o);const x=p.dict.clone(d.context);x.set(N.of('Width'),PDFNumber.of(y.w));x.set(N.of('Height'),PDFNumber.of(y.h));x.set(N.of('ColorSpace'),N.of('DeviceRGB'));x.set(N.of('Filter'),N.of('DCTDecode'));d.context.assign(p.ref,PDFRawStream.of(x,y.data))});
    const out=await pack(await d.save({useObjectStreams:false,updateFieldAppearances:false}));if(out.length<best.length)best=out;if(!target||best.length<=target||lv===LV.length-1)return{data:best}}}

/* ---------- pages: small pictures of each page, drawn only while on screen ---------- */
const seenNow=new Map,drawn=[];let pumping=false;
const io=new IntersectionObserver(es=>{for(const e of es){const it=job&&job.items&&job.items.find(i=>i.id===e.target.dataset.th);if(!it)continue;e.isIntersecting?seenNow.set(it,e.target):seenNow.delete(it)}pump()},{rootMargin:'500px 0px'});
async function pump(){if(pumping)return;pumping=true;const j=job;try{for(;;){if(job!==j)break;const x=[...seenNow].find(([i])=>i.f&&(!i.cv||!i.cv.width||i.cvw!==j.w));if(!x)break;const[it,el]=x,c=document.createElement('canvas');
    try{const p=await it.f.doc.getPage(it.page),a=p.getViewport({scale:1}),v=p.getViewport({scale:j.w/(j.tool==='look'?a.width:Math.max(a.width,a.height))});c.width=Math.max(1,Math.round(v.width));c.height=Math.max(1,Math.round(v.height));if(job!==j)break;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;p.cleanup()}catch(e){c.width=c.width||150;c.height=c.height||200}
    if(job!==j)break;it.cv=c;it.cvw=j.w;const now=seenNow.get(it)||el;if(now.isConnected)place(it,now);drawn.push(it);while(drawn.length>(j.tool==='look'?8:140)){const old=drawn.findIndex(i=>!seenNow.has(i));if(old<0)break;const o=drawn.splice(old,1)[0];if(o.cv){o.cv.width=0;o.cv.remove();o.cv=null}}}}finally{pumping=false;if(job!==j)pump()}}
function place(it,el){if(!it.cv)return;if(job.tool==='look')el.style.aspectRatio=it.cv.width+'/'+it.cv.height;else it.cv.style.transform=it.rot?`rotate(${it.rot}deg)`:'';el.replaceChildren(it.cv)}
function after(){io.disconnect();seenNow.clear();document.body.classList.toggle('work',tab==='work'||tab==='look');if(tab!=='work'&&tab!=='look')return;if(job.items){if(!job.w)job.w=240;const by=new Map(job.items.map(i=>[i.id,i]));view.querySelectorAll('[data-th]').forEach(e=>{place(by.get(e.dataset.th),e);io.observe(e)})}bar()}
const grid=(items,word)=>`<div class="pgs">${items.map((it,i)=>`<button class="pg" data-p="${it.id}" aria-pressed="${sel.has(it.id)}" aria-label="${word} ${i+1}"><span class="th" data-th="${it.id}"></span><small>${i+1}</small></button>`).join('')}</div>`;
const seg=(name,list,now)=>`<div class="lz-seg">${list.map(([k,l])=>`<button data-o="${name}:${k}" aria-pressed="${String(k)===String(now)}">${l}</button>`).join('')}</div>`;

/* ---------- screens ---------- */
const vTools=()=>stage(1,'Hi!','What do you need today?')+upCard()+`<div class="tools">${Object.entries(TOOLS).map(([k,t])=>`<button class="lz-card" data-tool="${k}">${tile(t[2])}<b>${t[0]}</b><small>${t[1]}</small></button>`).join('')}</div><p class="note" style="margin:14px 2px">${TOUCH||app?'Everything works without internet. Your files never leave this phone.':'You can also drop a PDF or photos here. Everything works without internet, and your files never leave this computer.'}</p>`;
const vFiles=()=>files.length?`<p class="note" style="margin:0 2px 12px">Kept only inside this app. If you remove the app, they go too. Save or share the ones you need.</p>${files.map(r=>row(r,'data-file')).join('')}`:stage(0,'Nothing yet',S.set.show?'Zzz... make a PDF to wake me.':'PDFs you make are kept here.')+`<div class="empty"><h2>PDFs you make are kept here</h2><p>Start with some photos, or pick a tool.</p><div class="act"><button class="lz-btn main" data-tool="photos">Photos to PDF</button><button class="lz-btn" data-go="tools">See all tools</button></div></div>`;
const maxW=()=>Math.round(Math.min(640,innerWidth-32)*Math.min(2,devicePixelRatio||1));
const VIEW={
  photos:()=>`<p class="note">Tap a photo to move, turn or remove it.</p>${grid(job.items,'Photo')}<button class="lz-btn wide" data-do="add">Add photos</button><div class="f2"><p>Page</p>${seg('page',[['a4','A4 paper'],['photo','Same as photo']],opt.page)}</div><div class="f2"><p>Quality</p>${seg('q',[[0,'Small file'],[1,'Good'],[2,'Best']],opt.q)}</div>`,
  join:()=>`<p class="note" style="margin-bottom:12px">They are joined from top to bottom.</p>${job.files.map((f,i)=>`<div class="lz-card ord">${tile('file-text')}<span><b>${esc(f.name)}</b><small>${pages(f.n)}, ${size(f.blob.size)}</small></span><button class="lz-icon" data-f="${f.id}:up" aria-label="Move ${esc(f.name)} up" ${i?'':'disabled'}>${icon('arrow-up')}</button><button class="lz-icon" data-f="${f.id}:down" aria-label="Move ${esc(f.name)} down" ${i<job.files.length-1?'':'disabled'}>${icon('arrow-down')}</button><button class="lz-icon" data-f="${f.id}:x" aria-label="Remove ${esc(f.name)}">${CROSS}</button></div>`).join('')}<button class="lz-btn wide" data-do="add">Add more PDFs</button>`,
  split:()=>seg('cut',[['pick','Choose pages'],['parts','Cut into parts']],opt.cut)+(opt.cut==='pick'?`<div class="f2"><p><label for="rg">Tap pages below, or type them</label></p><input class="lz-input" id="rg" inputmode="text" autocomplete="off" placeholder="1-3, 7" value="${ranges(chosen())}"></div>${grid(job.items,'Page')}`:`<p class="mid" style="margin:22px 0 4px;font-size:15px">Pages in each part</p><div class="step"><button data-do="less" aria-label="Fewer pages">${ic('M5 12h14')}</button><b aria-live="polite">${opt.each}</b><button data-do="more" aria-label="More pages">${PLUS}</button></div><p class="mid" style="font-size:15px">${parts()===1?'This is the whole PDF. Choose fewer pages.':`${pages(job.f.n)} become ${parts()} PDFs`}</p>`),
  arrange:()=>`<p class="note">Tap a page to move, turn or delete it. You can choose more than one.</p>${grid(job.items,'Page')}`,
  small:()=>{const s=job.f.blob.size;return`<div class="lz-card en">${tile('file-text')}<span><b>${esc(job.f.name)}</b><small>${pages(job.f.n)}, ${size(s)}</small></span></div><h2 class="sec">How small?</h2><div class="sizes">${[[0,'Good look'],[5242880,'5 MB'],[2097152,'2 MB'],[1048576,'1 MB'],[512000,'500 KB'],[204800,'200 KB'],[102400,'100 KB']].filter(([k])=>!k||k<s).map(([k,l])=>`<button class="lz-card" data-o="target:${k}" aria-pressed="${k===opt.target}">${l}</button>`).join('')}</div><p class="note" style="margin:12px 2px">${opt.target?`Makes it ${size(opt.target)} or less. Very small sizes can look blurry.`:'Smaller, and still clear to read and print.'} Works best on scans and photos. PDFs with only text are already small.</p>`},
  lock:()=>job.f.was?`<div class="lz-card en">${tile('lock')}<span><b>${esc(job.f.name)}</b><small>${pages(job.f.n)}, has a password</small></span></div><p class="note" style="margin:12px 2px">This makes a copy that opens without a password. Your first file is not changed.</p>`:`<div class="lz-card en">${tile('file-text')}<span><b>${esc(job.f.name)}</b><small>${pages(job.f.n)}, ${size(job.f.blob.size)}</small></span></div><div class="f2"><p>New password</p>${pwBox('Password')}</div><p class="err" id="pe" role="alert"></p><p class="note" style="margin:0 2px">Write it down somewhere safe. If you forget it, nobody can open this PDF, not even us.</p>`,
  look:()=>`<div class="look">${job.items.map(it=>`<div class="th" data-th="${it.id}" style="aspect-ratio:${it.cv&&it.cv.width?it.cv.width+'/'+it.cv.height:job.ar};width:${job.zoom*100}%" role="img" aria-label="Page ${it.page}"></div>`).join('')}</div>`};
const vWork=()=>VIEW[job.tool]();
const chosen=()=>job.items.filter(i=>sel.has(i.id)).map(i=>i.page),parts=()=>Math.ceil(job.f.n/opt.each);
function ranges(l){const o=[];for(let i=0;i<l.length;i++){const a=l[i];while(l[i+1]===l[i]+1)i++;o.push(a===l[i]?a:a+'-'+l[i])}return o.join(', ')}
function readRanges(s,max){const o=new Set;for(const x of s.split(/[,\s]+(?!-)(?<!-\s*)/).filter(Boolean)){const m=/^(\d+)(?:\s*(?:-|to)\s*(\d+))?$/.exec(x);if(!m)return null;let a=+m[1],b=m[2]?+m[2]:a;if(a>b)[a,b]=[b,a];if(a<1||b>max)return null;for(;a<=b;a++)o.add(a)}return o}
function bar(){let b=$('#bar');if(!b){b=document.createElement('div');b.id='bar';b.className='bar';view.append(b)}const t=job.tool,n=sel.size,list=job.items;let h='';
  if((t==='photos'||t==='arrange')&&n){const first=list.findIndex(i=>!sel.has(i.id)),all=n===list.length;h=`<div class="acts">${[['up','arrow-left','Earlier',all||list.slice(0,n).every(i=>sel.has(i.id))],['down','arrow-right','Later',all||list.slice(-n).every(i=>sel.has(i.id))],['to','layout-grid','Move to',all],['turn','rotate-clockwise','Turn'],['del','trash',t==='photos'?'Remove':'Delete',t==='arrange'&&all]].map(([k,i,l,off])=>`<button data-do="${k}" class="${k==='del'?'danger':''}" ${off?'disabled':''}>${icon(i)}${l}</button>`).join('')}</div>`}
  if(t==='look')h=`<div class="act"><button class="lz-btn" data-do="zoom">${job.zoom>1?'Normal size':'Bigger'}</button><button class="lz-btn main" data-do="use">Use a tool</button></div>`;
  else{const[l,off]={photos:()=>[`Make PDF with ${some(list.length,'photo')}`,!list.length],join:()=>[job.files.length<2?'Add one more PDF to join':`Join ${job.files.length} PDFs`,job.files.length<2],split:()=>opt.cut==='pick'?[n?`Make PDF with ${pages(n)}`:'Choose some pages',!n]:[parts()>1?`Make ${parts()} PDFs`:'Choose fewer pages',parts()<2],arrange:()=>[job.dirty?'Save new PDF':'Nothing changed yet',!job.dirty],small:()=>['Make smaller'],lock:()=>[job.f.was?'Remove password':'Add password']}[t]();h+=`<button class="lz-btn main wide" data-do="make" ${off?'disabled':''}>${l}</button>`}
  b.innerHTML=`<div>${h}</div>`}

/* ---------- what the buttons do ---------- */
function shift(d){const l=job.items,on=i=>sel.has(l[i].id);if(d<0){for(let i=1;i<l.length;i++)if(on(i)&&!on(i-1))[l[i-1],l[i]]=[l[i],l[i-1]]}else for(let i=l.length-2;i>=0;i--)if(on(i)&&!on(i+1))[l[i+1],l[i]]=[l[i],l[i+1]];job.dirty=true;render()}
function moveTo(){const n=job.items.length,w=job.tool==='photos'?'photo':'page';openD(`<h2>Move ${sel.size>1?some(sel.size,w):'this '+w} to</h2><form id="mf"><input class="lz-input" id="mv" type="number" inputmode="numeric" min="1" max="${n}" aria-label="New place" placeholder="1 to ${n}"><p class="err" id="me" role="alert"></p><div class="act"><button type="button" class="lz-btn" data-close>Cancel</button><button class="lz-btn main">Move</button></div></form>`);$('#mv').focus();
  $('#mf').onsubmit=e=>{e.preventDefault();const v=+$('#mv').value;if(!(Number.isInteger(v)&&v>=1&&v<=n))return $('#me').textContent=`Enter a number from 1 to ${n}.`;const mv=job.items.filter(i=>sel.has(i.id)),rest=job.items.filter(i=>!sel.has(i.id));rest.splice(Math.min(v-1,rest.length),0,...mv);job.items=rest;job.dirty=true;closeD();render()}}
const args={
  arrange(j){const by={};j.items.forEach((it,i)=>{const r=it.rot%360;if(r)(by[r]=by[r]||[]).push(i+1)});return['i','--pages','.',j.items.map(i=>i.page).join(','),'--',...Object.entries(by).map(([r,l])=>`--rotate=+${r}:${l.join(',')}`),'o']},
  take:l=>['--empty','--pages','i',l.join(','),'--','o'],
  join:n=>['--empty','--pages',...Array.from({length:n},(_,i)=>['f'+i,'1-z']).flat(),'--','o'],
  lock:p=>['--encrypt','--user-password='+p,'--owner-password='+p,'--bits=256','--','i','o']};
async function make(){const j=job,t=j.tool,f=j.f;let pw;
  if(t==='lock'&&!f.was){pw=$('#pw').value;if(pw.length<4){$('#pe').textContent='Use 4 or more letters or numbers.';return $('#pw').focus()}if(pw!==pw.trim()){$('#pe').textContent='Remove the space at the start or end.';return $('#pw').focus()}}
  const res=await busy({photos:'Making your PDF...',join:'Joining...',split:'Splitting...',arrange:'Saving...',small:'Making it smaller...',lock:'Working...'}[t],async step=>{
    if(t==='photos')return[[await keep('Photos '+stamp(),await makePhotos(j.items,opt,step),j.items.length)]];
    if(t==='join'){if(j.files.reduce((a,x)=>a+x.blob.size,0)>LIMIT)throw fail('big');const m={};for(let i=0;i<j.files.length;i++)m['f'+i]=await bytes(j.files[i].blob);await step(1,2);const[o]=await qpdf(m,[args.join(j.files.length)]);return[[await keep(j.files[0].name+' joined',o,j.files.reduce((a,x)=>a+x.n,0))]]}
    const src=await bytes(f.blob);
    if(t==='arrange'){await step(1,2);const[o]=await qpdf({i:src},[args.arrange(j)]);return[[await keep(f.name+' edited',o,j.items.length)]]}
    if(t==='lock'){await step(1,2);const[o]=f.was?[src]:await qpdf({i:src},[args.lock(pw)]);return[[await keep(f.name+(f.was?' unlocked':' locked'),o,f.n,!f.was)],f.was?'It now opens without a password.':'It now asks for your password.']}
    if(t==='split'&&opt.cut==='pick'){const l=chosen();await step(1,2);const[o]=await qpdf({i:src},[args.take(l)]),r=ranges(l);return[[await keep(f.name+(r.length<24?` ${l.length===1?'page':'pages'} ${r}`:' some pages'),o,l.length)]]}
    if(t==='split'){const cut=Array.from({length:parts()},(_,i)=>Array.from({length:Math.min(opt.each,f.n-i*opt.each)},(_,k)=>i*opt.each+k+1)),os=await qpdf({i:src},cut.map(args.take),step),rs=[];for(let i=os.length-1;i>=0;i--)rs.unshift(await keep(`${f.name} part ${i+1}`,os[i],cut[i].length));return[rs]}
    const was=f.blob.size,r=await makeSmall(f.blob,opt.target,step),now=r.data.length;
    if(now>was*.97)return[null,r.text?'This PDF has only text, so it is already as small as it can be.':'This PDF is already as small as it can be.'];
    return[[await keep(f.name+' small',r.data,f.n)],`It was ${size(was)}. Now it is ${size(now)}.`+(opt.target&&now>opt.target?` It cannot go down to ${size(opt.target)}${r.text?', because it is mostly text':' and still be readable'}.`:'')]});
  if(!res||job!==j)return;if(!res[0])return toast(res[1]);
  LEAVE();go('files');res[0].length>1?partsSheet(res[0]):fileSheet(res[0][0],res[1]||' ')}

/* ---------- sheets ---------- */
const cheer=()=>S.set.show?`<div class="yay">${catSVG(2,THEMES[S.set.theme].slice(7,10),'',APP.hold)}</div>`:'';
const sendButtons=IOS&&!app?`<button class="lz-btn main" data-s="share">Share or save</button>`:`<button class="lz-btn main" data-s="share">Share</button><button class="lz-btn" data-s="save">${app||TOUCH?'Save to phone':'Download'}</button>`;
const bindSend=l=>dlg.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>send(b.dataset.s,l));
const lost=l=>l.some(r=>r.tmp)?'<p class="err" style="margin-bottom:10px">Phone storage is full, so this is not kept in My files. Share or save it now.</p>':'';
async function fileSheet(r,fresh){try{await blobOf(r)}catch(e){}if(!r.blob)return toast('This file could not be opened.');
  openD(`${fresh?cheer():''}<h2>${fresh?'Done!':esc(r.name)}</h2>${fresh?`<p style="margin:-10px 0 4px;overflow-wrap:anywhere"><b>${esc(r.name)}</b></p>`:''}<p class="note" style="margin:${fresh?0:-10}px 0 14px">${fresh&&fresh.trim()?fresh:`${pages(r.n)}, ${size(r.size)}`}</p>${lost([r])}<div class="act" style="margin-bottom:14px">${sendButtons}</div>
  ${[['v','eye','View'],['r','pencil','Change the name'],['u','tool','Use in another tool'],['x','trash','Delete']].map(([k,i,l])=>`<button class="lz-card en" data-a="${k}">${tile(i)}<span><b>${l}</b></span></button>`).join('')}<button class="lz-btn wide" data-close>Close</button>`);bindSend([r]);
  const a=k=>dlg.querySelector(`[data-a="${k}"]`);a('v').onclick=()=>{closeD();look(asFile(r,r.blob))};a('r').onclick=()=>rename(r);a('u').onclick=()=>useSheet(asFile(r,r.blob));
  a('x').onclick=()=>{const b=a('x');if(!b.dataset.sure){b.dataset.sure=1;b.querySelector('b').textContent='Tap again to delete';return}drop(r);closeD();render();toast('Deleted')}}
function partsSheet(l){openD(`${cheer()}<h2>Done! ${l.length} PDFs</h2><p class="note" style="margin:-10px 0 14px">They are in My files.</p>${lost(l)}<div class="act" style="margin-bottom:12px">${IOS&&!app?'<button class="lz-btn main" data-s="share">Share or save all</button>':`<button class="lz-btn main" data-s="share">Share all</button><button class="lz-btn" data-s="save">${app||TOUCH?'Save all to phone':'Download all'}</button>`}</div><button class="lz-btn wide" data-close>Close</button>`);bindSend(l)}
function rename(r){openD(`<h2>Change the name</h2><form id="nf"><input class="lz-input" id="nn" maxlength="80" aria-label="Name" value="${esc(r.name)}" autocomplete="off"><p class="err" id="ne" role="alert"></p><div class="act"><button type="button" class="lz-btn" id="nb">Back</button><button class="lz-btn main">Save</button></div></form>`);$('#nn').select();$('#nb').onclick=()=>fileSheet(r);
  $('#nf').onsubmit=e=>{e.preventDefault();if(!$('#nn').value.trim())return $('#ne').textContent='Enter a name.';r.name=free(base($('#nn').value),r.id);if(!r.tmp)db('readwrite',i=>i.put(info(r))).catch(()=>toast('Could not save the name.'));render();fileSheet(r)}}
function useSheet(x){openD(`<h2>What do you want to do?</h2><p class="note" style="margin:-10px 0 14px;overflow-wrap:anywhere">${esc(base(x.name))}</p>${tab==='look'?'':`<button class="lz-card en" data-u="look">${tile('eye')}<span><b>View</b></span></button>`}${Object.entries(TOOLS).filter(([k])=>k!=='photos').map(([k,t])=>`<button class="lz-card en" data-u="${k}">${tile(t[2])}<span><b>${t[0]}</b><small>${t[1]}</small></span></button>`).join('')}<button class="lz-btn wide" data-close>Close</button>`);
  dlg.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{closeD();b.dataset.u==='look'?look(x):start(b.dataset.u,[x])})}
async function look(x){const f=await busy('Opening...',()=>load(x.blob||x,x.name));if(!f)return;const p=await f.doc.getPage(1).catch(()=>null),v=p&&p.getViewport({scale:1});openJob({tool:'look',files:[f],f,src:x,items:pageItems(f),zoom:1,w:maxW(),ar:v?v.width+'/'+v.height:'595/842'},f.name,pages(f.n))}
function leave(){openD('<h2>Leave without finishing?</h2><p class="note" style="margin:-8px 0 16px">What you did here will be lost. Your own files are safe.</p><div class="act"><button class="lz-btn danger" id="lv">Leave</button><button class="lz-btn main" data-close>Stay</button></div>');$('#lv').onclick=()=>{closeD();LEAVE();go('tools')}}

/* files shared to the app from WhatsApp, Files and other apps (Android) */
window.lzIncoming=async()=>{let l=[];try{l=JSON.parse(app.incoming()||'[]')}catch(e){}if(!l.length)return;if(bz.open||(job&&job.dirty))return toast('Finish or leave this first, then share the file again.');closeD();LEAVE();go('tools');
  const got=await busy('Opening...',async step=>{const o=[];for(const x of l){const r=await fetch('in/'+x.n);if(!r.ok)throw fail('bad');o.push({name:x.name,type:x.type,blob:await r.blob()});await step(o.length,l.length)}return o});if(!got)return;
  const pic=got.filter(x=>/^image\//.test(x.type)),pdf=got.filter(x=>!/^image\//.test(x.type));pdf.length>1?start('join',pdf):pdf.length?useSheet(pdf[0]):start('photos',pic.map(x=>x.blob))};

const APP={id:'pdf-tools',key:'lz-pdf-tools',name:'PDF Tools',version:'1.1',hold:'page',backup:false,lines:['Paper is my favourite bed.','No ads, only pages!'],after,
  about:'<button class="lz-card set" data-lic style="width:100%;text-align:left"><span>Open source parts<small>Thank you to the people who make them</small></span></button>',
  tabs:{tools:['PDF Tools','Free, and works without internet',vTools],files:['My files','',vFiles],work:['','',vWork,true],look:['','',vWork,true]},
  add:()=>pickFile('pdf',l=>l.length>1?start('join',l):useSheet(l[0]),'many'),
  back(){if(bz.open)return true;if(tab==='work'){if(job.dirty)leave();else{LEAVE();go('tools')}return true}if(tab==='look'){const to=prev==='files'?'files':'tools';LEAVE();go(to);return true}return false},
  click(d,b){
    if(d.tool)choose(d.tool);else if(d.go)go(d.go);else if(d.file)fileSheet(files.find(f=>f.id===d.file));
    else if(d.p){sel.has(d.p)?sel.delete(d.p):sel.add(d.p);b.setAttribute('aria-pressed',sel.has(d.p));if($('#rg'))$('#rg').value=ranges(chosen());bar()}
    else if(d.o){const[k,v]=d.o.split(':');opt[k]=k==='page'||k==='cut'?v:+v;render()}
    else if(d.f){const[id,w]=d.f.split(':'),l=job.files,i=l.findIndex(f=>f.id===id);if(w==='x'){l.splice(i,1)[0].doc.destroy().catch(()=>{})}else{const k=w==='up'?i-1:i+1;[l[i],l[k]]=[l[k],l[i]]}render()}
    else if('lic'in d)fetch('licenses.txt').then(r=>r.ok?r.text():Promise.reject()).then(t=>openD(`<h2>Open source parts</h2><div class="lic" tabindex="0">${esc(t)}</div><button class="lz-btn main wide" data-close>Close</button>`)).catch(()=>toast('This list is inside the app, in licenses.txt.'));
    else if(d.do)({add:()=>choose(job.tool),up:()=>shift(-1),down:()=>shift(1),to:moveTo,
      turn(){for(const i of job.items)if(sel.has(i.id)){i.rot+=90;const e=view.querySelector(`[data-th="${i.id}"]`);if(e&&i.cv)place(i,e)}job.dirty=true;bar()},
      del(){job.items=job.items.filter(i=>!sel.has(i.id));sel.clear();job.dirty=true;if(!job.items.length){LEAVE();return go('tools')}render()},
      less(){opt.each=Math.max(1,opt.each-1);render()},more(){opt.each=Math.min(job.f.n,opt.each+1);render()},make,
      zoom(){job.zoom=job.zoom>1?1:2;job.w=maxW()*job.zoom;const y=scrollY,h=document.body.scrollHeight;render();scrollTo(0,y*document.body.scrollHeight/h);const l=$('.look');l.scrollLeft=(l.scrollWidth-l.clientWidth)/2},use:()=>useSheet(job.src)})[d.do]()}};
view.addEventListener('input',e=>{if(e.target.id==='rg'){const s=readRanges(e.target.value,job.f.n);e.target.setAttribute('aria-invalid',!s);sel=new Set(s?job.items.filter(i=>s.has(i.page)).map(i=>i.id):[]);view.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',sel.has(b.dataset.p)));bar()}else if(e.target.id==='pw')$('#pe').textContent=''});
view.addEventListener('click',e=>{if(e.target.id==='ps'){const i=$('#pw'),on=i.type==='password';i.type=on?'text':'password';e.target.textContent=on?'Hide':'Show'}});
boot();
db('readonly',i=>i.getAll()).then(l=>{files=[...files,...l.filter(x=>!files.some(f=>f.id===x.id))].sort((a,b)=>b.at-a.at);if(tab==='files')render()}).catch(()=>{});
if(app&&app.incoming)lzIncoming();
/* computers: drop files anywhere on the page */
function dropped(l){if(bz.open||dlg.open)return;const pic=l.filter(f=>/^image\//.test(f.type)),pdf=l.filter(f=>f.type===PDF||/\.pdf$/i.test(f.name));if(!pic.length&&!pdf.length)return toast('Drop a PDF or photos here.');
  if(job&&job.tool==='photos'&&pic.length)return addTo(pic);if(job&&job.tool==='join'&&pdf.length)return addTo(pdf);if(job&&job.dirty)return toast('Finish or leave this first, then drop the file again.');
  LEAVE();go('tools');pdf.length>1?start('join',pdf):pdf.length?useSheet(pdf[0]):start('photos',pic)}
for(const t of['dragover','dragleave','drop'])addEventListener(t,e=>{if(!e.dataTransfer||!e.dataTransfer.types.includes('Files'))return;e.preventDefault();document.body.classList.toggle('drag',t==='dragover');if(t==='drop')dropped([...e.dataTransfer.files])});
setTimeout(()=>engine().catch(()=>{}),1200);
