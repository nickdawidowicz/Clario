# Słownik składników

Dwa pliki JSON (każdy to lista wpisów):

- `ingredients-food.json` – dodatki i składniki jedzenia (30+ wpisów)
- `ingredients-cosmetic.json` – składniki kosmetyków, nazwy INCI (30+ wpisów)

Oba pliki są łączone w `src/ingredients.ts`.

## Format wpisu

```json
{
  "name": "Azotyn sodu",
  "aliases": ["E250", "E 250", "sodium nitrite", "azotyn sodu"],
  "type": "food",
  "level": "limit",
  "reason": "Konserwant w wędlinach. EFSA uznała obecne limity za bezpieczne, ale ...",
  "source_url": "https://www.efsa.europa.eu/...",
  "checked_date": "2026-12-24"
}
```

| pole | znaczenie |
|------|-----------|
| `name` | polska nazwa wyświetlana w aplikacji |
| `aliases` | wszystkie nazwy, pod którymi składnik występuje na etykietach: PL, EN, INCI, numer E (np. `E250` i `E 250`). Małe/wielkie litery nie mają znaczenia. |
| `type` | `food` albo `cosmetic` |
| `level` | `ok` – brak zastrzeżeń; `note` – uwaga (np. ograniczenie prawne, ryzyko tylko przy dużym spożyciu); `limit` – ograniczać / problem dla części osób; `avoid` – lepiej unikać |
| `reason` | 1–3 proste zdania po polsku: co to jest, dla kogo i w jakiej ilości bywa problemem. Bez straszenia. |
| `source_url` | link do źródła, które **otwarto i sprawdzono** (EFSA, WHO, przepisy UE na eur-lex, CosIng, opinie SCCS) |
| `checked_date` | data sprawdzenia źródła, `RRRR-MM-DD` |

Zasady:
- Bez źródła nie ma poziomu `limit` ani `avoid`.
- Składnik, którego nie ma w słowniku, aplikacja pokazuje jako „brak oceny” – nigdy jako „bezpieczny”.
- Sprawdzenie formatu: `python3 tools/check_ingredients.py`

## Pliki wygenerowane

`generated-cosmetic.json` (CosIng przez Open Beauty Facts) i `generated-food.json` (dodatki E z ocenami EFSA
i zwykłe składniki z Open Food Facts) tworzy skrypt `python3 tools/build_dictionary.py`. Nie edytuj ich ręcznie.
Wpisy ręczne (pliki powyżej) mają pierwszeństwo; przy różnej ocenie aplikacja pokazuje oba wyjaśnienia.
