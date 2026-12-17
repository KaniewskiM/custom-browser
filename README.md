# Przegladarka

Lekka przegladarka desktopowa zbudowana na Electronie i silniku Chromium. Projekt udostepnia wlasny pasek kart i adresu, strone nowej karty, zakladki oraz ustawienia prywatnosci.

## Zrzuty ekranu

![Okno przegladarki ze strona Google](screenshots/browser-google.png)
![Widok strony Messenger w karcie](screenshots/browser-messenger.png)
![Ustawienia przegladarki](screenshots/browser-settings.png)

## Funkcje

- Karty, nawigacja wstecz/dalej, odswiezanie i pasek adresu.
- Wbudowana strona nowej karty i konfigurowalna strona startowa.
- Wybor domyslnej wyszukiwarki (Google, DuckDuckGo, Brave i Bing).
- Zakladki oraz pasek zakladek.
- Opcjonalny AdBlocker oparty na @ghostery/adblocker-electron.
- Ustawienia wygladu i zachowania TikToka w tle.
- Silnik Chromium dostarczany przez Electron.

## Wymagania

- Windows 10/11.
- Node.js i npm.
- Polaczenie z internetem przy pierwszym uruchomieniu, aby pobrac zaleznosci.

## Uruchomienie

Uruchom `start.bat`. Skrypt sprawdza Node.js i npm, instaluje zaleznosci przez `npm ci`, jesli brakuje lokalnego Electrona, a nastepnie uruchamia aplikacje.

Mozna tez uzyc terminala w katalogu projektu:

```powershell
npm ci
npm start
```

## Dane uzytkownika i prywatnosc

Konfiguracja (ustawienia, zakladki i historia) jest zapisywana lokalnie w katalogu danych aplikacji Electron uzytkownika. Nie jest wysylana do tego repozytorium. Lokalny `browser_config.json`, zrzuty sesji, dane historii i `node_modules` sa wykluczone przez `.gitignore`.

Otwierane strony moga otrzymywac dane zgodnie z wlasnymi politykami prywatnosci. AdBlocker ogranicza czesc reklam i trackerow, ale nie gwarantuje pelnej anonimowosci ani ochrony przed wszystkimi zagrozeniami.

## Struktura projektu

- `src/main/` â€” proces glowny Electron, konfiguracja i karty.
- `src/renderer/` â€” interfejs przegladarki.
- `scripts/` â€” pomocnicze skrypty zrodlowe.
- `screenshots/` â€” zrzuty interfejsu uzyte w tym README.

## Rozwiazywanie problemow

- Jesli `start.bat` zglasza brak Node.js lub npm, zainstaluj Node.js i uruchom skrypt ponownie.
- Jesli instalacja zaleznosci sie nie powiedzie, sprawdz polaczenie z internetem i wykonaj `npm ci` w katalogu projektu.
- Bledy uruchomienia mozna sprawdzic, uruchamiajac `npm start` z terminala.

## Licencja

Projekt deklaruje licencje MIT w `package.json`.