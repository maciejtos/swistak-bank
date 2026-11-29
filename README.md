# Świstak Bank

Aplikacja działa lokalnie na Node.js 24+ i SQLite. Apache nie jest potrzebny.

## Uruchomienie

Otwórz `Uruchom-bank.cmd`. Plik uruchamia serwer i otwiera http://127.0.0.1:8765/; ponowne otwarcie korzysta z już działającego serwera.

Możesz też uruchomić `node server/server.cjs`. Dane są w `data/swistak.sqlite` i pozostają po zamknięciu serwera. Nie usuwaj tego pliku.

Po zmianach strony: `python tools/prepare_site.py`. Po zmianach modelu: `node tools/build-companion.cjs`, a następnie przebuduj stronę. Skrypty i style publikowane przez serwer otrzymują wersje zależne od zawartości, aby przeglądarka pobierała aktualne pliki.

## Konta demonstracyjne

| Login | Hasło | Rola |
| --- | --- | --- |
| jan.nowak | jan123 | Klient |
| admin | admin123 | Administrator |
| obsluga | obsluga123 | Obsługa klienta |
| doradca | doradca123 | Doradca kredytowy |
| makler | makler123 | Makler |

Nowe hasła mają 10–128 znaków. Hasła demonstracyjne pozostają bez zmian.

## Baza i jej prezentacja

Aktualna baza ma 17 tabel: 12 obsługuje funkcje banku, a 5 logowanie i ochronę formularzy. Kwoty są przechowywane w groszach. Kolumny `payload` zachowują dodatkowe dane profilu i szczegóły operacji. Operacje bankowe są wykonywane w transakcjach. Aktualne relacje odczytaj w DBeaverze z kluczy obcych; `diagram-bazy.png` przedstawia wcześniejszy model, sprzed uproszczenia.

Usunięto nieużywane `Rachunki_Maklerskie` i `Aktywa_Maklerskie`. Zlecenia maklera wskazują klienta oraz pracowników, którzy je utworzyli, przejęli i zamknęli. Symbol, liczba jednostek, limit ceny i status mają osobne kolumny SQL. Symulator giełdy nadal działa niezależnie od zleceń maklera.

Sesja jest powiązana z użytkownikiem i przeglądarką (`Klienci_Bezpieczenstwa`). Usunięcie wygasłego identyfikatora przeglądarki usuwa jego sesje i wyzwania CAPTCHA. `Limity_Zadan` celowo nie mają klucza obcego: dotyczą też anonimowych żądań, a ich klucze są skrótami, nie identyfikatorami klientów. Nieudane logowanie nieistniejącym loginem może mieć pustego użytkownika w `Logi_Logowania`.

Tabele pożyczek, harmonogramu i historii statusów są wypełniane po złożeniu i obsłużeniu wniosku. Pusta tabela nie oznacza nieużywanej funkcji.

Migracja w `server/migrations.cjs` wykonuje się raz przy uruchomieniu. Przed zmianą starej bazy tworzy spójną kopię SQLite `data/swistak.sqlite.before-schema-v1-*.bak`, uwzględniającą plik WAL. Zmiany struktury są transakcyjne. Jeżeli stare tabele maklerskie zawierają aktywa lub niezerowe środki, migracja zatrzymuje się bez usuwania tych danych.

Do obejrzenia całej struktury, danych i relacji użyj [DBeaver Community](https://dbeaver.io/download/):

1. Utwórz połączenie typu SQLite.
2. Wskaż istniejący plik `C:\Uczelnia\Świstak\data\swistak.sqlite`.
3. Otwórz węzeł Tables i zakładkę Diagram. Zakładki poszczególnych tabel pokazują dane i definicje SQL.

Nie ma dodatkowego panelu bazy w aplikacji. Schemat źródłowy jest w `server/schema.sql`.

## Interfejs i Świstak

Kantor jest dostępny w Ofertach, bez osobnego skrótu w głównej nawigacji. Stopka publiczna nie zawiera skrótów do odbiorców i historii; pojawiają się one po zalogowaniu klienta.

Maskotka bazuje wyłącznie na wersji z repozytorium `maciejtos/swistak-bank`, commit `221d2d5`. Jej aktywne pliki są w `assets/przyjaciel-swistak-3d/`, `style.css` i `przyjaciel_świstak.js`. Stary model, Apache oraz nieużywane eksporty i grafiki zostały usunięte z katalogów roboczych do Kosza.

Postać jest większa o 20% (264 px na komputerze, 204 px na telefonie; mniejsza wyłącznie dla bardzo niskiego okna). Inicjalizacja WebGL odbywa się po pokazaniu treści i pobraniu danych konta.

Renderowanie jest ustawione na 30 FPS w scenkach i w spoczynku. Ukryta postać, niewidoczna karta i spoczynek przy ograniczonym ruchu zatrzymują pętlę. Profil zwykły używa 6 warstw futra zamiast 12; lekki 3 zamiast 6. Zęby powiększono o 3%.

Oprócz siedmiu scen są krótkie reakcje ruchowe: potakiwanie, przeczenie, machanie, namysł, radość, wskazywanie, przeciąganie i odwracanie wzroku przy haśle. Dodatkowo działa dziesięć gestów powiązanych z interakcjami strony, opisanych w FEATURES.md. Zachowania losowe nie powtarzają od razu ostatnich wyborów. Dymki znajdują się nad głową, a schowanie maskotki jest zapamiętywane między stronami.

## Weryfikacja formularzy

CAPTCHA to sreberko z trzema Świstakami i mylącymi kształtami. Światło przesuwa się myszą, dotykiem lub strzałkami; kliknięcie, stuknięcie lub Enter zaznacza znaleziony kształt. Wyzwanie jest jednorazowe, przypisane do przeglądarki i rodzaju formularza, ważne 3 minuty i sprawdzane na serwerze. To demonstracyjna interakcja, nie odpowiednik komercyjnej ochrony antybotowej.

Po utracie połączenia formularz wyświetla instrukcję uruchomienia serwera oraz „Połącz ponownie”, bez kasowania wpisanych danych. Żądania zmieniające dane nie są automatycznie ponawiane po błędzie sieci.

## Ograniczenia demonstracji

Hasła są haszowane scrypt; sesje korzystają z ciasteczek HttpOnly i SameSite=Strict, tokenów CSRF i limitów żądań. Publiczne konta testowe nie nadają się do prawdziwej bankowości.

Kantor i giełda są symulatorami. Zlecenia maklera są zapisywane w bazie, ale ich zamknięcie nie oznacza rzeczywistej transakcji giełdowej. Formularz kontaktowy nie wysyła wiadomości. Publikacja samych plików na GitHub Pages nie uruchamia API ani bazy.

Przejścia między podstronami korzystają z asynchronicznego pobierania danych; interfejs nie używa synchronicznego XMLHttpRequest. Kalkulator rat oblicza podgląd lokalnie, a operacje bankowe nadal zatwierdza serwer. Podczas pobierania danych widać stan ładowania.

## Interfejs

Wdrożono 50 usprawnień wyglądu i obsługi. Opis miejsc i zachowania znajduje się w [FEATURES.md](FEATURES.md). Motyw i kolor wybierasz ikoną w nagłówku; dzwonek otwiera powiadomienia. Plan oszczędnościowy jest prywatną notatką w tej przeglądarce i nie zmienia salda.

## Interfejs

Wdrożono 50 usprawnień opisanych w [FEATURES.md](FEATURES.md). Wygląd zmienisz ikoną w nagłówku, a listę komunikatów otworzysz dzwonkiem. Plan oszczędnościowy jest prywatną notatką w tej przeglądarce i nie zmienia salda. Kalendarz i wydatki korzystają z rzeczywistych operacji konta. Historia oferuje oś czasu i druk potwierdzenia.

## Sprawdzenie

`node tools/test-database.cjs`
`node tools/test-api-security.cjs`
`node tools/test-captcha-game.cjs`
`node tools/test-captcha-ui.cjs`
`node tools/test-ui-features.cjs`
`node tools/test-new-interactions.cjs`
`node tools/test-interactions.cjs`
`node tools/test-navigation.cjs`
`node tools/test-ui-features.cjs`
`node tools/test-new-interactions.cjs`
`node tools/test-companion-lifecycle.cjs`
`node tools/test-companion-loader.cjs`
`node tools/test-companion-performance.cjs`
`node tools/test-security.cjs`
`node tools/test-performance.cjs`
`node tools/test-offers-catalog.cjs`
`python tools/check_site.py`

Testy bazy i formularzy używają osobnych baz tymczasowych. Testy maskotki pod adresem lokalnym logują konto demonstracyjne i nie wykonują przelewów.

## Animacje i porównanie CAPTCHA

Dziesięć statycznych makiet CAPTCHA znajdziesz pod adresem `http://127.0.0.1:8765/test-captcha.html`. To wyłącznie podglądy wizualne, bez rozwiązywania, resetowania i zapisu wyboru.

### Nowa seria CAPTCHA

Laboratorium prezentuje zaparowane okienko, czekoladową linię, okruchy pod magnesem, ciepło dłoni, zamek plecaka, odcisk łapki, lupę odkrywcy, hologram, przekrój wafelka i prześwietlanie sreberka. Są to nieruchome makiety, bez weryfikacji użytkownika. Test: `node tools/test-captcha-lab.cjs`.

### Papierowy przelew i sreberko w stopce

Scenka formularza przelewu ma osobny rekwizyt kartki i sterowanie etapami: wyciągnięcie, pisanie przy zmianie danych, zwijanie w sreberko po poprawnym przejściu do podsumowania, rozwinięcie przy poprawianiu i schowanie po potwierdzonej operacji. Ołówek celuje w powierzchnię kartki, a zapisane kreski są dekoracyjne — tekst użytkownika nie trafia do tekstury modelu. Animacja nie opóźnia wysyłania żądania ani nie decyduje o wyniku operacji.

Stopka ma rozwijającą się srebrną wstążkę pod linkami, także przy obsłudze klawiaturą. Nie zasłania tekstu ani nie zmienia rozmiaru linków. Ograniczony ruch wyłącza przejścia. Test: `node tools/test-transfer-animation.cjs`.

### Pozycje rąk i wyciąganie rekwizytów

Animacje mają wspólną pozycję spoczynkową, boczną trasę wyciągania rekwizytów i ograniczenia nadgarstków. Test: `node tools/test-arm-anatomy.cjs`.

## Wspólny wygląd i motywy

Wszystkie 17 stron korzysta wyłącznie z `style.css`. Pozostałe arkusze zostały usunięte; katalog public zawiera kopię tego samego pliku. Kolory obu motywów są zdefiniowane w końcowej sekcji wspólnych tokenów. Panel oszczędzania pokazuje osobny stan bez celu i wyróżnia wyłącznie dni rzeczywistych wpływów. Test przekrojowy: `node tools/test-redesign.cjs`.

### Chowanie do norki

Przycisk widoczności uruchamia krótką animację wyskoku lub schowania do otworu. Szybkie ponowne kliknięcie odwraca ruch. Po schowaniu model nie renderuje klatek. Ograniczony ruch wyłącza przejście. Test: `node tools/test-burrow.cjs`. Po zakończeniu lub przerwaniu scenki rekwizyty wracają do stanu zamkniętego i niewidocznego.

## Organizacja projektu

Pliki HTML i skrypty w katalogu głównym są źródłami strony. `style.css` jest jedynym arkuszem. `server` zawiera API i obsługę bazy. `assets` zawiera grafiki i źródła modelu. `tools` zawiera uruchamianie, budowanie i testy regresji. `public` powstaje automatycznie z plików źródłowych. Baza użytkowników pozostaje w `data/swistak.sqlite`.

Weryfikacja logowania i rejestracji losuje trzy rodzaje porównania wzorów: ugryzienie, polewę i pieczęć. Wybór odbywa się kliknięciem lub klawiaturą; stan zadania jest oddzielony od jego prezentacji. Mechanizm nadal jest weryfikacją demonstracyjną, nie usługą antybotową do rzeczywistej bankowości.

### Światło przez sreberko

Wersja 10 na podstronie testowej jest działającym prototypem: latarka odsłania trzy losowo ukryte Świstaki. Kliknięcie lub stuknięcie zaznacza znalezionego. Strzałki przesuwają światło, Enter wybiera. Postęp nie znika po nietrafieniu, nie ma limitu czasu, a przycisk nowego ukrycia resetuje planszę. Pozostałe dziewięć propozycji pozostaje statycznymi makietami. Logowanie nie korzysta z tego prototypu.

### Weryfikacja przy logowaniu

Logowanie korzysta z dyskretnego sreberka: delikatne światło odsłania trzy Świstaki. Dopiero znalezienie całej trójki odblokowuje wysłanie formularza. Odświeżenie i wygaśnięcie zerują zadanie, zachowując wpisane dane logowania. Logowanie i rejestracja korzystają z tego samego zadania: trzy Świstaki wśród sześciu podobnych sylwetek (zając, ptak, szyszka). Delikatny ruch nie przesuwa pól trafienia. Pomyłka nie kasuje postępu, a ograniczony ruch wyłącza animacje. Testy myszy, dotyku, klawiatury, resetu i błędu hasła: `node tools/test-captcha-ui.cjs`.

## Paczka do repozytorium Git

Archiwum zawiera źródła oraz gotowy katalog `public`, więc po rozpakowaniu można uruchomić `Uruchom-bank.cmd` z Node.js 24+. Pierwsze uruchomienie utworzy nową bazę z kontami demonstracyjnymi. Paczka nie zawiera lokalnych kont, sesji, historii operacji ani logów.

Katalogi `public` i `data` są ignorowane przez Git. Po sklonowaniu repozytorium przygotuj katalog strony poleceniem `python tools/prepare_site.py` (Python 3), a następnie uruchom `node server/server.cjs`. Zbudowany model Świstaka i licencja Three.js są dołączone. Zmiana źródeł modelu wymaga przebudowania przez `node tools/build-companion.cjs`.

Jeżeli masz już klon repozytorium, rozpakuj paczkę do niego bez zastępowania katalogu `.git`. Sprawdź `git status`, potem wykonaj `git add .`, `git commit -m "Aktualizacja Świstak Bank"` i `git push`. Gdy zaczynasz nowe repozytorium, najpierw wykonaj `git init`, ustaw adres własnego repozytorium przez `git remote add origin ADRES_REPOZYTORIUM` i wypchnij wybraną gałąź. Bazy użytkowników nie dodawaj do repozytorium.

Klient otwiera biuro maklerskie z Ofert. Składa własne zlecenie kupna lub sprzedaży z limitem, śledzi status i może wycofać dyspozycję przed przejęciem przez maklera. Rejestr maklerski jest przechowywany w SQLite. Portfel na stronie giełdy pozostaje osobnym modułem zapisanym w przeglądarce. Nazwy spółek nawiązują do Świstaka, sreberka, wafelka i Alp; istniejące symbole zachowano, aby nie zerować zapisanych portfeli.

Panel inwestycyjny (`gielda.html`) łączy notowania, portfel, transakcje i rejestr zleceń. Jeden formularz umożliwia wybranie obsługi w panelu albo przez maklera. Zlecenia z obu źródeł są sortowane razem według daty, z oznaczeniem sposobu obsługi. Stary adres `makler.html` przekierowuje klienta do wspólnej historii; dla pracownika nadal otwiera panel obsługi.

## Publikacja strony

Po poprawnym sprawdzeniu gałęzi `main` GitHub Actions publikuje przygotowany katalog `public` pod adresem https://maciejtos.github.io/swistak-bank/. Publikowane są wyłącznie zasoby strony, bez bazy i kodu serwera. GitHub Pages nie wykonuje Node.js: publiczna strona startowa działa, a logowanie i operacje wymagają osobnego serwera aplikacji. Lokalnie pełna wersja działa przez `Uruchom-bank.cmd`.
