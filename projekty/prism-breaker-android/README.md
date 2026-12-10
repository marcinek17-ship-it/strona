# Prism Breaker — test aplikacji Android

Osobny projekt Capacitor, niezależny od strony WWW. Nie zawiera drugiej ręcznie utrzymywanej kopii gry. Kanoniczne źródło: `../../games/prism-breaker/game/`.

## Pierwsze uruchomienie (Windows)

1. Pobierz aktualne `strona/main` przez GitHub Desktop (Fetch origin, a następnie Pull origin), albo sklonuj całe repozytorium.
2. Zainstaluj Node.js 22 lub nowszy i aktualne Android Studio wraz z Android SDK. Użyj JDK dostarczanego przez Android Studio zgodnego z wersją Gradle wygenerowanego projektu.
3. Otwórz folder `projekty/prism-breaker-android` i uruchom `START_ANDROID_TEST.bat`. Skrypt pobierze zależności npm, wygeneruje lokalne `www` i platformę `android`, zsynchronizuje pliki i otworzy Android Studio.
4. W Android Studio zaczekaj na Gradle Sync, zainstaluj brakujące komponenty SDK, jeśli IDE o to poprosi. Podłącz telefon z włączonym debugowaniem USB (zaakceptuj autoryzację) lub wybierz emulator. Kliknij Run ▶.

Jeżeli wolisz terminal w tym folderze:

```powershell
npm install
npm run android:add
npm run android:sync
npm run android:open
```

`android:add` wykonuj tylko przy pierwszym tworzeniu platformy. Przy kolejnych aktualizacjach użyj `npm run android:sync` i ponownie uruchom aplikację. Nie usuwaj istniejącego folderu android, jeśli zawiera własne zmiany.

## Test i pliki

Aplikacja uruchamia lokalny HTML/CSS/JS bez połączenia z portalem. W testach sprawdź start offline, dotyk/paletkę, menu PL/EN, pauzę po opuszczeniu aplikacji, przywracanie zapisów, dźwięk, skalowanie i przycisk Wstecz. Androidowe zapisy są oddzielne od wersji WWW.

Debug APK: w Android Studio użyj opcji budowania APK lub w terminalu po synchronizacji:
```powershell
cd android
.\gradlew.bat assembleDebug
```
Typowa ścieżka: `android/app/build/outputs/apk/debug/app-debug.apk`. Nie jest to wersja do publikacji w Google Play.

## Przed publikacją

- Tymczasowy identyfikator: `com.projectmstudio.prismbreaker`. Ustal ostateczny przed pierwszą publikacją i konfiguracją AdMob.
- Bazą jest Capacitor 8; skrypt nie przypina starej wersji 6 z katalogu gry. Sprawdź aktualne wymagania SDK, JDK, Gradle i Google Play, zwłaszcza target API.
- Wygeneruj własną ikonę, ekran startowy, sprawdź systemowe paski, orientację i zachowanie przycisku Wstecz na realnym urządzeniu.
- AdMob nie jest podłączony. Istniejący adapter BB.Ads ukrywa przycisk nagradzany bez dostawcy. Nie dodano testowych ani produkcyjnych reklam.
- Przygotuj podpisany release AAB w Android Studio (Generate Signed Bundle / APK, Android App Bundle), bez umieszczania kluczy i haseł w repo.
- Uzupełnij politykę prywatności, formularze Google Play, materiały sklepu i wymagane zgody reklamowe.

`www`, `node_modules` oraz wygenerowana platforma `android` są lokalne i ignorowane przez Git na etapie testu. Zachowaj lokalny package-lock.json; jeżeli będziemy utrzymywać natywne zmiany w repozytorium, zmienimy reguły ignorowania świadomie. Nie publikuj folderu `projekty/` jako zasobów publicznego portalu.

Status: przygotowany szkielet testowy. Zależności i natywny projekt zostaną wygenerowane na komputerze z internetem i Android SDK; nie ma jeszcze zbudowanego APK/AAB.
