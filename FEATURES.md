# Usprawnienia interfejsu Świstak Banku

Wdrożenie: `enhancements.js`, `style.css`, `ui-bootstrap.js` oraz integracja w `app.js` i `auth.js`. Zasoby nie wymagają dodatkowej biblioteki. Efekty uruchamiają się przy interakcji; ograniczony ruch wyłącza ozdobne animacje. Dane finansowe pochodzą z Bank.data(), a operacje zatwierdza dotychczasowe API.

| Nr | Funkcja | Gdzie sprawdzić |
|---|---|---|
| 1 | Jednorazowy połysk karty | Najedź na kartę w panelu konta |
| 2 | Rozwijana srebrna folia | Najedź na link górnego menu |
| 3 | Nadgryzione krawędzie | Główne przyciski formularzy i CTA |
| 4 | Faktura wafelka | Wniosek o kartę i sekcja planu |
| 5 | Fala od punktu kliknięcia | Przyciski, przy włączonym ruchu |
| 6 | Wciskanie przycisków | Przytrzymaj główny przycisk |
| 7 | Aktywna ramka formularza | Ustaw kursor w polu |
| 8 | Przesuwane podkreślenie | Menu, zakładki przelewu, filtry ofert |
| 9 | Ruch ikon menu | Najedź lub użyj Tab |
| 10 | Wygląd zaznaczonego kafelka | Wybierz odbiorcę lub kolor |
| 11 | Przewijane karty ze scroll snap | Katalog ofert |
| 12 | Równe kolumny porównania | Pod katalogiem ofert |
| 13 | FAQ na details/summary | Strona główna i Oferty |
| 14 | Dialog zatwierdzenia | Ostatni przycisk wysłania przelewu; anulowanie nic nie zapisuje |
| 15 | Menu operacji | Przycisk ⋯ w historii i ostatnich operacjach |
| 16 | Powiadomienia w rogu | Sukcesy i błędy formularzy |
| 17 | Trzy kroki przelewu | Dane, sprawdzenie, gotowe |
| 18 | Oś czasu | Historia → Oś czasu, reaguje na filtry |
| 19 | Kategorie | Znaczniki przy operacjach, ustalane z typu i tytułu |
| 20 | Grupowanie rachunku | Rachunek w panelu i potwierdzeniu; kopiowany jest pełny numer |
| 21 | Animowana blokada karty | Po wydaniu karty debetowej; przełącznik steruje API |
| 22 | Pasek celu | Panel → Ustaw plan |
| 23 | Okrągły postęp | Ten sam cel oszczędnościowy |
| 24 | Budżet wydatków | Prawdziwe wydatki bieżącego miesiąca i własny limit |
| 25 | Kalendarz i osiągnięcia | Dni rzeczywistych wpływów, pierwszy przelew, osiągnięty cel |
| 26 | Wyróżnienie zmienionej kwoty | Odświeżenie salda lub podsumowania historii |
| 27 | Kopiowanie bez alertu | Panel → Kopiuj; komunikat dopiero po udanym zapisie do schowka |
| 28 | Unoszące etykiety | Pola formularzy |
| 29 | Znacznik poprawności | Wypełnione pole zgodne z regułami formularza |
| 30 | Krótkie wyróżnienie błędu | Próba wysłania niepoprawnego formularza |
| 31 | Pokaż/ukryj hasło | Ikona oka na logowaniu i rejestracji |
| 32 | Jasny/ciemny | Przycisk wyglądu w nagłówku |
| 33 | Prosty wybór wyglądu | Tylko jasny lub ciemny, zgodnie z aktualnym wyborem użytkownika |
| 34 | Ramki klawiatury | Przejście klawiszem Tab |
| 35 | Płynne checkboxy | Dzwonek → Pokazuj krótkie powiadomienia |
| 36 | Kafelki odbiorców | Przelew; inicjały i końcówka rachunku |
| 37 | Rozwijane wyszukiwanie | Historia → Szukaj operacji |
| 38 | Małe przyciski filtrów | Historia: Wszystkie/Wpływy/Wydatki i okres |
| 39 | Szkielety ładowania | Pobieranie danych panelu i ofert |
| 40 | Ilustrowane puste widoki | Brak operacji; przycisk pierwszego przelewu |
| 41 | Przyklejone nagłówki | Przewijana tabela na dużym ekranie |
| 42 | Container queries | Plan dopasowuje kolumny do swojej szerokości |
| 43 | Zanikające krawędzie | Przewijany katalog; maska reaguje na pozycję |
| 44 | Płynne nagłówki | clamp() dopasowuje nagłówki do szerokości |
| 45 | Wydruk potwierdzenia | Historia → ⋯ → Potwierdzenie i druk; osobny biały dokument |
| 46 | Powrót na górę | Lewy dolny róg po przewinięciu |
| 47 | Panel powiadomień | Dzwonek w nagłówku; lista bieżącej sesji danego konta |
| 48 | Pasek pobierania | Nagłówek, śledzi faktyczne żądania i znika po zakończeniu |
| 49 | Dymki przy krawędziach | Ikony nagłówka; dymek Świstaka zachowuje dopasowanie do ekranu |
| 50 | Ograniczony ruch | Systemowe prefers-reduced-motion; bez fal i połysku, spokojne stany |

## CAPTCHA: ugryziony puzzel

Przeciągnij ugryziony fragment w otwór wafelka albo użyj suwaka. Strzałki pozwalają dopasować położenie; Enter zatwierdza. Każde wyzwanie losuje położenie otworu, wysokość, smak, liczbę śladów zębów, ich głębokość i stronę, wzór i okruszki. Tolerancja wynosi cztery jednostki obrazka, niezależnie od skali ekranu. Nie trzeba trafiać idealnie w piksel. Sukces wyrównuje fragment i pokazuje „Chrup!”. Błędna próba pozostawia postęp do poprawienia.

Dowód jest sprawdzany na serwerze, jednorazowy, przypisany do przeglądarki i formularza, ważny trzy minuty. Zachowane są limity prób i CSRF. To własna weryfikacja demonstracyjna; rozwiązanie w przeglądarce nie zapewnia ochrony porównywalnej z dostawcami antybotowymi.

## Dane i trwałość

Plan to notatka użytkownika w localStorage tej przeglądarki, osobna dla loginu. Nie zmienia salda, nie rezerwuje pieniędzy i jest tak opisany w interfejsie. Kalendarz i wydatki używają rzeczywistych operacji konta. Powiadomienia są w sessionStorage osobno dla loginu. Wygląd jest zapamiętywany lokalnie i stosowany przed renderowaniem strony.

## Weryfikacja

`node tools/test-ui-features.cjs` sprawdza zapis planu bez zmiany salda, motywy między stronami, powiadomienia, wybór odbiorcy, anulowanie i wykonanie jednego przelewu, filtry osi czasu, osobny wydruk, oferty, mobilny układ i faktyczny stan pobierania. Test używa bazy tymczasowej. Dodatkowo testy CAPTCHA, nawigacji i API sprawdzają wygaśnięcie, błędne hasło, odtwarzanie połączenia, jednorazowe dowody i brak powielania operacji.

## Dopracowanie strony głównej i interakcji

Strona główna ma animowane fale, dwukrotny połysk karty i delikatny przechył pod kursorem. Fale pauzują poza widokiem i po ukryciu karty przeglądarki; ograniczony ruch wyłącza animacje. Nawigacja używa dwóch metalicznych połówek składających się wokół etykiety, także podczas obsługi klawiaturą.

FAQ zawiera osiem praktycznych instrukcji dotyczących demonstracji, odbiorców, przelewów, historii i potwierdzeń, blokady i limitu karty, połączenia z serwerem, celu oszczędnościowego i wafelka.

Dziesięć nowych reakcji ruchowych: nasłuchiwanie (FAQ i rozwijane sekcje), rozglądanie się z łapą nad oczami (szukanie i historia), pisanie łapami (formularze), chwytanie (kopiowanie rachunku), zasłona łapami (blokada karty), ukłon (wybór odbiorcy), wzruszanie ramionami (anulowanie), zaciekawione zerknięcie (oferty i motyw), odmierzanie łapami (plan i podsumowanie), podskok (powrót do góry). Reakcje mają odstęp zapobiegający ciągłemu przerywaniu animacji. Trwająca scenka z rekwizytem kończy się szybciej przed uruchomieniem gestu, żeby ręce i przedmiot nie walczyły o tę samą pozycję. Dymek aktualizuje położenie wraz z głową i pozostaje w granicach ekranu.

`node tools/test-new-interactions.cjs` sprawdza nowe animacje, pozycje wszystkich rekwizytów przez pełne siedem scen, chowanie przedmiotów po scenie, kolejkę reakcji, FAQ, dwa motywy, folię i mały ekran.
