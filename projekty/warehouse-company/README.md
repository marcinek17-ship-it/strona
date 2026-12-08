# Warehouse Company Web

Osobna, przeglądarkowa wersja prototypu gry magazynowej. Projekt nie modyfikuje istniejącej wersji Godot.

## Uruchomienie

Najprościej kliknąć dwukrotnie `START_PROTOTYPE.bat`. Okno terminala musi pozostać otwarte podczas gry.

### Test z portalu

Nie otwieraj plików `index.html` dwuklikiem — aplikacja gry używa modułów JavaScript i potrzebuje serwera HTTP.
Z katalogu głównego portalu uruchom `START_PORTAL_TEST.bat` (z tego projektu: `../../START_PORTAL_TEST.bat`). Skrypt otworzy stronę główną portalu.
Warehouse Company jest pod adresem `http://127.0.0.1:8000/games/warehouse-company/index.html`; terminal serwera musi pozostać otwarty
na czas testu.

Uruchomienie ręczne:

```powershell
npm install
npm run dev
```

Vite pokaże lokalny adres gry. Sterowanie komputerowe: `WASD`, mysz, `E`, `Q`, `Spacja`, `Shift`. Klawisz `E` wykonuje interakcję oraz odkłada trzymaną paczkę; `Q` anuluje ustawianie mebla. Czułość myszy, pole widzenia oraz widoczność podpowiedzi można zmienić w ustawieniach; wartości zapisują się w przeglądarce. Na urządzeniu dotykowym pojawia się joystick, przeciąganie po prawej stronie ekranu oraz przycisk interakcji.

## Pierwszy etap

- mała hala testowa 3D;
- kamera pierwszoosobowa;
- kolizje i ruch;
- otwierana brama;
- podnoszenie i odkładanie paczki;
- pasek pięciu pól z testowym telefonem pod klawiszem `2`;
- plac przed halą, telefoniczne zamawianie dostaw, bus i kurier;
- rozmowa z kurierem oraz samodzielny odbiór paczki;
- responsywny interfejs;
- modele Kenney Building Kit na licencji CC0.

## Budowanie

```powershell
npm run build
```

Wynik trafia bezpośrednio do `../../games/warehouse-company/game/` i jest osadzany przez stronę
`../../games/warehouse-company/index.html`. Dzięki temu wersja na portalu korzysta z własnych
modeli 3D oraz z zachowanego zapisu przeglądarki.
