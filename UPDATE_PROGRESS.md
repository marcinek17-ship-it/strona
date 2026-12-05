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
