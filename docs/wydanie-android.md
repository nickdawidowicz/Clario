# Wydanie na Androida: APK, potem Google Play

Wszystko lokalnie i za darmo. Jedyny koszt: jednorazowo 25 USD za konto Google Play.

## Stałe ustawienia (nie zmieniać po pierwszym wydaniu)

| co | wartość | gdzie |
|----|---------|-------|
| nazwa pakietu | `pl.clario.skaner` | `mobile/app.json` → `android.package` |
| wersja dla ludzi | `0.1.0` → `0.2.0`… | `mobile/app.json` → `version` (i `package.json`) |
| numer wersji dla Play | `1`, `2`, `3`… (+1 przy każdym pliku wysłanym do Play) | `mobile/app.json` → `android.versionCode` |
| target API | 36 (wymóg Google Play od 31.08.2026) | domyślne w React Native 0.88 |

## 1. Narzędzia (raz)

- **Node.js LTS** – <https://nodejs.org>
- **JDK 17** – np. Temurin 17: <https://adoptium.net>
- **Android SDK** – najprościej przez Android Studio (<https://developer.android.com/studio>),
  ustaw zmienną `ANDROID_HOME` (np. `~/Android/Sdk`).

## 2. Klucz podpisu (raz – i NIGDY go nie zgub)

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore ~/klucze/clario-upload.keystore \
  -alias clario -keyalg RSA -keysize 2048 -validity 10000
```

Potem dopisz do pliku `~/.gradle/gradle.properties` (w katalogu domowym, **poza repozytorium**):

```
CLARIO_UPLOAD_STORE_FILE=/home/TWOJA_NAZWA/klucze/clario-upload.keystore
CLARIO_UPLOAD_STORE_PASSWORD=twoje-haslo
CLARIO_UPLOAD_KEY_ALIAS=clario
CLARIO_UPLOAD_KEY_PASSWORD=twoje-haslo
```

Zabezpieczenie klucza:
- zrób 2 kopie pliku `.keystore` i haseł (np. pendrive w domu + menedżer haseł),
- nie wysyłaj go nikomu i nie wrzucaj do repozytorium (`.gitignore` blokuje `*.keystore`),
- w Google Play włącz **Podpisywanie aplikacji przez Google Play** – wtedy Twój klucz jest tylko
  „kluczem przesyłania” i w razie zgubienia można go zresetować przez pomoc Google.

Plugin `mobile/plugins/withReleaseSigning.js` sam wstawia ten klucz do konfiguracji Gradle.
Bez klucza wersja release podpisuje się kluczem debug (dobra do testów, nie do Play).

## 3. Budowanie

```bash
cd mobile
npm install
npx expo prebuild --platform android      # generuje folder android/ (nie edytuj go ręcznie)
cd android
./gradlew assembleRelease   # APK: android/app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease     # AAB do Google Play: android/app/build/outputs/bundle/release/app-release.aab
```

APK możesz przekazać testerom (np. przez Dysk albo kabel). Na telefonie trzeba zezwolić na instalację
„z nieznanych źródeł” dla aplikacji, którą otwierasz plik.

## 4. Google Play – lista kontrolna

- [ ] Konto deweloperskie Google Play (osobiste), 25 USD.
- [x] Polityka prywatności opublikowana: <https://nickdawidowicz.github.io/clario-polityka/>
      (osobne publiczne repozytorium `clario-polityka`; ten adres wpisz w Google Play Console).
      Po zmianie `docs/index.md` skopiuj tekst także do tamtego repozytorium.
- [ ] Ikona 512×512 PNG, grafika 1024×500, min. 2 zrzuty ekranu telefonu – gotowe w `docs/google-play/` (zrzuty w `zrzuty/`).
- [ ] Opis krótki (do 80 znaków) i pełny, po polsku.
- [ ] Kategoria: Zdrowie i fitness (albo Jedzenie i napoje). Bez reklam: zaznacz „Nie zawiera reklam”.
- [ ] Ocena treści (kwestionariusz IARC).
- [ ] Formularz **Bezpieczeństwo danych** – patrz niżej.
- [ ] **Zamknięty test: minimum 12 testerów przez 14 dni z rzędu** (wymóg dla nowych kont osobistych),
      dopiero potem można wnioskować o produkcję. Plan:
  1. Zbierz 12+ osób z kontem Google (rodzina, znajomi) – najlepiej 15, na wypadek rezygnacji.
  2. Utwórz ścieżkę „Test zamknięty”, dodaj ich adresy (lista e-mail albo grupa Google).
  3. Wyślij link do testu; każdy musi zaakceptować zaproszenie i zainstalować aplikację.
  4. Testerzy muszą pozostać zapisani przez 14 kolejnych dni – przypominaj im, żeby nie odinstalowywali.
  5. W tym czasie wydaj 1–2 poprawki (to pomaga przy wniosku o produkcję).
  6. Po 14 dniach: wniosek o dostęp do produkcji (pytania o test i testerów).

### Formularz „Bezpieczeństwo danych” (odpowiedzi)

- Czy aplikacja zbiera lub udostępnia dane użytkownika? **Tak** – wyłącznie przez Google ML Kit
  (dane diagnostyczne). Sama aplikacja niczego nie wysyła do twórcy.
- Typy danych (ML Kit): **Informacje o aplikacji i wydajności → Dzienniki awarii / Diagnostyka**;
  **Identyfikatory urządzenia lub inne** (identyfikator instalacji). Cel: analityka/diagnostyka (Google).
  Czy udostępniane stronom trzecim: nie (wg Google). Szyfrowane w przesyłaniu: **tak**.
- Kod kreskowy wysyłany do Open Food Facts/Open Beauty Facts nie jest daną osobową.
- Czy użytkownik może poprosić o usunięcie danych: dane lokalne usuwa się w aplikacji (Historia →
  Wyczyść) albo przez odinstalowanie.
- Zdjęcia: przetwarzane tylko na urządzeniu („przetwarzane efemerycznie”, nie zbierane).

Sprawdź przed wysłaniem aktualną treść <https://developers.google.com/ml-kit/android-data-disclosure>.

## 5. Przejście z APK na wersję ze sklepu

Wersja z Google Play może być podpisana innym kluczem niż Twój APK – wtedy Android nie zainstaluje
jej „na” starą wersję. **Przed odinstalowaniem APK: Ustawienia → Eksportuj dane**, potem po instalacji
ze sklepu: **Importuj dane**.

## Publikacja APK w repozytorium (GitHub Releases)

Plik APK nie trafia do kodu – dołącza się go do wydania:

```bash
gh release create v1.2.0 Clario.apk --title "Clario 1.2.0" --notes "Co nowego…"
```

Plik musi się nazywać `Clario.apk`, wtedy link z README
(`…/releases/latest/download/Clario.apk`) zawsze prowadzi do najnowszej wersji.
