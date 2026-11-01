# Świstak Bank

Lokalny projekt edukacyjny. Otwórz index.html; można też udostępnić katalog lokalnym serwerem HTTP. Korzystaj z jednego adresu, aby strony współdzieliły dane.

## Konta demonstracyjne

| Login | Hasło | Rola |
| --- | --- | --- |
| jan.nowak | jan123 | Klient, początkowo 5000 zł |
| admin | admin123 | Administrator |
| obsluga | obsluga123 | Obsługa klienta |
| doradca | doradca123 | Doradca kredytowy |
| makler | makler123 | Makler |

## Pliki i funkcje

- auth.js: lokalne dane, role, przelewy, odbiorcy, pożyczki i zlecenia maklerskie.
- app.js: nawigacja i widoki banku, formularze, oferty oraz komunikaty.
- style.css: wspólne style i responsywność.
- przyjaciel_świstak.js i companion.css: obecna maskotka, jej pozycjonowanie, scenki i podpowiedzi. Podłącza komponent WebGL 3D z paczki Claude w assets/przyjaciel-swistak-3d. Wariant IIFE działa bez importów modułowych i bez pobierania zasobów z sieci. Model powstaje w kodzie; GLB jest dodatkowym eksportem.
- AUDYT.md: zakres wykonanych kontroli i ograniczenia.

Klient ma dostęp do salda, przelewów, historii, odbiorców z pięcioma ikonami, pożyczek i losowanych propozycji edukacyjnych. Pożyczki obejmują kalkulator rat (stałe 8% rocznie, bez prowizji), wycofanie przed decyzją, wypłatę po akceptacji i ręczną spłatę rat. Obsługa przekazuje wnioski doradcy; doradca je akceptuje lub odrzuca. Administrator zarządza kontami i pracownikami. Makler obsługuje demonstracyjny rejestr zleceń. Kantor symuluje kursy i nie zmienia salda.

Dane są w localStorage pod kluczem swistak_bank_v1; sesja w sessionStorage. Hasła są zapisane lokalnie i role nie stanowią zabezpieczenia przed właścicielem przeglądarki. Brak połączenia z rzeczywistym bankiem, automatycznego pobierania rat i naliczania opóźnień. Do zastosowania produkcyjnego potrzebny jest serwer, bezpieczna autoryzacja i baza danych.

Kantor: kantor.html i kantor.js. Waluty PLN/EUR/USD/CZK, symulacja co 5 sekund, oznaczenia zmiany względem poprzedniego kursu, zamiana kierunku i aktualizowany przelicznik. Górne menu rozwija się przyciskiem na ekranach do 1000 px; Escape zamyka listę i przywraca fokus.

Podsumowanie zawiera miesięczne wpływy i wydatki, pozostałe pożyczki, ostatnie operacje, panel kart demonstracyjnych i kopiowanie rachunku. Historia umożliwia wyszukiwanie, filtry dat i rodzaju, strony po 20 operacji oraz eksport dopasowanych wyników CSV. Przelewy mają podsumowanie przed zatwierdzeniem; z listy odbiorców można przejść bezpośrednio do przelewu. Formularze logowania i rejestracji obsługują autouzupełnianie i podgląd hasła. Końcowa rata rozlicza pozostałe grosze wynikające z zaokrągleń.

Typografia: Onest (SIL OFL 1.1), plik lokalny assets/fonts/onest.css i licencja w assets/fonts/. Font nie wymaga internetu. Interfejs prowadzi użytkownika przez dwa etapy przelewu, pokazuje lokalne wskazówki rachunku, czytelne statusy pożyczek i dalsze kroki w pustych widokach. Nazwa aktualnej sekcji pozostaje widoczna również przy zwiniętym menu.

Panel kart umożliwia czasową blokadę i zmianę limitu karty demo. Odbiorcy są w „Zrób przelew” → „Moi odbiorcy”; odbiorcy.html zachowano jako przekierowanie dla starszych linków. Oferty obejmują przykładowe lokaty 3/6 miesięcy, konto oszczędnościowe i pożyczkę oraz kalkulator odsetek brutto. Są to symulacje, bez zakładania produktów ani zmiany salda.

Oferty mają osobny motyw katalogowy: jasne tło, numerowane wiersze produktów i boczny kalkulator (na telefonie pod listą). Wybrany produkt jest oznaczany w katalogu i formularzu. Oprocentowanie oraz wyniki nadal są wyłącznie przykładową symulacją.


Ostatnie porządki: kod własny bez komentarzy, zachowane licencje bibliotek. IK korzysta z buforów obiektów, historia z indeksu wyszukiwania, kantor z buforowanych formaterów i komórek DOM. Zmiany źródeł komponentu wymagają ponownego zbudowania dist; wyniki kontroli opisano w AUDYT.md.
