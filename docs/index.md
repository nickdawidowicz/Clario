---
title: Clario – polityka prywatności
---

# Polityka prywatności aplikacji Clario

Ostatnia aktualizacja: 25 grudnia 2026 r.

Clario to darmowa aplikacja do oceny składu jedzenia i kosmetyków. Nie ma reklam, płatności,
kont użytkowników ani analityki. Twórca aplikacji **nie zbiera i nie otrzymuje żadnych Twoich danych**.

## Co zostaje na Twoim telefonie

- historia skanów, składy poprawione przez Ciebie i ustawienia – w lokalnej bazie danych na telefonie,
- zdjęcia składu – rozpoznawanie tekstu odbywa się na telefonie; zdjęcia nie są nigdzie wysyłane
  ani zapisywane przez aplikację.

Kopia zapasowa Androida w chmurze jest dla tej aplikacji wyłączona. Dane znikają po odinstalowaniu
aplikacji, chyba że wcześniej użyjesz funkcji **Eksportuj dane** (zapisuje plik JSON tam, gdzie wybierzesz).

## Co wychodzi do internetu

Gdy zeskanujesz kod kreskowy, aplikacja wysyła **tylko numer kodu kreskowego** do:

- Open Food Facts – <https://world.openfoodfacts.org> ([polityka prywatności](https://world.openfoodfacts.org/privacy)),
- Open Beauty Facts – <https://world.openbeautyfacts.org>.

Jak przy każdym połączeniu internetowym, serwery tych baz widzą adres IP Twojego urządzenia.
Zapytanie zawiera też nazwę i wersję aplikacji (nagłówek User-Agent), o co proszą te bazy.

## Google ML Kit (rozpoznawanie tekstu i kodów kreskowych)

Do rozpoznawania tekstu ze zdjęcia i kodów kreskowych aplikacja używa bibliotek Google ML Kit,
które działają na telefonie. Według dokumentacji Google
(<https://developers.google.com/ml-kit/android-data-disclosure>) ML Kit może wysyłać do Google dane
diagnostyczne i statystyki użycia: informacje o urządzeniu (producent, model, wersja systemu),
nazwę i wersję aplikacji, identyfikator instalacji (nieidentyfikujący użytkownika ani urządzenia),
metryki wydajności, konfigurację (np. rozdzielczość obrazu), rodzaj zdarzenia i kody błędów.
Dane są szyfrowane (HTTPS) i według Google nie są przekazywane osobom trzecim.
**Zdjęcia, rozpoznany tekst ani składy nie są wysyłane.**

## Uprawnienia

- **Aparat** – skanowanie kodów kreskowych i zdjęcia składu.
- **Internet** – zapytania o produkt (tylko numer kodu kreskowego).
- **Zdjęcia** (tylko starsze Androidy) – wybranie zdjęcia składu z galerii.

## Dzieci

Aplikacja nie jest skierowana do dzieci i nie zbiera danych osobowych.

## Kontakt

Pytania: zgłoś je na stronie projektu <https://github.com/nickdawidowicz/Clario/issues>.
