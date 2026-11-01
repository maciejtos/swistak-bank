import sys, subprocess, time, os, json
from playwright.sync_api import sync_playwright
root = '/home/claude/przyjaciel_swistak'
out = sys.argv[1]; urls = sys.argv[2:]
srv = subprocess.Popen(['python3','-m','http.server','8765','--bind','127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        for i,u in enumerate(urls):
            pg = b.new_page(viewport={'width':640,'height':720})
            logs=[]
            pg.on('console', lambda m: logs.append(m.text))
            pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
            pg.goto('http://127.0.0.1:8765/'+u)
            try: pg.wait_for_function("document.title==='ready'", timeout=90000)
            except Exception as e: logs.append('TIMEOUT')
            pg.screenshot(path=f'{out}_{i}.png')
            for l in logs[:8]: print(i, l[:300])
            pg.close()
        b.close()
finally:
    srv.terminate()
