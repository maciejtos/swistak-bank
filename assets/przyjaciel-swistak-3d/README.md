# Świstak 3D

Model i siedem scen pochodzą z `maciejtos/swistak-bank`, commit `221d2d5`. Zmiany lokalne: 30 FPS, ograniczenie warstw futra i rozdzielczości renderowania, zęby +3%, natychmiastowe chowanie oraz osiem krótkich gestów reagujących na interfejs.

Kod źródłowy: `src/`. Three.js i licencja: `vendor/`. Gotowy skrypt przeglądarkowy: `dist/przyjaciel_swistak.iife.js`.

Przebudowa z głównego katalogu projektu: `node tools/build-companion.cjs`, następnie `python tools/prepare_site.py`.

Interakcje i dymki są w głównym `przyjaciel_świstak.js` oraz `companion.css`. Opcja `managedInteraction` przekazuje obsługę kliknięć adapterowi strony, zapobiegając uruchamianiu dwóch scen jednocześnie.

API krótkich gestów: `react('approve'|'error'|'wave'|'think'|'celebrate'|'point'|'stretch'|'lookAway')`. Gesty mają łagodne wejście i wyjście. Podczas scen z rekwizytami reaguje głowa, a ruch łap nie zaburza kontaktu z przedmiotami. Przy ograniczonym ruchu gesty nie uruchamiają ciągłej animacji.
