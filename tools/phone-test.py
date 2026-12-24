"""Runs the real app on an emulator: opens a PDF from another app, uses the tools, saves to Downloads, shares, opens the pickers."""
import subprocess as sp, json, time, urllib.request, base64, io, re, sys
import websocket, pypdf
from reportlab.pdfgen import canvas
from PIL import Image
P = 'com.looperzone.pdftools'; bad = []
def adb(*a, raw=False):
    r = sp.run(['adb', *a], capture_output=True, timeout=120); return r.stdout if raw else (r.stdout + r.stderr).decode(errors='replace').strip()
sh = lambda c, **k: adb('shell', c, **k)
def ok(n, c, x=''):
    print(('ok   ' if c else 'FAIL ') + n, '' if c else x, flush=True)
    if not c: bad.append(n)
def shot(n):
    im = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p', raw=True))).convert('RGB'); im.thumbnail((300, 660)); b = io.BytesIO(); im.save(b, 'JPEG', quality=45); print(f'SHOT {n} ' + base64.b64encode(b.getvalue()).decode(), flush=True)
top = lambda: (re.findall(r'topResumedActivity=.*? (\S+/\S+)', sh('dumpsys activity activities')) or ['?'])[0]
def wait(f, t=20):
    e = time.time() + t
    while time.time() < e:
        try:
            v = f()
            if v: return v
        except Exception as x: v = x
        time.sleep(.5)
    return None
ws = None; N = 0
def crash(t, v, tb):
    import traceback; traceback.print_exception(t, v, tb)
    l = adb('logcat', '-d').splitlines(); k = [x for x in l if re.search(r'FATAL|AndroidRuntime: |chromium|cr_|F DEBUG|libc  |RenderProcess|has died|Killing|ActivityTaskManager: START|looperzone|lowmemorykiller', x) and not re.search('ziparchive|AppsFilter|ImeTracker|WindowManager', x)]
    print('top', top(), 'lines', len(l)); print('\n'.join(x[:260] for x in k[-90:]), flush=True); shot('crash')
sys.excepthook = crash
def attach():
    global ws
    pid = wait(lambda: sh(f'pidof {P}').strip()); adb('forward', 'tcp:9222', f'localabstract:webview_devtools_remote_{pid}')
    l = wait(lambda: [x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json')) if x['type'] == 'page'], 40)
    ws = websocket.create_connection(l[0]['webSocketDebuggerUrl'], suppress_origin=True, timeout=90)
def js(code):
    global N; N += 1
    ws.send(json.dumps({'id': N, 'method': 'Runtime.evaluate', 'params': {'expression': code, 'awaitPromise': True, 'returnByValue': True, 'userGesture': True}}))
    while True:
        m = json.loads(ws.recv())
        if m.get('id') == N:
            r = m['result']
            if 'exceptionDetails' in r: raise Exception(json.dumps(r['exceptionDetails'])[:400])
            return r['result'].get('value')
def pdf(n, name):
    c = canvas.Canvas(name)
    for i in range(n): c.setFont('Helvetica', 40); c.drawString(60, 700, f'Page {i+1}'); c.showPage()
    c.save()
def uid(name):
    """The phone's own number for a file. Right after a start the phone is still listing its files, so ask again until it is there."""
    e = time.time() + 150
    while time.time() < e:
        for l in sh('content query --uri content://media/external/file --projection _id:_display_name').splitlines():
            m = re.search(r'_id=(\d+), _display_name=(.*)$', l.strip())
            if m and m.group(2) == name: return m.group(1)
        d = 'Download' if name.endswith('.pdf') else 'Pictures'
        sh(f"am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d 'file:///sdcard/{d}/{name.replace(' ', '%20')}'"); sh('content call --method scan_volume --uri content://media --arg external_primary'); time.sleep(4)
    raise Exception('not listed: ' + name + sh('ls -la /sdcard/Download /sdcard/Pictures; content query --uri content://media/external/file --projection _id:_display_name')[-900:])
def has(sel): return wait(lambda: js(f'!!document.querySelector({json.dumps(sel)})'), 30)
click = lambda sel: js(f'document.querySelector({json.dumps(sel)}).click()')

pdf(5, 'my bill.pdf'); Image.new('RGB', (1600, 1200), 'orange').save('pic.jpg')
# Google Play services updates itself on a fresh emulator and takes every open app down with it
print(sh('pm disable-user --user 0 com.google.android.gms; pm disable-user --user 0 com.android.vending')); time.sleep(5)
wait(lambda: 'Download' in sh('ls /sdcard'), 60); sh('mkdir -p /sdcard/Download /sdcard/Pictures'); adb('push', 'my bill.pdf', '/sdcard/Download/my bill.pdf'); adb('push', 'pic.jpg', '/sdcard/Pictures/pic.jpg')
print(adb('install', '-r', '-g', 'android/app/build/outputs/apk/debug/app-debug.apk')); adb('logcat', '-c')
perms = sh(f'dumpsys package {P}'); ok('no permissions asked', 'android.permission.INTERNET' not in perms and 'android.permission.CAMERA' not in perms, re.findall(r'android\.permission\.\S+', perms)[:8])

print(sh(f"am start -W -a android.intent.action.VIEW -t application/pdf -d content://media/external/file/{uid('my bill.pdf')} --grant-read-uri-permission {P}/.MainActivity"))
attach(); print('WebView', js('navigator.userAgent'))
ok('PDF from another app opens the tool list', has('[data-u=split]')); ok('its name is known', js("document.querySelector('#dlg .note').textContent") == 'my bill', js("document.querySelector('#dlg').textContent")); shot('open')
click('[data-u=split]'); ok('pages are drawn', has('.pg canvas')); js("document.querySelectorAll('.pg')[1].click();document.querySelectorAll('.pg')[3].click()"); shot('split')
click('[data-do=make]'); ok('split makes a file', has('#dlg[open] [data-s=save]')); shot('done')
name = js('files[0].name'); click('[data-s=save]'); f = f'/sdcard/Download/{name}.pdf'
ok('saved in Downloads', wait(lambda: name in sh('ls /sdcard/Download')), sh('ls /sdcard/Download')); time.sleep(1); shot('saved')
adb('pull', f, 'got.pdf'); t = [p.extract_text().strip() for p in pypdf.PdfReader('got.pdf').pages]; ok('saved file has the right pages', t == ['Page 2', 'Page 4'], t)
js('fileSheet(files[0])'); has('[data-s=share]'); click('[data-s=share]'); ok('share screen opens', wait(lambda: re.search('Chooser|Resolver|intentresolver', top())), top()); time.sleep(2); shot('share'); sh('uiautomator dump /sdcard/u.xml'); ok('the app does not offer itself', 'text="PDF Tools"' not in sh('cat /sdcard/u.xml')); sh('input keyevent 4'); time.sleep(1)
ok('back in the app', P in (wait(lambda: P in top() and top()) or ''), top())

# a big file goes through the bridge in pieces
n = js("(async()=>{const a=new Uint8Array(30e6);for(let i=0;i<a.length;i+=65536)crypto.getRandomValues(a.subarray(i,i+65536));const r=await keep('big one',a,1);const t=performance.now();await send('save',[r]);window.sum=[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');return Math.round(performance.now()-t)})()")
wait(lambda: 'big one' in sh('ls /sdcard/Download')); time.sleep(3); s = sh("sha256sum '/sdcard/Download/big one.pdf'"); ok('30 MB file is saved exactly', js('sum') in s, s); print('     30 MB in', n, 'ms')
js("drop(files.find(f=>f.name==='big one'))")

# tools on the phone itself: photos, smaller, lock
r = js("""(async()=>{const c=document.createElement('canvas');c.width=4000;c.height=3000;const x=c.getContext('2d');for(let i=0;i<3000;i++){x.fillStyle=`hsl(${i*37%360} 60% 50%)`;x.fillRect(i*97%4000,i*61%3000,260,190)}
const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.95)),it=await photoItems([b,b,b],async()=>{}),t=performance.now(),p=await makePhotos(it,{page:'a4',q:2},async()=>{}),t1=performance.now(),s=await makeSmall(new Blob([p]),512000,async()=>{}),t2=performance.now(),[l]=await qpdf({i:s.data},[args.lock('வணக்கம் 1')]);
let e='';try{await PDFX.open(l.slice()).promise}catch(z){e=z.name}return[p.length,s.data.length,e,Math.round(t1-t),Math.round(t2-t1)]})()"""); print('     photos bytes, small bytes, locked, ms, ms:', r); ok('photos, smaller and password work on the phone', r[1] <= 512000 and r[2] == 'PasswordException', r)

# pickers
sh('input keyevent 4'); js("closeD();LEAVE();go('tools')")
js("pickFile('pdf',()=>{},'many')"); ok('file picker opens', wait(lambda: 'documentsui' in top()), top()); time.sleep(2); shot('picker'); sh('input keyevent 4'); wait(lambda: P in top())
js("pickFile('photo',()=>{},'many')"); ok('photo picker opens', wait(lambda: 'photopicker' in top() or 'PhotoPicker' in top()), top()); time.sleep(2); shot('photos'); sh('input keyevent 4'); wait(lambda: P in top())
js("window.shotOf=null;pickFile('photo',l=>window.shotOf=[l.length,l[0].size,l[0].name],'camera')"); cam = wait(lambda: 'amera' in top()); ok('camera opens', cam, top()); time.sleep(6)
sh('input keyevent 27'); time.sleep(4); shot('camera'); sh('uiautomator dump /sdcard/u.xml'); u = sh('cat /sdcard/u.xml')
m = re.search(r'<node[^>]*(?:content-desc="(?:Done|OK|Confirm)[^"]*"|resource-id="[^"]*(?:done|confirm)[^"]*")[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', u, re.I)
if m: a = list(map(int, m.groups())); sh(f'input tap {(a[0]+a[2])//2} {(a[1]+a[3])//2}')
got = wait(lambda: js('shotOf'), 15); ok('camera photo arrives', bool(got and got[1] > 1000), [got, top(), re.findall(r'content-desc="([^"]+)"', u)[:12]]); print('     photo', got)
if P not in top(): sh('input keyevent 4'); time.sleep(1); sh('input keyevent 4')

# closing and opening again keeps My files
c = js('files.length'); ws.close(); sh(f'am force-stop {P}'); sh(f'am start -W -n {P}/.MainActivity'); attach(); time.sleep(2); ok('My files stay after closing', js('files.length') == c and c > 0, [c, js('files.length')])
ok('old shared file is not opened again', not js("!!document.querySelector('#dlg[open]')")); js("go('files')"); time.sleep(1); shot('files')

# a photo shared from another app while this one is open
u = 'content://media/external/file/' + uid('pic.jpg')  # -d is there only because the test command passes on the right to read that address, not the one in the extra
print(sh(f"am start -a android.intent.action.SEND -t image/jpeg -d {u} --eu android.intent.extra.STREAM {u} --grant-read-uri-permission {P}/.MainActivity"))
ok('shared photo lands in Photos to PDF', has('.pg canvas'), js("document.querySelector('#toast').textContent")); shot('sharedphoto')
sh('input keyevent 4'); ok('back button asks first', has('#lv')); shot('leave')
log = '\n'.join(x for x in adb('logcat', '-d').splitlines() if re.search(r'FATAL EXCEPTION|ERROR:CONSOLE', x)); ok('no crash or page error', not log, log)
print('FAILED: ' + ', '.join(bad) if bad else 'ALL PASS'); sys.exit(bool(bad))
