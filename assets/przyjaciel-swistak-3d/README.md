# przyjaciel_swistak

Animowana maskotka 3D (świstak) do strony banku przyjaznego dzieciom. Samodzielny komponent: Three.js jest dołączony
w `vendor/` i do paczki `dist/`, nic nie jest pobierane z sieci.

## Uruchomienie demo
Serwuj katalog dowolnym serwerem statycznym (moduły ES nie działają z `file://`):

    python3 -m http.server 8000      # potem otwórz http://localhost:8000/

`index.html` pokazuje postać na przezroczystym tle (szachownica), przyciski każdej scenki, suwak wielkości,
przełączniki śledzenia kursora i losowych scenek, pauzę/wznowienie, dymek oraz usunięcie i ponowne utworzenie komponentu.

## Integracja

    <div id="swistak"></div>
    <script type="module">
      import { PrzyjacielSwistak } from './dist/przyjaciel_swistak.min.js';
      const s = new PrzyjacielSwistak('#swistak', { size: 320 });
      s.play('gazeta');          // powitanie | aparat | notes | ksiazka | sluchawki | gazeta | spokoj
      s.hide(); s.show();        // płynne schowanie i przywrócenie maskotki (pętla renderowania śpi, gdy jest schowana)
      s.say('Cześć!', 3000);     // dymek
      s.setSize(240);            // wysokość w px, lub 'auto' = dopasuj do kontenera
      s.setFollowCursor(false);  // śledzenie kursora wzrokiem i głową
      s.pause(); s.resume();     // zatrzymanie i wznowienie
      s.stop();                  // dokończ scenkę szybko, rekwizyty wracają za plecy
      s.destroy();               // zwalnia GPU, nasłuchiwanie i DOM
    </script>

Wariant bez modułów: `dist/przyjaciel_swistak.iife.js` udostępnia `window.PrzyjacielSwistak`.

Opcje konstruktora: `size`, `followCursor`, `autoPlay`, `gap: [min,max]` (przerwy w sekundach), `shadow`, `quality` (1 telefon, 2 komputer),
`respectReducedMotion`. Zdarzenia: `s.on('scenestart' | 'sceneend' | 'ready' | 'destroy', fn)`. Kliknięcie postaci uruchamia losową scenkę. `play()` w trakcie innej scenki zapamiętuje jedno oczekujące polecenie (kolejne je zastępuje); bieżąca scenka nie jest przyspieszana.

## Co jest w środku
- `tools/build_mesh.mjs` — generator ciała: gładkie zespolenie brył (SDF) → Surface Nets → wygładzenie, wagi skinningu do 27 kości,
  kolory wierzchołków (grzbiet z „szronem”, kremowy brzuch i pyszczek, ciemne łapy, ciemny koniec ogona) i długość futra.
  Wynik (jedna spójna siatka ~20 tys. wierzchołków, bez szwów) leży w `src/mesh_data.js` (kwantyzowany base64).
- `src/model.js` — SkinnedMesh + futro warstwowe (shell fur, mapowanie trójpłaszczyznowe), oczy z powiekami, nos, zęby, wąsy.
  Przebudowa siatki: `node tools/build_mesh.mjs`.
- `src/textures.js` — tekstury proceduralne (futro, oko, gazeta, notes, książka, cień); podgląd w `assets/textures/`.
- `src/rig.js` — dwukościowe IK rąk i nóg (najpierw łapa niosąca rekwizyt, potem łapa, która go śledzi; wygładzone łokcie, nadgarstki i palce; ograniczona prędkość stawów), rozkład skrętu na biodra/kręgosłup/szyję/głowę, stopy przyklejone do podłoża.
- `src/scenes.js` — klatki kluczowe (interpolacja PCHIP) i zdarzenia scenek; `src/player.js` — rekwizyty:
  rekwizyt jest zawsze dzieckiem kości (kieszeń za plecami → łapa → głowa) i przejścia są interpolowane, więc nie ma teleportów.
- `src/przyjaciel_swistak.js` — komponent: render, pętla, oddech, nieregularne mruganie, śledzenie kursora, dymek, cykl życia.
- `assets/swistak.glb` — ten sam model w pozie bazowej ze szkieletem i teksturą (do podglądu w Blenderze itp.). Animacje nie są w GLB — są w `src/scenes.js`.
- `tools/` — skrypty testowe (zrzuty klatek w Chromium: `seek.py`, test cyklu życia: `demo_test.py`, eksport GLB: `export_glb.py`).

Przebudowa paczki (esbuild): `esbuild src/przyjaciel_swistak.js --bundle --format=esm --minify --outfile=dist/przyjaciel_swistak.min.js`

## Telefon, karta w tle, ograniczenie ruchu
- Telefon: mniej warstw futra (6 zamiast 12), `devicePixelRatio` ≤ 1,5, bez MSAA.
- Karta ukryta lub postać poza ekranem: pętla renderowania jest zatrzymywana (`visibilitychange`, `IntersectionObserver`).
- `prefers-reduced-motion: reduce`: brak losowych scenek, śledzenia kursora i ruchu spoczynkowego; scenka uruchamia się tylko po świadomym kliknięciu lub `play()`.
- Utrata kontekstu WebGL jest obsługiwana; `destroy()` zwalnia geometrie, materiały, tekstury i kontekst.

## Licencje
Three.js (MIT, `vendor/THREE_LICENSE.txt`). Model, tekstury i animacje są wykonane od zera w tym projekcie, żadne zewnętrzne zasoby nie są dołączone.
GIF-y referencyjne (chomik z Chomikuj) posłużyły wyłącznie jako wzór choreografii i tempa; nie ma ich w paczce, a postać jest oryginalnym świstakiem.
