/* Looper Zone cat. Shared by every app: catSVG(mood 0 asleep / 1 happy / 2 party, [hoodie, shade, logo colour], accessory, thing it holds) */
const LZ='M898 450H417L354 548H641L320 890H406L190 1155 912 733 595 757ZM358 100 188 215 88 726H330L262 886 499 604H250Z';
const catSVG=(()=>{const K='#2a2320',G='#a9b6c8',D='#7888a0',W='#eef3f9';
const S=(p,c,w)=>`<path d="${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,E=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`,F=(p,c,w=6)=>`<path d="${p}" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
const eye=(x,m)=>m===0?S(`M${x-9} 76q9 8 18 0`,K,4):m===2?S(`M${x-9} 79q9 -14 18 0`,K,4.5):E(x,74,9.5,11.5,K)+E(x+3,70,3.5,3.7,'#fff')+E(x-3.2,79,1.8,1.8,'#fff');
const mouth=m=>m===0?S('M97 90h6',K,3):m===2?`<path d="M91 88h18a9 10 0 0 1-18 0z" fill="${K}"/>`+E(100,94,4.5,3,'#ff7d8c'):S('M92 88q4 5.500 8 0q4 5.500 8 0',K,3);
const ring=x=>`<circle cx="${x}" cy="74" r="16" fill="none" stroke="#24324d" stroke-width="4"/>`;
const WEAR={cap:F('M70 38C70 8 130 8 130 38Z','#3d86f0',4)+S('M66 40q36 9 84 3','#2a63bb',8)+E(100,13,5,3.5,'#2a63bb'),
glasses:ring(74)+ring(126)+S('M90 73q10-6 20 0','#24324d',4),
phones:S('M45 66C40 4 160 4 155 66','#8f7bff',8)+E(43,76,10,15,'#6a55e0')+E(157,76,10,15,'#6a55e0'),
crown:F('M80 34 76 10 90 21 100 6 110 21 124 10 120 34Z','#ffd04a',4)+E(100,27,4,4,'#e0533a')};
const HOLD={coin:E(40,140,22,22,'#e0a100')+E(40,138,21,21,'#ffd04a')+S('M31 129h18M31 136h18M31 129h6q9 0 9 7t-9 7h-4l10 9','#6b4a00',3.2),
page:`<g transform="rotate(-10 36 132)"><path d="M18 106H46L58 118V162H18Z" fill="#fff" stroke="#c4ccd6" stroke-width="2"/>`+S('M26 126h22M26 136h22M26 146h13','#8f98a5',4)+'</g>'};
return(m,[h,i,l],w,o)=>`<svg viewBox="0 0 200 172" aria-hidden="true"><g class="cat m${m}">`+S('M138 152C182 158 200 118 180 98 164 84 148 104 160 116 168 123 179 117 178 108',G,12)+E(80,164,15,7,W)+E(120,164,15,7,W)
+`<path d="M100 98C132 98 146 122 146 142 146 158 128 164 100 164 72 164 54 158 54 142 54 122 68 98 100 98Z" fill="${h}"/>`+S('M60 158q40 9 80 0',i,5)
+(o?S('M62 124Q50 132 50 144',h,16)+(m===2?S('M136 124 162 100',h,16)+E(165,97,9,9,G):S('M138 124Q152 134 150 148',h,16)+E(150,153,8,7.5,G)):m===2?S('M64 124 38 100M136 124 162 100',h,16)+E(35,97,9,9,G)+E(165,97,9,9,G):S('M62 124Q48 134 50 148M138 124Q152 134 150 148',h,16)+S('M69 130v16M131 130v16',i,3)+E(50,153,8,7.5,G)+E(150,153,8,7.5,G))
+E(100,72,64,50,h)+E(100,73,58,46,i)+F('M57 58 53 18 88 36Z',G,8)+F('M143 58 147 18 112 36Z',G,8)+F('M62 46 60 28 77 37Z','#ffa9b4',4)+F('M138 46 140 28 123 37Z','#ffa9b4',4)
+E(100,70,54,42,G)+S('M100 31v14M87 34v10M113 34v10',D,5)+S('M50 64h8M50 74h7M150 64h-8M150 74h-7',D,4.5)+E(100,90,21,13,W)+eye(74,m)+eye(126,m)+E(58,90,8,5,'#ff9a9a')+E(142,90,8,5,'#ff9a9a')+F('M96.500 82h7l-3.500 3.500z','#e0707f',3)+mouth(m)+S('M46 82 33 79M47 90 35 93M154 82 167 79M153 90 165 93','#fff',2.5)+(WEAR[w]||'')+(o?HOLD[o]+E(56,146,8,7.5,G):'')
+`<path transform="translate(88.500 119) scale(.0272) translate(-80 -95)" fill="${l}" d="${LZ}"/></g></svg>`})();
/* Themes: name, dark accent, text on it, light accent, text on it, dark stage, light stage, hoodie, hoodie shade, logo, dark page, dark card, light page, light ink (accent for thin bars and stars) */
const THEMES={bw:['Black & white','#f3f3f3','#17181a','#17181a','#ffffff','#3b4048','#d3dae2','#1c1d21','#3a3d44','#ffffff','#121314','#212325','#f0f1f3','#17181a'],
lightning:['Lightning','#ffd04a','#221a02','#ffc93d','#221a02','#5c4a1c','#ffe7a0','#ffc93d','#cf9a12','#0d0d0f','#141310','#25231d','#f8f4ea','#946800'],
ocean:['Ocean','#74b8ff','#0d1b2a','#2470cc','#ffffff','#1f4168','#c3ddff','#2f7fe0','#1f5ba8','#ffffff','#10141a','#1c232d','#eef3f9','#2470cc'],
mint:['Mint','#5fd9b8','#06231b','#0d7a67','#ffffff','#1d5448','#bdeadd','#1fae8e','#12806a','#ffffff','#101514','#1d2523','#edf5f2','#0d7a67'],
lavender:['Lavender','#b39dff','#1b1430','#6a4fd6','#ffffff','#40336e','#dad1ff','#7b61e8','#5641b5','#ffffff','#131118','#221f2b','#f3f1fa','#6a4fd6'],
coral:['Coral','#ff9478','#2b120b','#c9432b','#ffffff','#6b3b30','#ffd3c6','#f4634c','#c2442f','#ffffff','#161211','#272120','#faf2ef','#c9432b']};
const mixHex=(a,b,p)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*p+parseInt(b.slice(i,i+2),16)*(1-p)).toString(16).padStart(2,'0')).join('');
function themeVars(id,light){const x=THEMES[id],a=light?x[3]:x[1],card=light?'#ffffff':x[11],t=light?'#17181a':'#f3f3f3';
return{bg:light?x[12]:x[10],card,text:t,muted:light?'#53575b':'#b6b9bc',acc:a,on:light?x[4]:x[2],ink:light?x[13]:a,idle:mixHex(t,card,light?.13:.16),line:light?'#7f8489':'#8b9095',tint:mixHex(a,card,light?.14:.2),half:mixHex(a,card,.34),stage:light?x[6]:x[5],danger:light?'#b3261e':'#ff9d94'}}
