# Przegl&#261;darka

Rozbudowana przegl&#261;darka desktopowa oparta na Electronie i Chromium. Ma w&#322;asny interfejs kart, paska adresu, stron&#281; nowej karty, zak&#322;adki, histori&#281; i ustawienia. Projekt &#322;&#261;czy podstawowe funkcje codziennego przegl&#261;dania z dodatkowymi narz&#281;dziami, takimi jak boczny panel Messengera, modu&#322; blokowania reklam i import danych z Chrome.

## Zrzuty ekranu

![Okno przegl&#261;darki ze stron&#261; Google](screenshots/browser-google.png)

![Messenger otwarty w bocznym panelu przegl&#261;darki](screenshots/browser-messenger.png)

![Ustawienia przegl&#261;darki](screenshots/browser-settings.png)

## Najwa&#380;niejsze funkcje

### Karty i nawigacja

- W&#322;asny pasek kart oraz pasek adresu z obs&#322;ug&#261; adres&#243;w URL i wyszukiwania.
- Przyciski wstecz, dalej, od&#347;wie&#380;, zatrzymaj i strona g&#322;&#243;wna.
- Otwieranie wielu kart, prze&#322;&#261;czanie mi&#281;dzy nimi oraz narz&#281;dzia deweloperskie.
- W&#322;asna strona nowej karty i wyb&#243;r strony startowej.

### Wyszukiwanie i zak&#322;adki

- Konfigurowalna wyszukiwarka: Google, DuckDuckGo, Brave lub Bing.
- Pasek zak&#322;adek, foldery i porz&#261;dkowanie zapisanych stron.
- Import zak&#322;adek z Google Chrome.

### Boczne panele

- Messenger mo&#380;na otworzy&#263; w wysuwanym panelu bocznym bez opuszczania aktualnej karty.
- Przycisk na pasku bocznym pozwala szybko pokaza&#263; lub ukry&#263; panel.
- Widok na screenie przedstawia Messenger w&#322;a&#347;nie w tej bocznej nak&#322;adce, a nie jako osobn&#261; kart&#281;.

### Autorski modu&#322; blokowania reklam

Przegl&#261;darka zawiera w&#322;asny modu&#322; AdBlockera. &#321;&#261;czy integracj&#281; z pakietem `@ghostery/adblocker-electron` z dodatkow&#261; list&#261; znanych domen reklamowych i &#347;ledz&#261;cych, kt&#243;re modu&#322; sprawdza jako filtr uzupe&#322;niaj&#261;cy. Blokowanie mo&#380;na w&#322;&#261;czy&#263; lub wy&#322;&#261;czy&#263; w ustawieniach, a interfejs pokazuje statystyki zablokowanych &#380;&#261;da&#324;.

Bloker ogranicza cz&#281;&#347;&#263; reklam i tracker&#243;w; nie gwarantuje pe&#322;nej anonimowo&#347;ci ani ochrony przed wszystkimi zagro&#380;eniami.

### Historia, has&#322;a i prywatno&#347;&#263;

- Wbudowany widok historii przegl&#261;dania i wyszukiwanie wpis&#243;w.
- Import historii z Chrome oraz import hase&#322; z pliku CSV Chrome.
- Osobny widok zapisanych hase&#322;.
- Ustawienia motywu, koloru akcentu, wyszukiwarki i strony startowej.
- Opcja zapobiegania pauzowaniu film&#243;w TikTok po prze&#322;&#261;czeniu karty lub zminimalizowaniu okna.

Konfiguracja, historia, zak&#322;adki i zapisane dane s&#261; przechowywane lokalnie w katalogu danych aplikacji Electron u&#380;ytkownika. Nie s&#261; cz&#281;&#347;ci&#261; tego repozytorium. Lokalny `browser_config.json`, zrzuty sesji, dane historii i `node_modules` s&#261; wykluczone przez `.gitignore`.

## Wymagania

- Windows 10/11.
- Node.js i npm.
- Po&#322;&#261;czenie z internetem przy pierwszym uruchomieniu, aby pobra&#263; zale&#380;no&#347;ci.

## Uruchomienie

Uruchom `start.bat`. Skrypt sprawdza Node.js i npm, instaluje zale&#380;no&#347;ci przez `npm ci`, je&#347;li brakuje lokalnego Electrona, a nast&#281;pnie uruchamia aplikacj&#281;.

Mo&#380;na te&#380; u&#380;y&#263; terminala w katalogu projektu:

```powershell
npm ci
npm start
```

## Struktura projektu

- `src/main/` â€” proces g&#322;&#243;wny Electron, konfiguracja, karty i integracje.
- `src/renderer/` â€” interfejs przegl&#261;darki, strony historii, hase&#322; i ustawie&#324;.
- `scripts/` â€” pomocnicze skrypty &#378;r&#243;d&#322;owe.
- `screenshots/` â€” zrzuty interfejsu u&#380;yte w tym README.

## Rozwi&#261;zywanie problem&#243;w

- Je&#347;li `start.bat` zg&#322;asza brak Node.js lub npm, zainstaluj Node.js i uruchom skrypt ponownie.
- Je&#347;li instalacja zale&#380;no&#347;ci si&#281; nie powiedzie, sprawd&#378; po&#322;&#261;czenie z internetem i wykonaj `npm ci` w katalogu projektu.
- B&#322;&#281;dy uruchomienia mo&#380;na sprawdzi&#263;, uruchamiaj&#261;c `npm start` z terminala.

## Licencja

Projekt deklaruje licencj&#281; MIT w `package.json`.