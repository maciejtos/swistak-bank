                                                                                       
import sys, subprocess, time, base64, io, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
root = '/home/claude/przyjaciel_swistak'
out, scene, ts = sys.argv[1], sys.argv[2], [float(x) for x in sys.argv[3].split(',')]
views = (sys.argv[4] if len(sys.argv) > 4 else 'front').split(',')
cols = int(sys.argv[5]) if len(sys.argv) > 5 else 4
extra = json.loads(sys.argv[6]) if len(sys.argv) > 6 else {}
srv = subprocess.Popen(['python3','-m','http.server','8767','--bind','127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        pg = b.new_page(viewport={'width':560,'height':620})
        logs=[]
        pg.on('console', lambda m: logs.append(m.text))
        pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
        pg.goto('http://127.0.0.1:8767/tools/scene_test.html')
        try: pg.wait_for_function("document.title==='ready'", timeout=120000)
        except Exception: logs.append('TIMEOUT')
        ims=[]
        for i,t in enumerate(ts):
            o = dict(view=views[i % len(views)]); o.update(extra)
            d = pg.evaluate("([s,t,o]) => window.seek(s,t,o)", [scene, t, o])
            im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA')
            bg = Image.new('RGBA', im.size, (154,167,184,255)); bg.alpha_composite(im)
            ims.append((t, bg.convert('RGB')))
        print(pg.evaluate('window.__info'))
        for l in logs[:10]: print(l[:300])
        b.close()
finally:
    srv.terminate()
if ims:
    w,h = ims[0][1].size; sc = 0.5 if len(ims) > 4 else (1.0 if len(ims) < 3 else 0.7)
    tw,th = int(w*sc), int(h*sc); rows=(len(ims)+cols-1)//cols
    sheet = Image.new('RGB',(tw*cols, th*rows),(0,0,0))
    for i,(t,im) in enumerate(ims):
        im = im.resize((tw,th)); ImageDraw.Draw(im).text((6,6),f'{scene} t={t}',fill=(255,255,255))
        sheet.paste(im,((i%cols)*tw,(i//cols)*th))
    sheet.save(out); print('ok', sheet.size)
