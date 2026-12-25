# Clario – skaner składu jedzenia i kosmetyków

Darmowa aplikacja na Androida (później iOS): skanuje kod kreskowy albo zdjęcie składu
i ocenia produkt. Wszystko działa na telefonie – bez serwera, kont i reklam.
Do internetu wychodzi tylko kod kreskowy (do Open Food Facts i Open Beauty Facts).

## Pobierz APK (Android)

**[⬇️ Pobierz Clario.apk](https://github.com/nickdawidowicz/Clario/releases/latest/download/Clario.apk)**
– najnowsza wersja, prosto z tego repozytorium
([wszystkie wersje i lista zmian](https://github.com/nickdawidowicz/Clario/releases)).

1. Otwórz link na telefonie z Androidem (7.0 lub nowszym) i pobierz plik.
2. Otwórz pobrany `Clario.apk` i zezwól na instalację z tego źródła (Android zapyta przy pierwszej instalacji).
3. Gotowe. Nowszą wersję instalujesz tak samo – historia zostaje.

Przed przejściem z pliku APK na wersję z Google Play zrób w aplikacji **Ustawienia → Eksportuj dane**
(wersja ze sklepu może wymagać odinstalowania tej z pliku).

Polityka prywatności: <https://nickdawidowicz.github.io/clario-polityka/>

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
python3 ../tools/build_dictionary.py    # odświeżenie dużego słownika (CosIng + EFSA), potrzebny internet
```

## Ekrany

1. **Skaner** – aparat czyta kod kreskowy; można też wpisać kod, zrobić zdjęcie składu albo wpisać skład.
2. **Skład** – zdjęcie → aplikacja sama wycina skład z całej etykiety (od „Składniki:” do np. „Wartość
   odżywcza”); tekst **trzeba sprawdzić i poprawić** przed oceną. Długi skład można zrobić w kilku zdjęciach
   („Dodaj kolejne zdjęcie”). Dla jedzenia można przepisać wartości odżywcze z tabeli – wtedy jest pełna ocena.
3. **Wynik** – ocena 0–100 i kolor, karta **„Na co uważać”** (składniki z zastrzeżeniami i dlaczego),
   „za co punkty” (dotknij → wyjaśnienie i źródło), składniki z funkcją (np. „konserwant”) i oceną
   (dotknij → pełne wyjaśnienie i źródło), „Popraw skład”, źródło danych i licencja ODbL.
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
   npm run start:tunnel   # telefon w innej sieci – przez darmowy tunel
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
## Pobierz APK (Android)

**[⬇️ Pobierz Clario.apk](https://github.com/nickdawidowicz/Clario/releases/latest/download/Clario.apk)**
– najnowsza wersja, prosto z tego repozytorium
([wszystkie wersje i lista zmian](https://github.com/nickdawidowicz/Clario/releases)).

1. Otwórz link na telefonie z Androidem (7.0 lub nowszym) i pobierz plik.
2. Otwórz pobrany `Clario.apk` i zezwól na instalację z tego źródła (Android zapyta przy pierwszej instalacji).
3. Gotowe. Nowszą wersję instalujesz tak samo – historia zostaje.

Przed przejściem z pliku APK na wersję z Google Play zrób w aplikacji **Ustawienia → Eksportuj dane**
(wersja ze sklepu może wymagać odinstalowania tej z pliku).

Polityka prywatności: <https://nickdawidowicz.github.io/clario-polityka/> (źródło: [docs/index.md](docs/index.md)).
Teksty i grafiki do sklepu: [docs/google-play/](docs/google-play/).

Szybko (gdy narzędzia są zainstalowane):
```bash
cd mobile && npx expo prebuild --platform android
cd android && ./gradlew assembleRelease   # APK: app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease                   # AAB: app/build/outputs/bundle/release/app-release.aab
```

## Słownik składników

Trzy warstwy (pierwsza wygrywa, przy różnych ocenach pokazujemy obie i bierzemy surowszą):

1. **Ręcznie sprawdzone wpisy** – `mobile/src/data/ingredients-*.json` (79 wpisów, źródła: EFSA, WHO/JECFA,
   przepisy UE, opinie SCCS). Format i zasady: [mobile/src/data/README.md](mobile/src/data/README.md).
2. **Kosmetyki z CosIng** – ponad 22 tys. nazw INCI z funkcją po polsku i poziomem z załączników
   rozporządzenia 1223/2009: zał. II (zakazane) → „lepiej unikać”, zał. III/V (ograniczenia, konserwanty) →
   „uwaga”, pozostałe → „bez zastrzeżeń” (= brak zakazu i ograniczeń w CosIng). Link do karty w CosIng.
3. **Jedzenie z Open Food Facts** – 724 dodatki E (polska nazwa, funkcja) z oceną EFSA: wysokie ryzyko
   przekroczenia ADI → „ograniczać”, umiarkowane → „uwaga”, brak → „bez zastrzeżeń”; każdy link DOI do opinii
   EFSA sprawdzony w doi.org. Do tego ~1900 zwykłych składników (rozpoznane, bez oceny).

Warstwy 2 i 3 generuje `tools/build_dictionary.py` (pliki `generated-*.json`, nie edytować ręcznie).
Szukanie wybacza brak polskich znaków, łapie najdłuższy fragment nazwy („olej palmowy utwardzony” → „olej
palmowy”) i literówki z OCR (1–2 litery, oznaczone w aplikacji). Dodatki rozpoznane przez Open Food Facts,
których nie ma w tekście składu (np. skład po angielsku), są dopisywane do listy.

## Ocena 0–100 (`mobile/src/scoring.ts`, liczby w `mobile/src/scoring-config.ts`)

- **Jedzenie z bazy** (są cukry, sól i tłuszcze nasycone): start 100.
  - Cukry > 5 g/100 g: −10, > 22,5 g: −20. Sól > 0,3 g: −10, > 1,5 g: −20.
    Tłuszcze nasycone > 1,5 g: −10, > 5 g: −20. Progi z brytyjskich wytycznych „świateł”
    (FSA, Annex 3, Table 2).
  - NOVA 4 (ultraprzetworzone): −15.
  - Składnik ze słownika: `note` (uwaga) −2, `limit` −5, `avoid` −15 (każdy raz, razem najwyżej −50).
    Cukier, syrop glukozowo-fruktozowy i sól nie są tu liczone drugi raz (już są w wartościach odżywczych).
  - Plusy (razem najwyżej +10): błonnik ≥ 3 g/100 g +3, ≥ 6 g +5; białko ≥ 12% energii +3,
    ≥ 20% +5. Progi jak w oświadczeniach żywieniowych UE (rozporządzenie 1924/2006).
- **Kosmetyki, zdjęcie składu, jedzenie bez wartości odżywczych**: tylko składniki
  (`note` −2, `limit` −5, `avoid` −15), oznaczone jako **ocena częściowa**. Jedzenie ze zdjęcia z wpisanymi
  wartościami odżywczymi dostaje pełną ocenę.
- **„Za mało danych”**: brak składu albo ocenę ma mniej niż 30% składników.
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
tools/build_dictionary.py   buduje duży słownik z CosIng i Open Food Facts (Python)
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
5a. ✅ Wersja 1.1.0: słownik CosIng (22 tys.) + dodatki E z EFSA, wycinanie składu ze zdjęcia, kilka zdjęć,
   literówki OCR, karta „Na co uważać”, wartości odżywcze wpisywane ręcznie, latarka w skanerze
6. ✅ Podpisany APK i AAB budowane lokalnie, polityka prywatności, materiały do Google Play,
   zamknięty test (min. 12 testerów przez 14 dni)
7. Wersja iOS

## Licencja

© 2026 nickdawidowicz. Kod aplikacji, teksty i grafiki: **wszelkie prawa zastrzeżone** – repozytorium jest
publiczne do wglądu, ale bez zgody autora nie wolno go kopiować, rozpowszechniać ani wykorzystywać
(szczegóły w [LICENSE](LICENSE)).

Wyjątek: pliki `mobile/src/data/generated-*.json` powstały z baz Open Food Facts i Open Beauty Facts i – jak
wymaga ich licencja – są udostępniane na licencji [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

