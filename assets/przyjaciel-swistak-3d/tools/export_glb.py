import subprocess,time,base64
from playwright.sync_api import sync_playwright
root='/home/claude/przyjaciel_swistak'
srv=subprocess.Popen(['python3','-m','http.server','8769','--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.8)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox'])
    pg=b.new_page(); logs=[]; pg.on('pageerror',lambda e:logs.append(str(e))); pg.on('console',lambda m:logs.append(m.text))
    pg.goto('http://127.0.0.1:8769/tools/export_glb.html'); pg.wait_for_function("document.title==='ready'",timeout=90000)
    err=pg.evaluate("window.__err"); print('err',err,logs[:3])
    g=pg.evaluate("window.__glb")
    if g: open(root+'/assets/swistak.glb','wb').write(base64.b64decode(g)); print('zapisano glb')
    b.close()
finally: srv.terminate()
