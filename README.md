# Clario – skaner składu jedzenia i kosmetyków

Darmowa aplikacja na Androida (później iOS): skanuje kod kreskowy albo zdjęcie składu
i ocenia produkt. Wszystko działa na telefonie – bez serwera, kont i reklam.
Do internetu wychodzi tylko kod kreskowy (do Open Food Facts i Open Beauty Facts).

Dane produktów: © współtwórcy [Open Food Facts](https://world.openfoodfacts.org) i
[Open Beauty Facts](https://world.openbeautyfacts.org), licencja
[ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

## Wymagania

- Node.js LTS (20+, sprawdzone na 24) i npm – pobierz z <https://nodejs.org>.
  Jeśli `npm` „nie istnieje”, to znaczy, że Node.js nie jest zainstalowany (po instalacji otwórz terminal na nowo).
- Telefon z aplikacją **Expo Go** w tej samej sieci Wi-Fi co komputer
- Python 3 (opcjonalnie) do `tools/check_ingredients.py`

## Uruchomienie od zera

```bash
cd mobile
npm install
npm test               # testy jednostkowe (bez internetu)
npm run typecheck      # sprawdzenie typów TypeScript
npm run live-check     # prawdziwe zapytania do obu baz
npm run live-check -- 5900017078731   # własny kod kreskowy
npm start              # aplikacja w Expo Go (kod QR)
python3 ../tools/check_ingredients.py   # sprawdzenie słownika składników
```

## Ekrany

1. **Skaner** – aparat czyta kod kreskowy; można też wpisać kod, zrobić zdjęcie składu albo wpisać skład.
2. **Skład** – zdjęcie → rozpoznany tekst, który **trzeba sprawdzić i poprawić** przed oceną; albo wpisanie ręczne.
3. **Wynik** – ocena 0–100 i kolor, „za co punkty” (dotknij → źródło progu), składniki
   (dotknij → „dlaczego” i źródło), „Popraw skład”, źródło danych i licencja ODbL.
4. **Historia** – zapisana tylko na telefonie; otwiera wynik także bez internetu.
5. **Ustawienia i dane** – moje alergeny, eksport/import JSON, prywatność, źródła.

**Alergeny:** 14 grup z rozporządzenia UE 1169/2011 (zał. II). Wybrane w Ustawieniach pokazują się na wyniku
jako wyraźne ostrzeżenie (także „może zawierać”). Wykrywanie po słowach w składzie – to pomoc, nie gwarancja.

Brak internetu: produkt zeskanowany wcześniej pokazuje się z pamięci telefonu; skład ze zdjęcia
lub wpisany ocenia się zawsze offline.

## Testowanie na telefonach w Expo Go (iPhone i Android)

1. Zainstaluj **Expo Go** na telefonie: App Store (iPhone) albo Google Play (Android).
   Projekt używa Expo SDK 58, a Expo Go ze sklepu obsługuje najnowsze SDK.
2. Na komputerze:
   ```bash
   cd mobile
   npm start              # telefon w tej samej sieci Wi-Fi co komputer
   npm run start:tunnel   # telefon w innej sieci (np. u mamy) – przez darmowy tunel
   ```
3. Zeskanuj kod QR z terminala:
   - **iPhone**: zwykłym aparatem, potem dotknij powiadomienia „Otwórz w Expo Go”.
   - **Android**: przyciskiem „Scan QR code” w aplikacji Expo Go.
4. Komputer z `npm start` musi być włączony przez cały czas testu: Expo Go pobiera z niego kod.

Gdy telefon się nie łączy:
- iPhone: przy pierwszym uruchomieniu Expo Go zapyta o dostęp do „sieci lokalnej” – zezwól
  (Ustawienia → Expo Go → Sieć lokalna).
- Zapora na komputerze (Ubuntu): `sudo ufw allow 8081/tcp`.
- Tunel (`npm run start:tunnel`) wymaga darmowego konta Expo: raz wykonaj `npx expo login`.

Ograniczenia Expo Go:
- Rozpoznawanie tekstu na telefonie (ML Kit, etap 4) **nie działa w Expo Go**, bo Expo Go ma tylko
  wbudowane moduły. Zdjęcie składu przetestujemy w zbudowanym APK na Androidzie.
- Na iPhonie samodzielna aplikacja (bez Expo Go) wymaga płatnego konta Apple Developer (99 USD/rok)
  i Maca albo usługi budowania. Na razie iPhone = tylko Expo Go.

## Plik APK i Google Play

Instrukcja krok po kroku (narzędzia, klucz podpisu, budowanie APK/AAB, lista do Google Play,
zamknięty test 12 testerów × 14 dni, formularz „Bezpieczeństwo danych”): **[docs/wydanie-android.md](docs/wydanie-android.md)**.
Polityka prywatności (do GitHub Pages): [docs/index.md](docs/index.md).
Teksty i grafiki do sklepu: [docs/google-play/](docs/google-play/).

Szybko (gdy narzędzia są zainstalowane):
```bash
cd mobile && npx expo prebuild --platform android
cd android && ./gradlew assembleRelease   # APK: app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease                   # AAB: app/build/outputs/bundle/release/app-release.aab
```

## Ocena 0–100 (`mobile/src/scoring.ts`, liczby w `mobile/src/scoring-config.ts`)

- **Jedzenie z bazy** (są cukry, sól i tłuszcze nasycone): start 100.
  - Cukry > 5 g/100 g: −10, > 22,5 g: −20. Sól > 0,3 g: −10, > 1,5 g: −20.
    Tłuszcze nasycone > 1,5 g: −10, > 5 g: −20. Progi z brytyjskich wytycznych „świateł”
    (FSA, Annex 3, Table 2).
  - NOVA 4 (ultraprzetworzone): −15.
  - Składnik ze słownika: `limit` −5, `avoid` −15 (każdy raz, razem najwyżej −50).
  - Plusy (razem najwyżej +10): błonnik ≥ 3 g/100 g +3, ≥ 6 g +5; białko ≥ 12% energii +3,
    ≥ 20% +5. Progi jak w oświadczeniach żywieniowych UE (rozporządzenie 1924/2006).
- **Kosmetyki, zdjęcie składu, jedzenie bez wartości odżywczych**: tylko składniki
  (`limit` −5, `avoid` −15), oznaczone jako **ocena częściowa**.
- **„Za mało danych”**: brak składu albo słownik zna mniej niż 30% składników.
- Kolory: ≥ 75 zielony, ≥ 50 żółty, ≥ 25 pomarańczowy, poniżej czerwony.
- Każda odjęta i dodana pozycja jest pokazywana z powodem i źródłem.
- Nieznany składnik = „brak oceny”, nigdy „bezpieczny”.

## Struktura

```
mobile/                   aplikacja Expo (TypeScript)
  app.json                pakiet pl.clario.skaner, wersje, allowBackup=false, uprawnienia
  plugins/withReleaseSigning.js  podpisywanie APK/AAB kluczem spoza repozytorium
  src/app/                ekrany (Expo Router): index, text, result, history, settings
  src/components/ui.tsx   wspólne elementy wyglądu
  src/config.ts           nazwa aplikacji, kontakt do User-Agent, limity zapytań
  src/sources.ts          pobieranie z Open Food Facts i Open Beauty Facts
  src/data/               słownik składników (JSON) + opis formatu
  src/ingredients.ts      wczytanie słownika i szukanie składnika
  src/parser.ts           podział składu na składniki
  src/scoring.ts          ocena 0–100
  src/scoring-config.ts   wszystkie progi i punkty
  src/analyze.ts          skład -> składniki -> ocena
  src/ocr.ts              rozpoznawanie tekstu na telefonie (ML Kit)
  src/db.ts, storage.ts   lokalna baza SQLite: historia, poprawki, ustawienia, cache
  src/backup.ts           eksport/import JSON (z numerem wersji formatu)
  src/__tests__/          testy Jest
  scripts/live-check.ts   sprawdzenie na żywo
tools/check_ingredients.py  sprawdza pola słownika (Python)
docs/                     polityka prywatności, instrukcja wydania
```

## Jak działa pobieranie (`src/sources.ts`)

1. Kod jest sprawdzany (8–14 cyfr). Zły kod nie wychodzi do internetu.
2. Najpierw pytamy Open Food Facts, a jeśli produktu tam nie ma, Open Beauty Facts.
   Zapytania idą po kolei, najwyżej jedno na 700 ms (limit OFF to 100/min).
3. Każde zapytanie ma nagłówek `User-Agent: Clario/<wersja> (<kontakt>)` i limit czasu 10 s.
4. Wynik: `found` (produkt), `not_found`, `invalid_code` albo `error` (np. brak internetu).
   Gdy baza nie odpowiedziała, nie twierdzimy, że produktu nie ma.
5. Brak składu w bazie → `ingredientsText = null` → aplikacja zaproponuje zdjęcie składu.
   Brakujące wartości odżywcze to `null`, nigdy 0.

## Wersje i nazwa pakietu

- Nazwa pakietu (Android i iOS): `pl.clario.skaner` – **nie zmieniać po pierwszym wydaniu**.
- `version` w `app.json` i `package.json`: wersja widoczna dla ludzi (0.1.0, 0.2.0…).
- `android.versionCode`: liczba całkowita, +1 przy każdym pliku wysłanym do Google Play.

## Plan

1. ✅ Pobieranie z obu baz + testy
2. ✅ Parser, ocena + testy; słownik: ✅ jedzenie (41 wpisów), ✅ kosmetyki (38 wpisów, opinie SCCS)
3. ✅ Ekran skanera i wyniku – do sprawdzenia na telefonie
4. ✅ Zdjęcie składu i OCR (ML Kit) + poprawianie tekstu – działa tylko w APK, nie w Expo Go
5. ✅ Historia (SQLite), eksport/import, brak internetu
6. ✅ Podpisany APK i AAB budowane lokalnie, polityka prywatności, materiały do Google Play,
   zamknięty test (min. 12 testerów przez 14 dni)
7. Wersja iOS
