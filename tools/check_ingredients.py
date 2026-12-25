"""Sprawdza, czy każdy wpis słownika składników ma wymagane pola.

Uruchom z głównego folderu projektu:
    python3 tools/check_ingredients.py

Kod wyjścia 0 = wszystko dobrze, 1 = są błędy.
"""

import json
import re
import sys
from datetime import date
from pathlib import Path

# Folder ze słownikami (względem tego pliku).
DATA_DIR = Path(__file__).resolve().parent.parent / "mobile" / "src" / "data"
FILES = ["ingredients-food.json", "ingredients-cosmetic.json"]

REQUIRED_FIELDS = ["name", "aliases", "type", "level", "reason", "source_url", "checked_date"]
LEVELS = ["ok", "note", "limit", "avoid"]
TYPES = ["food", "cosmetic"]


def check_entry(entry, where):
    """Zwraca listę błędów dla jednego wpisu."""
    errors = []

    # 1. Czy są wszystkie pola?
    for field in REQUIRED_FIELDS:
        if field not in entry:
            errors.append(f"{where}: brak pola '{field}'")
    if errors:
        return errors

    # 2. Czy wartości mają sens?
    if not isinstance(entry["name"], str) or not entry["name"].strip():
        errors.append(f"{where}: pusta nazwa")
    if not isinstance(entry["aliases"], list) or not entry["aliases"]:
        errors.append(f"{where}: 'aliases' musi być niepustą listą")
    if entry["type"] not in TYPES:
        errors.append(f"{where}: zły typ '{entry['type']}' (dozwolone: {TYPES})")
    if entry["level"] not in LEVELS:
        errors.append(f"{where}: zły poziom '{entry['level']}' (dozwolone: {LEVELS})")
    if len(entry["reason"].strip()) < 20:
        errors.append(f"{where}: za krótkie wyjaśnienie 'reason'")

    # 3. Bez źródła nie ma poziomu limit/avoid.
    if not str(entry["source_url"]).startswith("https://"):
        errors.append(f"{where}: 'source_url' musi zaczynać się od https://")

    # 4. Data w formacie RRRR-MM-DD i nie z przyszłości.
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(entry["checked_date"])):
        errors.append(f"{where}: 'checked_date' musi mieć format RRRR-MM-DD")
    elif date.fromisoformat(entry["checked_date"]) > date.today():
        errors.append(f"{where}: 'checked_date' jest z przyszłości")

    return errors


def main():
    all_errors = []
    seen_aliases = {}  # alias (małymi literami) -> nazwa wpisu
    total = 0

    for file_name in FILES:
        path = DATA_DIR / file_name
        if not path.exists():
            all_errors.append(f"{file_name}: brak pliku")
            continue

        entries = json.loads(path.read_text(encoding="utf-8"))
        expected_type = "food" if "food" in file_name else "cosmetic"

        for i, entry in enumerate(entries):
            where = f"{file_name}[{i}] {entry.get('name', '?')}"
            all_errors += check_entry(entry, where)
            total += 1

            if entry.get("type") != expected_type:
                all_errors.append(f"{where}: w tym pliku typ powinien być '{expected_type}'")

            # Ten sam alias nie może wskazywać na dwa różne składniki tego samego typu.
            for alias in entry.get("aliases", []):
                key = (entry.get("type"), alias.strip().lower())
                if key in seen_aliases and seen_aliases[key] != entry.get("name"):
                    all_errors.append(f"{where}: alias '{alias}' jest już w '{seen_aliases[key]}'")
                seen_aliases[key] = entry.get("name")

    if all_errors:
        print(f"Znaleziono {len(all_errors)} błędów:")
        for error in all_errors:
            print(" -", error)
        sys.exit(1)

    print(f"OK: {total} wpisów, wszystkie mają wymagane pola.")


if __name__ == "__main__":
    main()
