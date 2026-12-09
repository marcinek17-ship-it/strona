# Fruit Fusion

Samodzielna gra HTML5 (Canvas 2D + JavaScript + CSS). Bez CDN, bundlera, zewnętrznych reklam i pobierania zasobów. Wszystkie skrypty są ładowane lokalnie w kolejności zależności.

## Uruchomienie

Otwórz `index.html` bezpośrednio lub uruchom statyczny serwer z tego katalogu, np. `python -m http.server 8000`, a następnie wejdź na http://localhost:8000. W portalu osadź ten sam plik przez iframe. W przypadku Androida katalog można skopiować jako webDir przyszłego projektu Capacitor; sam projekt natywny nie jest dołączony.

## Moduły

- config.js: owoce, rozmiary, punktacja, moce, wyzwania, RNG i losowanie workowe.
- physics.js: stały krok 120 Hz, kolizje kołowe, tarcie, obrót, bezpieczne łączenie.
- game.js: zasady, punktacja, combo, tryby, limit, power-upy i przepełnienie.
- graphics.js: oryginalne grafiki proceduralne, cache, cząsteczki, renderer planszy.
- storage.js: wersjonowany zapis, normalizacja i statystyki.
- audio.js: efekty Web Audio, limit częstotliwości.
- i18n.js: wspólny słownik PL/EN.
- ads.js: opcjonalny adapter reklam nagradzanych.
- ui.js: ekrany, sterowanie, pauza, pętla renderowania.
- selftest.js: testy logiki i fizyki.

Aby zastąpić konkretny owoc, ustaw jego właściwość `asset` w config.js na lokalną ścieżkę PNG/WebP względem index.html. Nieudane ładowanie zachowuje grafikę proceduralną.

## Testy

W konsoli przeglądarki: `FruitFusion.SelfTest.run()` albo `FruitFusion.SelfTest.run(100)` dla większej liczby symulacji. Wynik zawiera passed, failed, errors. Testy obejmują rdzeń, nie zastępują ręcznej oceny fizyki i grafiki na realnych urządzeniach.

## Reklamy

Domyślnie nie ma reklam ani przycisków reklamowych. Przyszła integracja: `FruitFusion.Ads.configure({showRewarded: async (kind) => /* true tylko po potwierdzonym obejrzeniu */ false})`. Dostępne rodzaje: revive (po przepełnieniu) i refill (w pauzie). Każda nagroda raz na rozgrywkę, niedostępna w wyzwaniach.

## Integracja

Repozytorium nowe-gry początkowo zawierało tylko README. Gra nie zmienia repozytorium strona, jego rejestru ani innych gier. Do publikacji na portalu potrzebne jest późniejsze podłączenie katalogu i wpisu w rejestrze, jeśli portal tego wymaga.

## Ograniczenia

Własna fizyka kołowa jest przybliżeniem kształtów owoców; balans wymaga rzeczywistych sesji graczy. Brak muzyki (efekty dźwiękowe są dostępne). Brak natywnej aplikacji i aktywnego SDK reklam.

## Aktualizacja 1.1
20 wyzwań, w tym liczniki stworzonych owoców, kombinacji, limity czasu i ukryty podgląd. Wyzwanie 3 ma 150 upuszczeń, a 12 ma 80 ze względu na dostępne owoce. Sklep: 100 monet na start, 1 moneta za 25 punktów zakończonej gry, 50 za pierwsze ukończenie wyzwania; darmowe użycie każdej mocy, następnie maksymalnie dwa zakupione użycia na rodzaj w klasycznym/na czas. Wyzwania nie korzystają z zapasu. Zapis migruje automatycznie pod dotychczasowym kluczem.

## Aktualizacja 1.2
Obrysy kolizji są próbkowane z tego samego kształtu co grafika, obracają się z owocem i uwzględniają ściany, dno, przepełnienie i wybór młotka. Liście, łodygi i drobne wklęsłości nie są częścią wypukłego collidera. Brzoskwinia, melon i arbuz mają odrębne kształty. Nowa ekonomia: 50 monet dla nowych zapisów, 1 moneta za 50 punktów, 25 za pierwsze ukończenie wyzwania. Dotychczasowy stan monet pozostaje bez zmian.

Testy: `FruitFusion.SelfTest.challenges()`, `FruitFusion.SelfTest.physics(20)`, `await FruitFusion.SelfTest.balance(2)` (bot; liczba prób na wyzwanie, nie dowód rozwiązywalności). `FruitFusion.Dev.startChallenge(20)`, `FruitFusion.Dev.startClassic()`, `FruitFusion.Dev.addFruit(11, 270, 350)`, `FruitFusion.Dev.setTime(5)`, `FruitFusion.Dev.finish(true)`, `FruitFusion.Dev.hitboxes(true)`, `FruitFusion.Dev.exit()`. Tryb testowy pracuje na kopii danych i nie zapisuje postępów, monet ani zakupów. Włącz go po powrocie do menu.

## Aktualizacja 1.2.1
Punkty kontaktu na obrysach, moment bezwładności, impulsy kątowe i tarcie w punkcie styku. Owoce mogą toczyć się i przechylać po uderzeniu poza środkiem. Przy niskiej prędkości i rzeczywistym podparciu przez prawie poziomą krawędź wygaszana jest drobna oscylacja wielokątnego obrysu. Grafiki i obrysy pozostają bez zmian. Testy obejmują moment obrotowy od dna oraz od uderzenia innego owocu, a test spoczynku pozwala na naturalne toczenie przed zatrzymaniem.

## Aktualizacja 1.3
30 wyzwań w trzech grupach po 10 (25/40/60 monet za pierwsze ukończenie), dotychczasowe 20 zachowuje identyfikatory oraz seedy. Zapis v3 automatycznie mapuje stare rekordy i ukończenia na nowe numery. Kolejne wyzwania odblokowują się liniowo, wcześniej ukończone pozostają dostępne. Reklamy nadal domyślnie wyłączone: adapter `showRewarded(kind)` obsługuje dodatkowo `challenge_time` (+30 s) i `challenge_drops` (+10 upuszczeń). `revive` usuwa najwyższe owoce (minimum 3). Jedna kontynuacja na próbę, tylko po potwierdzeniu reklamy; wyzwania bez mocy i tryb testowy nie oferują reklam. Ukryty podgląd pozostaje ukryty po kontynuacji. Fizyka v1.2.1 bez zmian.

## Aktualizacja 1.3.1
Usunięto dekoracyjne liście, łodygi i koronę ananasa ze wszystkich proceduralnych grafik owoców, również w ikonach. Korpusy, kolory, faktury, mimika, rozmiary, obrysy kolizji i fizyka bez zmian. Reklamy pozostają niepodłączone.

## Aktualizacja 1.3.2
Przywrócono krótką łodyżkę wiśni i brzoskwini, miniaturowe listki jabłka i gruszki, drobną koronę truskawki i zwartą trójlistną koronę ananasa. Winogrono, cytryna, pomarańcza, melon i arbuz pozostają bez górnych dekoracji. Korpusy, faktury, kolory, hitboxy, fizyka i mechaniki bez zmian.
