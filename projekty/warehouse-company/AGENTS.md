# Zasady pracy nad projektem warehouse\_company\_web

## Zakazane foldery i działania (oszczędność limitu i kontekstu)

* NIGDY nie skanuj ani nie czytaj `node\_modules/`, `dist/`, `.vite/` ani plików `.zip`.
* NIE uruchamiaj `npm run build` po małych zmianach. Do sprawdzenia poprawności kodu używaj `npx tsc --noEmit`.
* Wykonuj minimalne, punktowe edycje zamiast przepisywać całe pliki.

## Mapa projektu (`src/`)

* `src/data/products.ts` — JEDYNY plik do edycji przy dodawaniu nowych mebli/produktów (sklep w telefonie, koszyk i rozpakowywanie generują się z niego automatycznie).
* `src/types.ts` — wspólne typy TypeScript.
* `src/scene/world.ts` — hala, plac, biuro, brama, drzwi, materiały, kamera gracza, telefon w ręce, dekoracje Kenney.
* `src/systems/time.ts` — zegar gry (2s = 1 min), pauza tylko w ustawieniach, płynne światło (dzień / wieczór / noc).
* `src/systems/furniture.ts` — paczki, rozpakowywanie nożem, podnoszenie i ustawianie mebli (podgląd zielony/czerwony, obrót `R`, zatwierdzenie `E`, anulowanie `Q`, stawianie na blatach).
* `src/systems/delivery.ts` — automatyczny sklep w telefonie, koszyk, kolejka dostaw, bus, kurier i rozładunek.
* `src/systems/economy.ts` — saldo firmy, formatowanie waluty i synchronizacja liczników gotówki.
* `src/systems/orders.ts` — oferty sprzedaży, testowe zamówienia i śledzenie zamówienia na HUD.
* `src/systems/save.ts` — zapis świata, dostaw i salda firmy w `localStorage`.
* `src/ui/dom.ts` — pobranie elementów HUD z `index.html`.
* `src/ui/settings.ts` — panel ustawień i zapis w `localStorage`.
* `src/main.ts` — lekki plik spinający pętlę gry, sterowanie (PC + mobile), hotbar i interakcje.
* `src/styles.css` — style interfejsu HUD.

## Dodawanie nowych assetów 3D

* Nowe modele `.glb` są wrzucane ręcznie przez użytkownika do `public/assets/...` — nie szukaj ich w archiwach ZIP.
* Przy większych zmianach najpierw przedstaw krótki plan (jakie pliki zmienisz i jak to zadziała), zanim zaczniesz edycję.

## Zapis, sterowanie i serwer

- **Ochrona zapisu (`localStorage`):** NIGDY nie zmieniaj nazwy klucza zapisu ani nie resetuj postępu gracza. Każde nowe pole w `src/systems/save.ts` musi mieć bezpieczną wartość domyślną (migracja wsteczna), a przy błędzie odczytu nie nadpisuj istniejącego zapisu czystym stanem.
- **Stały układ klawiszy:** Trzymaj się obecnego sterowania (`E` interakcja, `LPM` użycie z ręki, `PPM` akcja dodatkowa/zdejmowanie, `R` obrót, `Tab` zamówienia) — nie dodawaj nowych losowych klawiszy.
- **Stały port:** `vite.config.ts` ma na stałe `port: 5173` i `strictPort: true` — nie zmieniaj tego.

