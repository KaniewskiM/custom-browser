# PrzeglÄ…darka

Lekka przeglÄ…darka desktopowa zbudowana na Electronie i silniku Chromium. Projekt udostÄ™pnia wĹ‚asny pasek kart i adresu, stronÄ™ nowej karty, zakĹ‚adki oraz ustawienia prywatnoĹ›ci.

## Zrzuty ekranu

![Okno przeglÄ…darki ze stronÄ… Google](screenshots/browser-google.png)
![Widok strony Messenger w karcie](screenshots/browser-messenger.png)
![Ustawienia przeglÄ…darki](screenshots/browser-settings.png)

## Funkcje

- Karty, nawigacja wstecz/dalej, odĹ›wieĹĽanie i pasek adresu.
- Wbudowana strona nowej karty i konfigurowalna strona startowa.
- WybĂłr domyĹ›lnej wyszukiwarki (Google, DuckDuckGo, Brave i Bing).
- ZakĹ‚adki oraz pasek zakĹ‚adek.
- Opcjonalny AdBlocker oparty na @ghostery/adblocker-electron.
- Ustawienia wyglÄ…du i zachowania TikToka w tle.
- Chromium dostarczany przez Electron.

## Wymagania

- Windows 10/11.
- Node.js i npm.
- PoĹ‚Ä…czenie z internetem przy pierwszym uruchomieniu, aby pobraÄ‡ zaleĹĽnoĹ›ci.

## Uruchomienie

Uruchom start.bat. Skrypt sprawdza Node.js/npm, instaluje zaleĹĽnoĹ›ci przez npm ci, jeĹ›li brakuje lokalnego Electrona, a nastÄ™pnie uruchamia aplikacjÄ™.

MoĹĽna teĹĽ uĹĽyÄ‡ terminala:

    npm ci
    npm start

## Dane uĹĽytkownika i prywatnoĹ›Ä‡

Konfiguracja (ustawienia, zakĹ‚adki i historia) jest zapisywana lokalnie w katalogu danych aplikacji Electron uĹĽytkownika. Nie jest wysyĹ‚ana do tego repozytorium. Lokalny browser_config.json, zrzuty sesji, dane historii i node_modules sÄ… wykluczone przez .gitignore.

Otwierane strony mogÄ… otrzymywaÄ‡ dane zgodnie z wĹ‚asnymi politykami prywatnoĹ›ci. AdBlocker ogranicza czÄ™Ĺ›Ä‡ reklam i trackerĂłw, ale nie gwarantuje peĹ‚nej anonimowoĹ›ci ani ochrony przed wszystkimi zagroĹĽeniami.

## Struktura

- src/main/ â€” proces gĹ‚Ăłwny Electron, konfiguracja i karty.
- src/renderer/ â€” interfejs przeglÄ…darki.
- scripts/ â€” pomocnicze skrypty ĹşrĂłdĹ‚owe.
- screenshots/ â€” zrzuty interfejsu.

## RozwiÄ…zywanie problemĂłw

JeĹ›li skrypt zgĹ‚asza brak Node.js/npm, zainstaluj Node.js i uruchom go ponownie. JeĹ›li instalacja siÄ™ nie powiedzie, sprawdĹş poĹ‚Ä…czenie z internetem i wykonaj npm ci w katalogu projektu. BĹ‚Ä™dy moĹĽna diagnozowaÄ‡ poleceniem npm start.

## Licencja

Projekt deklaruje licencjÄ™ MIT w package.json.
