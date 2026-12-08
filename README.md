# Gierki — folder strony

## Uruchamianie

Uruchom `START_PORTAL_TEST.bat`. Otworzy stronę główną pod adresem:

`http://127.0.0.1:8000/index.html`

Okno serwera musi pozostać otwarte podczas grania. Korzystaj stale z tego samego adresu i portu: zapisy oraz rekordy są przechowywane lokalnie w przeglądarce dla danego adresu. Otwieranie plików dwuklikiem nie wystarczy do wszystkich gier.

## Gdzie co jest

| Miejsce | Zawartość |
| --- | --- |
| `index.html` | Katalog gier, wyszukiwarka i wygląd strony głównej. |
| `kontakt.html`, `o-stronie.html`, `polityka-prywatnosci.html`, `regulamin.html` | Strony informacyjne portalu. |
| `assets/` | Miniaturki, wspólne style i skrypty portalu. |
| `games/` | Wszystkie gry podpięte do portalu, po jednym katalogu na grę. |
| `projekty/` | Osobne projekty źródłowe wymagające budowania. |
| `archiwum/` | Starsze wersje, niepodpięty prototyp i zachowana grafika próbna. |

## Układ każdej gry

```text
games/nazwa-gry/
├── index.html        # Strona portalu: ramka gry, pełny ekran, polecenia
└── game/
    ├── index.html    # Właściwa gra
    └── ...           # Jej skrypty, style i lokalne zasoby
```

Właściwą grę edytuj w `game/`. Oprawę strony danej gry edytuj w nadrzędnym `index.html`. Plik `assets/game-page.js` zawiera rejestr gier i buduje wspólne elementy ich stron.

Wszystkie dotychczasowe adresy stron portalu, np. `games/fruit-fusion/index.html`, pozostały bez zmian. Uporządkowanie przeniosło pliki; nie zmieniało mechaniki ani nazw kluczy zapisu.

## Warehouse Company

- Projekt do rozwijania: `projekty/warehouse-company/`.
- Jego zasady pracy: `projekty/warehouse-company/AGENTS.md`.
- Podgląd deweloperski: `projekty/warehouse-company/START_PROTOTYPE.bat`.
- Gotowa wersja używana przez portal: `games/warehouse-company/game/`.
- Budowanie z katalogu projektu zapisuje wynik w `../../games/warehouse-company/game/`.

Gotowej wersji w `games` nie traktuj jako drugiego projektu źródłowego. Zmiany w projekcie wymagają późniejszego zbudowania wersji portalowej.

## Archiwum

- `archiwum/ping-pong/` — niepodpięty prototyp Ping Ponga.
- `archiwum/ludo/ludo_master_chi_czyk.html` — wcześniejsza wersja Ludo.
- `archiwum/minesweeper/mode_tutorials.html` — wcześniejsza wersja Sapera.
- `archiwum/grafiki/kolorowe-bloki-generated-preview.png` — zachowana wygenerowana miniaturka próbna, nieużywana w katalogu.

W tych folderach zachowano oryginalne pliki. Portal nie korzysta z archiwum.

## Dawne i obecne miejsca

| Dawniej | Teraz |
| --- | --- |
| `core_breaker/` | `games/core-breaker/game/` |
| `fruit-fusion/` | `games/fruit-fusion/game/` |
| `kolko-i-krzyzyk/` | `games/kolko-i-krzyzyk/game/` |
| `orbit_hop_modular/` | `games/orbit-hop/game/` |
| `tower_stack_1_0.html` | `games/tower-stack/game/index.html` |
| `games/<nazwa>/game.html` i pliki gry obok niego | `games/<nazwa>/game/index.html` i pliki w `game/` |
| `warehouse_company_web/` | `projekty/warehouse-company/` |

Dodając nową grę, używaj takiego samego układu. Następnie dodaj jej kafelek w głównym `index.html`, miniaturkę w `assets/` i wpis w `assets/game-page.js`.
