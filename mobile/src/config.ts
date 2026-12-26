// Ustawienia aplikacji w jednym miejscu.

export const APP_NAME = 'Clario';
export const APP_VERSION = '1.1.5';

// Hasło aplikacji (ekran główny, ustawienia, grafika do sklepu).
export const TAGLINE = 'Twoja zdrowa baza jedzenia i kosmetyków';

// Kontakt wysyłany w nagłówku User-Agent (Open Food Facts prosi o e-mail lub stronę,
// żeby mogli się odezwać, gdy aplikacja robi coś złego).
// Adres projektu (zamiast prywatnego e-maila). Możesz tu wpisać osobny e-mail dla aplikacji.
export const CONTACT = 'https://github.com/nickdawidowicz/clario-polityka';

// Np. "Clario/0.1.0 (kontakt@example.com)"
export const USER_AGENT = `${APP_NAME}/${APP_VERSION} (${CONTACT})`;

// Limity zapytań: Open Food Facts pozwala na 100 zapytań o produkt na minutę.
// Robimy co najwyżej jedno zapytanie na 700 ms (~85 na minutę), z zapasem.
export const MIN_REQUEST_INTERVAL_MS = 700;

// Po ilu milisekundach przerwać zapytanie, gdy serwer nie odpowiada.
export const REQUEST_TIMEOUT_MS = 10000;
