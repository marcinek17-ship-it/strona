# Cloudflare Pages — podgląd techniczny
- Repo: strona, gałąź main
- Framework preset: None
- Root directory: root repozytorium (pozostaw puste)
- Build command: node build-pages.cjs
- Build output directory: dist
- Bez kluczy i zmiennych środowiskowych.

Skrypt kopiuje strony HTML, assets i games, pomija projekty, archiwum i narzędzia robocze. Zachowuje zasoby gier, w tym modele 3D i pliki licencyjne. Nie zmienia kodu gier. Lokalnie: node build-pages.cjs.

Podgląd ma nagłówek X-Robots-Tag: noindex, nofollow. To nie jest kontrola dostępu. Przed publiczną premierą uzupełnij dane operatora oraz politykę prywatności, sprawdź dostawcę hostingu i dane, wybierz nazwę, sprawdź gry i usuń nagłówek noindex. Nie włączaj reklam przed przygotowaniem zgód i dokumentacji. Nie udostępniaj roboczego podglądu graczom.
