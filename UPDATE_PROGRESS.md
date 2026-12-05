# Aktualizacja kampanii — stan roboczy

Bazowy commit: a3efa2aa47c669e53df7804d2ef6d410a2c935fd. Gałąź robocza, nie scalać przed zakończeniem testów.

## Etap 1 — przegląd architektury
- Odczyt plików źródłowych HTML/CSS/JS i konfiguracji repozytorium. Silnik obecnie łączy logikę, Canvas, animacje i kontrolery UI. Typy przeszkód są rozpoznawane przez osobne flagi komórek, boss jest jednym obiektem gameState.boss; potrzebna dalsza refaktoryzacja w etapach 4–6.
- Zidentyfikowano powiązanie liczby gwiazdek z ekonomią, wymuszony start od poziomu 7 i mieszanie zapisu testowego z normalnym. Wydarzenia są statyczne, statystyki współdzielą wejście, nie ma skutecznego wygasania. 

## Etap 2 — wykonano kod
- Jedna gwiazdka za pierwsze zwycięstwo, osobny próg monet, bonus monet bossa, koszty budowy 1/2/3/4/4/6, blokada poziomu 41. Historia ukończeń, testowy stan w pamięci, migracja starego zapisu na podstawie poziomu i rozdziału. Stare zapisy nie zawierają historii zwycięstw, więc nie da się wiarygodnie oddzielić dawnych skoków testowych od ukończeń; migracja zakłada ciągłość. Nie resetuje zasobów. Jeżeli dawniej wydano więcej gwiazdek niż wynika z nowego budżetu, saldo wynosi 0 aż do pokrycia różnicy kolejnymi zwycięstwami.
- Zachowano stare zadania wydarzeń do wymiany w etapie 8–9.

## Etap 3 — wykonano kod
- Większe ramki, ikony, cyfry i adaptacyjne odstępy; nie zmieniono reszty lobby.

## Etap 4 — rozpoczęto
- Skala kafelków nie wymusza już minimalnych 28 px, które wyprowadzały szerokie plansze poza Canvas. Dodano obsługę pointercancel. Nadal brak pełnych stałych układów i poziomów 25–40.

## Testy faktyczne
- Parser JavaScript (new Function) dla zmienionych skryptów.
- Testy jednostkowe logiki zapisu i zwycięstwa w środowisku JS z atrapą localStorage/UI: 8 progression/economy assertions passed.
- Nie uruchomiono gry w przeglądarce; testy wizualne, interakcje i pełna kampania pozostają do weryfikacji.

## Etapy 4–7 — kod roboczy
- 40 stałych układów klejnotów (wygenerowanych na etapie przygotowania danych, sprawdzonych pod kątem ruchów; nie ręcznie dobranych kafelek po kafelku), mapy 25–40 według specyfikacji, usunięto generator 25+.
- Zawyżone cele starych map: 5/moss/14/12, 5/ice/8/7, 7/moss/10/9, 8/ice/10/8, 8/moss/12/9 (dostosowano do faktycznej liczby pól, zgodnie z poprzednim zachowaniem silnika).
- Klucze, klątwy, przeciwnicy, fazy, ataki, bariery i grafiki Canvas. Wspólny model przeciwników i cele dynamiczne. Piorun nie przyspiesza liczników.
- Testy JS z atrapą DOM: start wszystkich 40 plansz, brak początkowych dopasowań, dostępny ruch, potencjalne drogi kluczy; klątwa, faza bossa, bariera, klucz strażnika, pokonanie przeciwnika, odbiór klucza. Brak potwierdzenia wygrywalności i testów wizualnych.

## Etapy 8–9 — kod roboczy
- Baza 106 wariantów, 27 rodzajów. Rozkład 2 łatwych i etapowe punkty zgodne ze specyfikacją. Generator dobiera warianty na podstawie pozostałych map, obiektów i kosztów budowy, stosuje 180 prób losowania z priorytetem różnorodności, dopuszcza zastąpienie trudnego średnim. Szacowane tempo 6 poziomów/dzień i heurystyczne limity zwykłych akcji; brak gwarancji rzeczywistego tempa/wykonania. Nie zakłada kluczy/klątw generowanych przez przeciwników ani farmienia przegranych.
- Zapis edycji, dat, listy, statystyk, nagród i archiwum. Wygasanie zamraża dostępne etapy i statystyki. Nowa edycja po odebraniu dostępnych nagród. Stare rozpoczęte wydarzenia zachowują poprzednie zadania do zakończenia, by nie utracić nagród.
- Testy generatora przy 13 poziomach gracza, oba typy: na 1,10,19,20,21,25,28,30 uzyskano 27 typów bez korekt trudności, na 35 uzyskano 27 typów (6/11 korekt), na 38,39,40,41 brak wykonalnego pełnego wydarzenia. Sprawdzono liczebność, unikalność wariantów, dokładnie 2 łatwe, punkty, rozkład na etapy i kolejność progów. Nie uruchomiono wizualnych testów przeglądarkowych.

## Etap 10 — regresja i poprawki końcowe
- Poprawiono sprawdzanie legalnych zamian z kluczami, zbieranie klucza po zamianie bez kaskady, wygasanie zmiany fazy po boosterze i tasowanie (większa liczba prób, zachowanie obiektów specjalnych, możliwość restartu przy braku rozwiązania, zwrot niewykorzystanego boostera).
- Przeprowadzono testy regresji rzeczywistych skryptów w środowisku JavaScript z atrapą DOM/Canvas: wszystkie 40 poziomów uruchomiono po dwa razy, porównano stałe układy, sprawdzono wymiary, początkowe dopasowania, potencjalne drogi kluczy i dopasowanie do obszaru 320×440. Wywołano renderowanie każdej planszy oraz jeden rzeczywisty legalny ruch z kaskadą na każdym poziomie. 40/40 testów ruchu zakończonych poprawnie.
- Dodatkowe testy: odporność i odbiór kluczy, rozprzestrzenianie i limit klątwy, osobne liczniki przeciwników, limit kluczy, brak ataku po śmierci, faza 2, bariera (blokowanie, przełamanie i wygaśnięcie), deduplikacja obrażeń bossa, migracja, monety, gwiazdki, blokady rozdziałów, izolacja testów, zapis edycji i listy zadań, naliczanie zablokowanego etapu, jednorazowe nagrody, odblokowanie, wygasanie i odnowienie edycji. Wynik: PASS.
- Dodano powtarzalny skrypt `tests/regression.js` do uruchomienia przez `node tests/regression.js` (Node.js 18+). Testy wykonano na kodzie w środowisku JS z atrapami; nie uruchamiano polecenia Node na komputerze użytkownika.
- **Pozostała weryfikacja manualna:** rzeczywiste renderowanie i dotyk w przeglądarce, pełne przejście kampanii 1–40, balans limitów ruchów i ekonomii, faktyczna wykonalność wydarzeń w założonym czasie. Nie traktować testów automatycznych jako potwierdzenia pełnej wygrywalności.
