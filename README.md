# Żywioły i Magia — Match-3

Gra HTML5/JavaScript z Canvas 2D i lokalnym zapisem postępu.

## Uruchomienie

1. Pobierz gałąź roboczą `upgrade-match3-campaign`.
2. Uruchom lokalny serwer HTTP w katalogu projektu, np. `python -m http.server 8000`.
3. Otwórz http://localhost:8000/ w przeglądarce.

Kampania zawiera 40 poziomów i dwa rozdziały. Każde pierwsze ukończenie poziomu daje 1 gwiazdkę. Tryb testowy dostępny przez ustawienia nie zmienia normalnego zapisu.

## Testy

Z zainstalowanym Node.js 18+:

```sh
node tests/regression.js
````

Testy wykorzystują atrapę DOM i Canvas, sprawdzają logikę, a nie rzeczywisty wygląd. Szczegóły aktualizacji, testów i ograniczeń: [UPDATE_PROGRESS.md](UPDATE_PROGRESS.md).

Gałąź robocza wymaga jeszcze ręcznych testów w przeglądarce i pełnego przejścia kampanii przed publikacją.
