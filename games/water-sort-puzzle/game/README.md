# Water Sort Puzzle — ProjectM Studio

Samodzielna gra HTML5 (Canvas 2D + HTML/CSS + JavaScript), bez bibliotek zewnętrznych, CDN, backendu i aktywnych reklam.

## Uruchomienie

Otwórz `games/water-sort-puzzle/index.html` lokalnie albo uruchom statyczny serwer z katalogu gry: `python -m http.server 8000`, następnie http://localhost:8000. Na portalu można użyć iframe. Nie dodano integracji portalu ani projektu Android.

## Moduły

- `js/core.js`: konfiguracja, wspólne zasady, generator, solver, zapis, ekonomia, powery, adapter reklam i testy.
- `js/i18n.js`: słownik PL/EN.
- `js/renderer.js`: skalowany Canvas, szkło, płyny, animacje, efekty, Web Audio.
- `js/ui.js`: ekrany, kampania, sklep, sterowanie, DEBUG, cykl gry.

Kampania ma osiem jawnie zapisanych układów na poziomach 1, 2, 10, 20, 35, 50, 70 i 100. Od wersji 1.1 generator kampanii miesza wszystkie jednostki, odrzuca pełne jednokolorowe probówki i wybiera plansze z większą liczbą bloków kolorów. Kandydat musi mieć rozwiązanie znalezione przez deterministyczny solver z limitem liczby stanów (nie czasu) i ponownie zweryfikowane właściwymi zasadami po dodaniu mechanik. Awaryjny układ odwracalny też nie ma gotowych probówek. Kampania używa wyłącznie numeru poziomu i stałej wersji generatora 2; seed przekazany z zewnątrz nie zmienia zwykłej kampanii. Wszyscy gracze korzystający z tej wersji mają identyczne układy, kolory, mechaniki i pojemności. Pierwsze dwa poziomy nadal uczą podstaw. Oznaczenia ręcznych poziomów są tylko w DEBUG. Nie zmieniaj wersji generatora kampanii po publikacji bez świadomej migracji. Solver podpowiedzi nadal używa ścieżki dowodowej lub ograniczonego asynchronicznego DFS; trudność i balans wymagają oceny w rzeczywistej grze.

## Zmiany 1.2

Kłódka otwiera się tylko po ukończeniu probówki bezpośrednio po lewej w kolorze kłódki. Generator przestawia parę probówek i przelicza ścieżkę rozwiązania; pozostałe plansze zachowują swój układ logiczny. Układ rzędów jest deterministyczny zależnie od poziomu i szerokości ekranu, a para z kłódką zawsze pozostaje w jednym rzędzie. Power Odkryj dostępny od poziomu 20 kampanii; sklep pokazuje liczbę dostępnych zakupów oraz liczbę kolejnych nowych poziomów potrzebnych do zakupu bez reklam. Ceny i nagrody bez zmian. Rozpoczęte stare plansze z kłódką rozpoczynają się od nowa, zasoby i ukończone poziomy pozostają.

## Zmiany 1.2.1

Blokadę otwiera pełna probówka w kolorze kłódki bezpośrednio po lewej lub prawej w tym samym rzędzie. Granice rzędów nie są sąsiedztwem. Plansze z kłódkami mają stałe rzędy na wszystkich urządzeniach, a rozmiar probówek dopasowuje się do ekranu. Dodatkowa probówka nie przesuwa istniejących sąsiadów. Poziom 100 ma zweryfikowane rozwiązanie bez powerów. Wersja zapisu 4; rozpoczęte starsze plansze z kłódką zostają odtworzone od początku, pozostałe postępy i zasoby pozostają.

## DEBUG

`index.html?debug=1`: dowolny poziom, szybkie przyciski ośmiu poziomów ręcznych, poprzedni/następny, restart, testy mechanik, nielimitowane powery, metadane. DEBUG korzysta z kopii zapisu i nie zapisuje go do localStorage. Przed publikacją wyłącz `WaterSort.Config.debugEnabled` w konfiguracji.

## Testy

W konsoli: `await WaterSort.SelfTest.run(150)`.
Raport: passed, failed, boards, verified, limits, fallbacks, errors.
Testy wersji 1.2 obejmują rozwiązania plansz, sąsiedztwo blokad, zróżnicowane układy rzędów oraz dostępność powerów i licznik zakupów. Nie jest to test przeglądarkowy ani ocena balansu.

## Zapis i reklamy

Klucz: `projectm_water_sort_save`; zapis w wersji 4. Generator kampanii w wersji 2. Stare ukończone poziomy, monety, powery i ustawienia pozostają; rozpoczęta nieukończona plansza kampanii v1 zostanie zastąpiona nowym układem o tym samym numerze. Nowy zapis: 25 monet, po 1 cofnięciu, podpowiedzi i dodatkowej probówce, 0 odkryć. Nagrody: 8 kampania, 12 wprowadzenie mechaniki, 25 dzienna, 4 szybka gra. Ceny bez zmian. Wyzwanie dnia według daty UTC. Przykład przyszłej konfiguracji:
```js
WaterSort.Ads.configure({
  showRewarded: async kind => false, // true tylko po potwierdzonym zakończeniu prawdziwej reklamy
  interstitialEnabled: false,
  showInterstitial: async () => {}
});
```
Typy nagród: undo, extra, hint, double. Bez dostawcy nie ma nagród reklamowych ani przycisków reklamowych. Nie ma muzyki, są lokalnie generowane efekty Web Audio.

## Repozytorium

`marcinek17-ship-it/nowe-gry`, gałąź `create-water-sort-puzzle`, utworzona na podstawie `main`. Wszystkie pliki gry pod `games/water-sort-puzzle/`. Bez merge i bez ingerencji w Fruit Fusion.
