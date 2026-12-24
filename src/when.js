/* Looper Zone time and date choosers, in place of the phone's own old-style ones. Shared by all apps, needs only when.css.
   WHEN.time(id,'20:00','Label',{none:'No reminder'}) and WHEN.date(id,'2026-12-24','Label',{max:'2026-12-24'}) give the HTML of a button plus a hidden input.
   Read the value from the input as usual; it sends "change". WHEN.set(id,value) changes it from code. WHEN.close() is for the back button. */
const WHEN=(()=>{const p2=n=>String(n).padStart(2,'0'),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),MN=['January','February','March','April','May','June','July','August','September','October','November','December'],WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const key=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),plus=n=>{const d=new Date;d.setDate(d.getDate()+n);return key(d)},day=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const say12=t=>{const[h,m]=t.split(':').map(Number);return(h+11)%12+1+':'+p2(m)+(h<12?' AM':' PM')};
const sayDay=k=>{const d=day(k);return k===plus(0)?'Today':k===plus(1)?'Tomorrow':k===plus(-1)?'Yesterday':WD[d.getDay()].slice(0,3)+', '+d.getDate()+' '+MN[d.getMonth()].slice(0,3)+(k.slice(0,4)===plus(0).slice(0,4)?'':' '+k.slice(0,4))};
const sv=p=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`,PIC={time:sv('M12 7v5l3 3M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0'),date:sv('M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M4 10h16')};
const dl=document.createElement('dialog');dl.className='lz-dialog when';document.body.append(dl);
const close=()=>{if(!dl.open)return false;dl.close();return true},words=(kind,v,none)=>v?(kind==='time'?say12(v):sayDay(v)):none;
const field=kind=>(id,v,label,{none='',max=''}={})=>`<button type="button" class="lz-input wb" id="${id}-b" data-when="${kind}" data-w-id="${id}" data-w-label="${esc(label)}" data-w-none="${esc(none)}" data-w-max="${max}" aria-haspopup="dialog" aria-label="${esc(label+', '+words(kind,v,none))}"><span>${esc(words(kind,v,none))}</span>${PIC[kind]}</button><input type="hidden" id="${id}" value="${v}">`;
function set(id,v){const i=document.getElementById(id),b=document.getElementById(id+'-b');i.value=v;const t=words(b.dataset.when,v,b.dataset.wNone);b.firstElementChild.textContent=t;b.setAttribute('aria-label',b.dataset.wLabel+', '+t)}
function done(id,v){set(id,v);close();document.getElementById(id).dispatchEvent(new Event('change',{bubbles:true}))}
const show=(b,html)=>{dl.innerHTML=`<h2>${esc(b.dataset.wLabel)}</h2>`+html;dl.setAttribute('aria-label',b.dataset.wLabel);if(!dl.open)dl.showModal()};

const H=44;
function openTime(b){const id=b.dataset.wId,v=document.getElementById(id).value||p2((new Date().getHours()+1)%24)+':00',[h,m]=v.split(':').map(Number),mins=[...new Set([...Array(12)].map((_,i)=>i*5).concat(m))].sort((a,c)=>a-c);
  const col=[['Hour',[...Array(12)].map((_,i)=>String(i+1)),(h+11)%12],['Minute',mins.map(p2),mins.indexOf(m)],['AM or PM',['AM','PM'],h<12?0:1]],at=col.map(c=>c[2]);
  show(b,`<div class="wheels">${col.map(([l,x])=>`<div class="wheel" role="spinbutton" tabindex="0" aria-label="${l}">${x.map(y=>`<span>${y}</span>`).join('')}</div>`).join('')}</div><div class="act">${b.dataset.wNone?`<button class="lz-btn" data-w="none">${esc(b.dataset.wNone)}</button>`:''}<button class="lz-btn" data-w="no">Cancel</button><button class="lz-btn main" data-w="ok">Set time</button></div>`);
  dl.querySelectorAll('.wheel').forEach((w,k)=>{const n=col[k][1].length,mark=()=>{[...w.children].forEach((s,i)=>s.classList.toggle('on',i===at[k]));w.setAttribute('aria-valuetext',col[k][1][at[k]]);w.setAttribute('aria-valuenow',at[k])},to=(i,smooth)=>w.scrollTo({top:Math.max(0,Math.min(n-1,i))*H,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'});
    w.setAttribute('aria-valuemin',0);w.setAttribute('aria-valuemax',n-1);to(at[k]);mark();
    w.onscroll=()=>{const i=Math.max(0,Math.min(n-1,Math.round(w.scrollTop/H)));if(i!==at[k]){at[k]=i;mark()}};
    w.onclick=e=>{const i=[...w.children].indexOf(e.target);if(i>=0)to(i,true)};
    w.onkeydown=e=>{const i={ArrowDown:at[k]+1,ArrowUp:at[k]-1,Home:0,End:n-1}[e.key];if(i===undefined)return;e.preventDefault();to(i)}});
  dl.onclick=e=>{const x=e.target.closest('[data-w]');if(!x){if(e.target===dl)close();return}const a=x.dataset.w;if(a==='no')return close();if(a==='none')return done(id,'');
    done(id,p2((at[0]+1)%12+(at[2]?12:0))+':'+p2(mins[at[1]]))}}

function openDate(b){const id=b.dataset.wId,max=b.dataset.wMax,now=plus(0),v=document.getElementById(id).value||now;let y=+v.slice(0,4),m=+v.slice(5,7)-1;const quick=max?[plus(-1),now]:[now,plus(1)];
  const draw=f=>{const first=new Date(y,m,1),n=new Date(y,m+1,0).getDate(),ym=y+'-'+p2(m+1);show(b,`<div class="lz-seg">${quick.map(k=>`<button data-k="${k}" aria-pressed="${k===v}">${sayDay(k)}</button>`).join('')}</div>
    <div class="wm"><button class="lz-icon" data-w="-1" aria-label="Previous month">${sv('M15 5l-7 7 7 7')}</button><b aria-live="polite">${MN[m]} ${y}</b><button class="lz-icon" data-w="1" aria-label="Next month" ${max&&ym>=max.slice(0,7)?'disabled':''}>${sv('M9 5l7 7-7 7')}</button></div>
    <div class="wd">${WD.map(d=>`<small aria-hidden="true">${d[0]}</small>`).join('')}${'<i></i>'.repeat(first.getDay())}${Array.from({length:n},(_,i)=>{const k=ym+'-'+p2(i+1);return`<button data-k="${k}" class="${k===now?'now':''}" aria-pressed="${k===v}" aria-label="${WD[(first.getDay()+i)%7]}, ${i+1} ${MN[m]}" ${max&&k>max?'disabled':''}>${i+1}</button>`}).join('')}</div><button class="lz-btn wide" data-w="no">Cancel</button>`);
    const e=dl.querySelector(f)||dl.querySelector('.wd [aria-pressed=true]');if(e&&!e.disabled)e.focus()};draw('.wd [aria-pressed=true]');
  dl.onclick=e=>{const x=e.target.closest('button');if(!x){if(e.target===dl)close();return}if(x.dataset.k)return done(id,x.dataset.k);if(x.dataset.w==='no')return close();const d=new Date(y,m+ +x.dataset.w,1);y=d.getFullYear();m=d.getMonth();draw(`[data-w="${x.dataset.w}"]`)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-when]');if(b)b.dataset.when==='time'?openTime(b):openDate(b)});
return{time:field('time'),date:field('date'),set,close}})();
