                                                                                                     
import base64, subprocess, time, sys
from playwright.sync_api import sync_playwright
root = '/home/claude/przyjaciel_swistak'
srv = subprocess.Popen(['python3','-m','http.server','8766','--bind','127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox'])
        pg = b.new_page()
        pg.goto('http://127.0.0.1:8766/tools/blank.html')
        res = pg.evaluate("""async () => {
          const T = await import('/src/textures.js');
          const out = {};
          const grab = (t) => t.image.toDataURL('image/png');
          out['futro_albedo.png'] = grab(T.makeFurAlbedo());
          out['futro_wlosy.png'] = grab(T.makeFurStrands());
          out['oko.png'] = grab(T.makeEyeTexture());
          out['gazeta.png'] = grab(T.makeNewspaperTexture(true));
          out['notes.png'] = grab(T.makeNotebookTexture());
          out['ksiazka_strona.png'] = grab(T.makeBookPageTexture());
          out['ksiazka_okladka.png'] = grab(T.makeCoverTexture());
          return out;
        }""")
        for k, v in res.items():
            open(f'{root}/assets/textures/{k}', 'wb').write(base64.b64decode(v.split(',')[1]))
            print('zapisano', k)
        b.close()
finally:
    srv.terminate()
