/* Looper Zone: on a computer, offers to install the web app (Chrome and Edge: one click, Safari: Add to Dock). Shared by all apps, needs nothing else.
   Not shown in the Android app, on phones, once installed, or after the person closes it. */
(()=>{const m=document.querySelector('link[rel=manifest]');if(!m||!matchMedia('(pointer: fine)').matches||matchMedia('(display-mode: standalone)').matches)return;
const K='lz-install-'+location.pathname,put=()=>{try{localStorage.setItem(K,'no')}catch(e){}};try{if(localStorage.getItem(K))return}catch(e){}
const ua=navigator.userAgent,safari=/Macintosh/.test(ua)&&/Version\/(1[7-9]|[2-9]\d)[\d.]* Safari/.test(ua)&&navigator.maxTouchPoints<2;let ask,box;
function show(text,btn){if(box)return;box=document.createElement('div');box.className='lz-wrap inst';box.innerHTML='<div class="lz-card"><span></span><button class="lz-btn main" hidden>Install</button><button class="lz-icon" aria-label="Close"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';box.querySelector('span').textContent=text;
  const b=box.querySelector('.main');b.hidden=!btn;b.onclick=async()=>{ask.prompt();const c=await ask.userChoice;if(c&&c.outcome==='accepted')box.remove()};box.querySelector('.lz-icon').onclick=()=>{put();box.remove()};document.querySelector('header').after(box)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;show('Keep this app on your computer. It opens in its own window, also without internet.',true)});
addEventListener('appinstalled',()=>{if(box)box.remove()});
if(safari)show('To keep this app on your Mac, open the File menu and choose Add to Dock.')})();
