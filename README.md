# Clario – skaner składu jedzenia i kosmetyków

Darmowa aplikacja na Androida (później iOS): skanuje kod kreskowy albo zdjęcie składu
i ocenia produkt. Wszystko działa na telefonie – bez serwera, kont i reklam.
Do internetu wychodzi tylko kod kreskowy (do Open Food Facts i Open Beauty Facts).

Dane produktów: © współtwórcy [Open Food Facts](https://world.openfoodfacts.org) i
[Open Beauty Facts](https://world.openbeautyfacts.org), licencja
[ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

## Wymagania

- Node.js 20+ (sprawdzone na 24) i npm
- (od etapu 3) telefon z Androidem i aplikacją **Expo Go** w tej samej sieci Wi-Fi

## Uruchomienie od zera

```bash
cd mobile
npm install
npm test               # testy jednostkowe (bez internetu)
npm run typecheck      # sprawdzenie typów TypeScript
npm run live-check     # prawdziwe zapytania do obu baz
npm run live-check -- 5900017078731   # własny kod kreskowy
```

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

## Końcowy plik APK (Android)

APK budujemy lokalnie i za darmo (etap 6): `npx expo prebuild` + Gradle. Potrzebne są Java (JDK 17)
i Android SDK. Ten sam projekt da też plik AAB do Google Play. Szczegóły i klucz podpisu opiszemy w etapie 6.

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
mobile/                 aplikacja Expo (TypeScript)
  app.json              nazwa pakietu pl.clario.skaner, wersja, allowBackup=false
  src/config.ts         nazwa aplikacji, kontakt do User-Agent, limity zapytań
  src/sources.ts        pobieranie z Open Food Facts i Open Beauty Facts
  src/__tests__/        testy Jest
  scripts/live-check.ts sprawdzenie na żywo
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
2. 🔧 Słownik składników (30 jedzenie + 30 kosmetyki, ze źródłami), parser, ocena + testy
3. Ekran skanera i wyniku (test na telefonie)
4. Zdjęcie składu i OCR na telefonie (ML Kit), poprawianie tekstu
5. Historia (SQLite), eksport/import, błędy i brak internetu
6. Podpisany APK i AAB budowane lokalnie, polityka prywatności, materiały do Google Play,
   zamknięty test (min. 12 testerów przez 14 dni)
7. Wersja iOS
