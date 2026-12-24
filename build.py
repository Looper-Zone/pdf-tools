import base64,pathlib as P,sys
r=P.Path(__file__).parent;s=r/'src'
ff=''.join("@font-face{font-family:'%s';font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s)}\n"%(n,w,base64.b64encode((s/f'{n.lower()}-{w}.woff2').read_bytes()).decode()) for n,w in(('Fredoka',500),('Nunito',600),('Nunito',800)))
ff+=''.join("@font-face{font-family:'%s';font-weight:%d;src:url(data:font/woff2;base64,%s);unicode-range:U+20B9}\n"%(n,w,base64.b64encode(f.read_bytes()).decode()) for n,w in(('Fredoka',500),('Nunito',600),('Nunito',800)) for f in[s/f'{n.lower()}-rupee-{w}.woff2'] if f.exists())
h=(s/'index.html').read_text().replace('/*CSS*/',ff+(s/'looper-theme.css').read_text()+(s/'looper-ui.css').read_text()+(s/'when.css').read_text()+(s/'install.css').read_text()+(s/'app.css').read_text()).replace('/*JS*/',(s/'cat.js').read_text()+(s/'icons.js').read_text()+(s/'when.js').read_text()+(s/'looper.js').read_text()+(s/'app.js').read_text()+(s/'install.js').read_text())
lib=(s/'lib.js').read_text();assert '</script' not in lib
(r/'preview.html').write_text(h.replace('<!--PWA-->','').replace('<!--LIB-->','<script>'+lib+'</script>'))
h=h.replace('<!--LIB-->','')
(r/'web/index.html').write_text(h.replace('<!--PWA-->','<link rel="manifest" href="manifest.json"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">'))
a=r/'android/app/src/main/assets';a.mkdir(exist_ok=True);(a/'index.html').write_text(h.replace('<!--PWA-->',''))
for d in(r/'web',a):
    for f in('lib.js','licenses.txt'):(d/f).write_bytes((s/f).read_bytes())
