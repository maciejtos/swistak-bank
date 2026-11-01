import subprocess, time
from playwright.sync_api import sync_playwright
root='/home/claude/przyjaciel_swistak'
S='/tmp/claude-0/-home-claude/296c696a-3344-5c1d-9242-83f4cc27b562/scratchpad/'
srv=subprocess.Popen(['python3','-m','http.server','8768','--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.8)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    for name,vp,mob in (('desk',{'width':1100,'height':760},False),('mob',{'width':390,'height':800},True)):
      ctx=b.new_context(viewport=vp,is_mobile=mob,has_touch=mob,device_scale_factor=2 if mob else 1)
      pg=ctx.new_page(); logs=[]
      pg.on('console',lambda m:logs.append(m.type+': '+m.text)); pg.on('pageerror',lambda e:logs.append('ERR '+str(e)))
      pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_function("window.swistak",timeout=60000)
      pg.evaluate("window.swistak.play('gazeta'); window.swistak.say('Czytam gazetę!')")
      pg.wait_for_timeout(9000)
      print(name,'scena:',pg.evaluate("window.swistak.currentScene"),'t=',pg.evaluate("window.swistak.player.t.toFixed(1)"))
      pg.screenshot(path=S+f'demo_{name}.png')
      if name=='desk':
        pg.evaluate("window.swistak.pause()"); t1=pg.evaluate("window.swistak.clock"); pg.wait_for_timeout(3000); t2=pg.evaluate("window.swistak.clock"); print('pauza zatrzymuje zegar:',t1==t2)
        pg.evaluate("window.swistak.resume()"); pg.wait_for_timeout(4000); print('wznowienie:',pg.evaluate("window.swistak.clock")>t2)
        pg.evaluate("window.swistak.destroy()"); print('po destroy canvas:',pg.evaluate("document.querySelectorAll('#stage canvas').length"))
      for l in logs[:6]: print('  ',l[:200])
      ctx.close()
    b.close()
finally: srv.terminate()
