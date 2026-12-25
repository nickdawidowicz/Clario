<p align="center">
  <img src="docs/google-play/ikona-512.png" alt="Clario" width="120">
</p>

<h1 align="center">Clario</h1>

<p align="center"><b>Twoja zdrowa baza jedzenia i kosmetyków</b></p>

<p align="center">
  Darmowa aplikacja na Androida, która sprawdza skład jedzenia i kosmetyków –<br>
  i wyjaśnia, co w nim jest, dlaczego coś jest szkodliwe i skąd to wiadomo.
</p>

<p align="center">
  <a href="https://github.com/nickdawidowicz/Clario/releases/latest/download/Clario.apk"><b>⬇️ Pobierz Clario.apk</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/nickdawidowicz/Clario/releases">Wszystkie wersje</a>
  &nbsp;·&nbsp;
  <a href="https://nickdawidowicz.github.io/clario-polityka/">Polityka prywatności</a>
</p>

<p align="center">
  <img src="docs/google-play/zrzuty/1-skaner.png" alt="Skaner" width="200">
  <img src="docs/google-play/zrzuty/5-wynik-kosmetyk.png" alt="Wynik kosmetyku" width="200">
  <img src="docs/google-play/zrzuty/6-skladniki.png" alt="Składniki z wyjaśnieniem" width="200">
  <img src="docs/google-play/zrzuty/3-wynik-jedzenie.png" alt="Wynik jedzenia" width="200">
</p>

## Co potrafi

- **Skanowanie kodu kreskowego** – dane produktu z otwartych baz Open Food Facts i Open Beauty Facts.
- **Zdjęcie składu** – tekst jest rozpoznawany na telefonie; aplikacja sama wycina skład z etykiety, a Ty
  możesz go poprawić. Długi skład zrobisz w kilku zdjęciach.
- **Ocena 0–100** z dokładnym wyjaśnieniem, za co odjęto i dodano punkty.
- **Szkodliwe składniki na czerwono** – z opisem „Dlaczego” i linkiem do źródła (EFSA, WHO, SCCS, CosIng,
  przepisy UE).
- **Ponad 24 tys. składników** w słowniku: składniki kosmetyczne z unijnej bazy CosIng i dodatki E z ocenami
  EFSA. Przy każdym składniku widać, do czego służy (np. „konserwant”, „emulgator”).
- **Twoje alergeny** – wybierasz je raz, a aplikacja wyraźnie ostrzega, gdy są w składzie (także „może zawierać”).
- **Historia** na telefonie, działa też bez internetu.
- **Eksport i import danych** do pliku – nic nie ginie przy zmianie telefonu.

## Co oznaczają kolory

| Oznaczenie | Znaczenie |
|---|---|
| 🔴 **lepiej unikać** | źródło (np. komitet naukowy UE, przepisy UE) wskazuje poważne zastrzeżenia lub zakaz |
| 🔴 **ograniczać** | warto ograniczać – np. przekroczenia bezpiecznego dziennego spożycia wg EFSA, częste alergeny |
| 🟡 **uwaga** | dozwolone z ograniczeniami (np. limit stężenia) albo problem tylko przy dużym spożyciu |
| 🟢 **bez zastrzeżeń** | źródła nie wskazują zastrzeżeń |
| ⚪ **brak oceny** | nie mamy danych – to **nie** znaczy, że składnik jest bezpieczny |

Ocena jedzenia uwzględnia też cukry, sól i tłuszcze nasycone (progi z wytycznych znakowania żywności),
stopień przetworzenia oraz błonnik i białko.

## Instalacja

1. Na telefonie z Androidem (7.0 lub nowszym) otwórz
   **[link do pobrania](https://github.com/nickdawidowicz/Clario/releases/latest/download/Clario.apk)**.
2. Otwórz pobrany plik `Clario.apk` i zezwól na instalację z tego źródła (Android zapyta przy pierwszej
   instalacji).
3. Gotowe. Nowszą wersję instalujesz tak samo – historia zostaje.

Przed przejściem z pliku APK na wersję z Google Play zrób w aplikacji **Ustawienia → Eksportuj dane**
(wersja ze sklepu może wymagać odinstalowania tej z pliku), a potem zaimportuj plik w nowej wersji.

## Prywatność

- Bez kont, reklam, płatności i analityki.
- Historia, ustawienia i poprawione składy zostają **tylko na telefonie**.
- Zdjęcia są rozpoznawane na telefonie i **nigdzie nie są wysyłane**.
- Do internetu wychodzi tylko numer kodu kreskowego – do Open Food Facts i Open Beauty Facts.

Szczegóły: [polityka prywatności](https://nickdawidowicz.github.io/clario-polityka/).

## Ważne

Clario pomaga czytać skład, ale **nie zastępuje porady lekarza ani dietetyka**. Przy alergii zawsze czytaj
etykietę na opakowaniu.

## Źródła danych

- Dane produktów: © współtwórcy [Open Food Facts](https://world.openfoodfacts.org) i
  [Open Beauty Facts](https://world.openbeautyfacts.org), licencja
  [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- Składniki kosmetyczne: unijna baza [CosIng](https://ec.europa.eu/growth/tools-databases/cosing/)
  (Komisja Europejska).
- Oceny składników: EFSA, WHO/JECFA, komitet naukowy UE ds. bezpieczeństwa konsumentów (SCCS), przepisy UE.
  Źródło jest podane przy każdym składniku.

## Dla programistów

Budowanie, testy, struktura kodu i zasady oceny: **[docs/rozwoj.md](docs/rozwoj.md)**.
Wydanie w Google Play: [docs/wydanie-android.md](docs/wydanie-android.md).

## O projekcie

Clario tworzy Mikołaj Dawidowicz. Przy pisaniu kodu i dokumentacji korzystam ze wsparcia sztucznej inteligencji.
Oceny składników nie są generowane przez AI – pochodzą wyłącznie z podanych źródeł (CosIng, EFSA,
Open Food Facts, Open Beauty Facts), a każdy poziom ostrzeżenia ma źródło.

## Licencja

© 2026 nickdawidowicz. **Wszelkie prawa zastrzeżone** – repozytorium jest publiczne do wglądu, ale bez zgody
autora nie wolno kopiować, rozpowszechniać ani wykorzystywać kodu, tekstów i grafik
(szczegóły w [LICENSE](LICENSE)).

Wyjątek: pliki `mobile/src/data/generated-*.json` powstały z baz Open Food Facts i Open Beauty Facts i – jak
wymaga ich licencja – są udostępniane na licencji [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
