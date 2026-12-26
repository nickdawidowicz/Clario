"""Buduje duży słownik składników z otwartych, oficjalnych danych.

Skąd dane (wszystko darmowe, licencja ODbL):
  * Kosmetyki: lista składników Open Beauty Facts, która jest kopią unijnej bazy CosIng
    (nazwa INCI, funkcja składnika, numer w CosIng, odnośnik do załączników rozporządzenia 1223/2009).
  * Jedzenie: lista dodatków Open Food Facts (numer E, polska nazwa, funkcja, ocena EFSA z linkiem
    do opinii) i lista składników żywności (polskie i angielskie nazwy).

Skrypt NIE wymyśla ocen. Poziom bierze się tylko z danych:
  * kosmetyk z załącznika II (zakazane) -> avoid, z załącznika III lub V (ograniczenia) -> note,
    pozostałe -> ok („brak zakazu i ograniczeń w CosIng”),
  * dodatek z oceną EFSA „wysokie ryzyko przekroczenia ADI” -> limit, „umiarkowane” -> note,
    „brak ryzyka” -> ok, bez oceny -> brak poziomu (null).
Każdy link DOI do opinii EFSA jest sprawdzany w rejestrze doi.org. Link, który nie działa, odpada.

Uruchom z głównego folderu projektu (potrzebny internet, trwa ok. 2 minuty):
    python3 tools/build_dictionary.py
Wynik: mobile/src/data/generated-food.json i generated-cosmetic.json
"""

import json
import re
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "mobile" / "src" / "data"
CACHE_DIR = ROOT / "tools" / ".cache"  # pobrane pliki (nie trafiają do repozytorium)

USER_AGENT = "Clario/1.0 (https://github.com/nickdawidowicz/Clario)"

URLS = {
    "additives": "https://static.openfoodfacts.org/data/taxonomies/additives.json",
    "classes": "https://static.openfoodfacts.org/data/taxonomies/additives_classes.json",
    "food": "https://static.openfoodfacts.org/data/taxonomies/ingredients.json",
    "cosmetic": "https://static.openbeautyfacts.org/data/taxonomies/ingredients.json",
}

# Funkcje składników kosmetycznych (nazwy z CosIng) po polsku.
COSMETIC_FUNCTIONS = {
    "skin-conditioning": "pielęgnuje skórę",
    "skin-conditioning-emollient": "zmiękcza skórę (emolient)",
    "surfactant": "środek myjący (powierzchniowo czynny)",
    "hair-conditioning": "pielęgnuje włosy",
    "emollient": "zmiękcza i wygładza skórę (emolient)",
    "emulsifying": "emulgator (łączy wodę z olejem)",
    "perfuming": "substancja zapachowa",
    "fragrance": "substancja zapachowa",
    "antioxidant": "przeciwutleniacz",
    "skin-protecting": "chroni skórę",
    "humectant": "utrzymuje wilgoć",
    "cleansing": "oczyszcza",
    "viscosity-controlling": "zagęszcza lub rozrzedza",
    "antistatic": "antystatyczny",
    "masking": "maskuje zapach",
    "film-forming": "tworzy cienką warstwę",
    "antimicrobial": "działa przeciw drobnoustrojom",
    "emulsion-stabilising": "stabilizuje emulsję",
    "solvent": "rozpuszczalnik",
    "foam-boosting": "wzmacnia pianę",
    "binding": "wiąże składniki",
    "binding-agent": "wiąże składniki",
    "astringent": "ściągający",
    "abrasive": "ścierający (peeling)",
    "bleaching": "rozjaśniający",
    "hair-dyeing": "farbuje włosy",
    "cosmetic-colorant": "barwnik",
    "foaming": "pieniący",
    "hair-fixing": "utrwala fryzurę",
    "tonic": "tonizujący",
    "buffering": "reguluje pH",
    "hydrotrope": "pomaga rozpuścić inne składniki",
    "preservative": "konserwant",
    "antiseborrhoeic": "ogranicza przetłuszczanie",
    "opacifying": "zmętnia produkt",
    "plasticiser": "uelastycznia",
    "chelating": "wiąże metale (stabilizuje produkt)",
    "deodorant": "dezodorujący",
    "bulking": "wypełniacz",
    "uv-absorber": "pochłania UV (chroni produkt)",
    "uv-filter": "filtr UV",
    "oral-care": "pielęgnacja jamy ustnej",
    "absorbent": "chłonny",
    "nail-conditioning": "pielęgnuje paznokcie",
    "flavouring": "nadaje smak",
    "stabilising": "stabilizator",
    "anticaking": "zapobiega zbrylaniu",
    "soothing": "łagodzący",
    "antidandruff": "przeciwłupieżowy",
    "antiplaque": "przeciw płytce nazębnej",
    "hair-waving-or-straightening": "kręci lub prostuje włosy",
    "reducing": "redukujący",
    "moisturising": "nawilżający",
    "antifoaming": "przeciwpieniący",
    "depilatory": "usuwa owłosienie",
    "denaturant": "denaturant (gorzki smak)",
    "antiperspirant": "ogranicza pocenie",
    "oxidising": "utleniający",
    "smoothing": "wygładzający",
    "refreshing": "odświeżający",
    "anticorrosive": "chroni opakowanie przed korozją",
    "gel-forming": "tworzy żel",
    "refatting": "natłuszczający",
    "propellant": "gaz w aerozolu",
    "keratolytic": "złuszczający",
    "detangling": "ułatwia rozczesywanie",
    "pearlescent": "perłowy połysk",
    "tanning": "brązujący",
    "light-stabilizer": "chroni produkt przed światłem",
}

# Popularne składniki z polskich etykiet, których nie ma w taksonomii Open Food Facts pod tą nazwą:
# [nazwa, inne nazwy, kategoria]. Tylko rozpoznanie – bez oceny.
EXTRA_PLAIN = [
    ["olej rzepakowy", ["olej z rzepaku", "rapeseed oil", "canola oil"], "olej roślinny"],
    ["oliwa z oliwek", ["olive oil", "oliwa"], "olej roślinny"],
    ["jaja", ["jaja kurze", "jajka", "jajo", "eggs", "egg"], "jaja"],
    ["błonnik", ["błonnik pokarmowy", "błonnik roślinny", "fibre", "fiber"], "błonnik"],
    ["zioła", ["zioła prowansalskie", "herbs"], "przyprawy"],
    ["imbir", ["korzeń imbiru", "ginger"], "przyprawy"],
    ["białka mleka", ["białko mleka", "białka mleka w proszku", "milk proteins", "milk protein"], "nabiał"],
    ["owies", ["ziarno owsa", "oats"], "zboża"],
    ["ziarno soi", ["ziarna soi", "soja", "soybeans"], "rośliny strączkowe"],
    ["witamina B1", ["B1", "tiamina"], "witaminy"],
    ["witamina B2", ["B2"], "witaminy"],
    ["witamina B6", ["B6"], "witaminy"],
    ["witamina B9", ["B9", "kwas foliowy"], "witaminy"],
    ["witamina B12", ["B12", "kobalamina", "cyjanokobalamina"], "witaminy"],
    ["witamina D2", ["D2", "ergokalcyferol"], "witaminy"],
    ["witamina D3", ["D3", "cholekalcyferol"], "witaminy"],
    ["niacyna", ["witamina B3", "B3", "witamina PP", "nikotynamid", "amid kwasu nikotynowego", "niacin"], "witaminy"],
    ["marchew", ["marchewka", "carrot"], "warzywa"],
    ["seler", ["seler korzeniowy", "korzeń selera", "celery"], "warzywa"],
    ["chili", ["chilli", "papryczka chili", "papryczki chili"], "przyprawy"],
    ["gorczyca", ["nasiona gorczycy", "gorczyca biała", "mustard seeds"], "przyprawy"],
    ["kolendra", ["nasiona kolendry", "kolendra siewna", "coriander"], "przyprawy"],
    ["szpinak", ["spinach"], "warzywa"],
    ["jagody", ["borówka czarna", "bilberries"], "owoce"],
    ["groszek", ["groszek zielony", "green peas"], "warzywa"],
    ["fasola", ["beans"], "rośliny strączkowe"],
    ["grzyby", ["mushrooms"], "grzyby"],
    ["słonina", [], "tłuszcz zwierzęcy"],
    ["skórki wieprzowe", ["skóry wieprzowe"], "mięso wieprzowe"],
    ["sardynki", ["sardynka", "sardines"], "ryby"],
    ["napój sojowy", ["napój z soi"], "rośliny strączkowe"],
    ["permeat serwatki", ["permeat serwatkowy", "permeat"], "nabiał"],
    ["grysik ryżowy", ["kasza ryżowa"], "zboża"],
    ["izolat białka sojowego", ["izolat sojowy", "izolat białek sojowych", "soy protein isolate"], "rośliny strączkowe"],
    ["jelita", ["jelita wieprzowe", "jelita baranie", "osłonka naturalna"], "osłonki"],
]

# Grupy ludzi w ocenach EFSA.
GROUPS = {
    "en:infants": "niemowlęta",
    "en:toddlers": "małe dzieci",
    "en:children": "dzieci",
    "en:adolescents": "nastolatki",
    "en:adults": "dorośli",
    "en:elderly": "osoby starsze",
}


def download(name):
    """Pobiera plik (albo bierze go z folderu .cache) i zwraca dane JSON."""
    CACHE_DIR.mkdir(exist_ok=True)
    path = CACHE_DIR / f"{name}.json"
    if not path.exists():
        print("Pobieram", URLS[name])
        request = urllib.request.Request(URLS[name], headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=120) as response:
            path.write_bytes(response.read())
    return json.loads(path.read_text(encoding="utf-8"))


def doi_exists(doi):
    """Sprawdza w rejestrze doi.org, czy taki identyfikator istnieje."""
    url = f"https://doi.org/api/handles/{doi}"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.loads(response.read()).get("responseCode") == 1
    except Exception:
        return False
    finally:
        time.sleep(0.3)  # nie obciążamy serwera


def pick(value, lang):
    """Zwraca tekst w danym języku z pola taksonomii, np. {"pl": "cukier"}."""
    if not isinstance(value, dict):
        return None
    text = value.get(lang)
    return text.strip() if isinstance(text, str) and text.strip() else None


def tags(value):
    """'en:a, en:b' -> ['en:a', 'en:b']"""
    text = pick(value, "en") or ""
    return [t.strip() for t in text.split(",") if t.strip()]


def unique(items):
    """Usuwa powtórzenia (bez względu na wielkość liter), zachowuje kolejność."""
    seen, result = set(), []
    for item in items:
        if item and item.lower() not in seen:
            seen.add(item.lower())
            result.append(item)
    return result


def nice_case(text):
    """'SODIUM HYDROXIDE' -> 'Sodium Hydroxide' (nazwy INCI są pisane wielkimi literami)."""
    return " ".join(word.capitalize() for word in text.split(" "))


def join_groups(group_tags):
    return ", ".join(GROUPS[g] for g in group_tags if g in GROUPS)


# ---------------- Jedzenie ----------------


def find_parent_name(ingredients, value, depth=0):
    """Polska nazwa kategorii nadrzędnej, np. orzechy laskowe -> orzechy (szukamy do 3 poziomów w górę)."""
    if depth >= 3:
        return None
    for parent_key in value.get("parents") or []:
        parent = ingredients.get(parent_key, {})
        name = pick(parent.get("name"), "pl")
        if name:
            return name
        name = find_parent_name(ingredients, parent, depth + 1)
        if name:
            return name
    return None


def build_food():
    additives = download("additives")
    classes = download("classes")
    ingredients = download("food")

    # Kilka nazw funkcji, których brakuje po polsku w taksonomii.
    missing_pl = {"en:carrier": "nośnik", "en:release-agent": "środek przeciwprzywierający",
                  "en:natural-stabilizer": "naturalny stabilizator", "en:coagulant": "koagulant"}

    def class_name(tag):
        names = classes.get(tag, {}).get("name", {})
        name = missing_pl.get(tag) or pick(names, "pl") or pick(names, "en")
        return name[0].lower() + name[1:] if name else None

    entries = []
    checked = {}  # DOI -> czy istnieje (żeby nie pytać dwa razy)

    # Dodatkowe nazwy dodatków z listy składników (np. „lecytyna sojowa” -> E322).
    extra_names = {}
    for value in ingredients.values():
        e = pick(value.get("e_number"), "en")
        if e:
            names = [pick(value["name"], "pl"), pick(value["name"], "en")]
            # pomijamy nazwy, które same są numerem E (np. „E322iii”)
            extra_names.setdefault(e.lower(), []).extend(n for n in names if n and not re.match(r"(?i)e\d", n))

    for key, value in additives.items():
        # Numer bierzemy z klucza: "en:e322" -> E322, "en:e322ii" -> E322ii (odmiana dodatku).
        match = re.fullmatch(r"en:e(\d{3,4})([a-z]*)", key)
        if not match:
            continue
        e = match.group(1) + match.group(2)
        code = "E" + e
        # „E250 - Azotyn sodu” -> „Azotyn sodu”
        pl = (pick(value["name"], "pl") or "").split(" - ", 1)[-1].strip()
        en = (pick(value["name"], "en") or "").split(" - ", 1)[-1].strip()
        name = f"{code} {pl or en}".strip()
        functions = unique(class_name(t) for t in tags(value.get("additives_classes")))

        # Link do opinii EFSA (tylko prawdziwy, sprawdzony DOI).
        source = None
        year = (pick(value.get("efsa_evaluation_date"), "en") or "")[:4]
        match = re.search(r"10\.2903/j\.efsa\.\d{4}\.\d+", pick(value.get("efsa_evaluation_url"), "en") or "")
        if match:
            doi = match.group(0)
            if doi not in checked:
                checked[doi] = doi_exists(doi)
            if checked[doi]:
                source = f"https://doi.org/{doi}"

        risk = pick(value.get("efsa_evaluation_overexposure_risk"), "en")
        mean = join_groups(tags(value.get("efsa_evaluation_exposure_mean_greater_than_adi")))
        high = join_groups(tags(value.get("efsa_evaluation_exposure_95th_greater_than_adi")))
        what = "Dodatek do żywności" + (f" ({', '.join(functions)})" if functions else "") + "."
        level = None
        if source and risk == "en:high":
            level = "limit"
            reason = (
                f"{what} EFSA w ocenie z {year} r. stwierdził, że część osób może spożywać go więcej niż "
                f"dopuszczalne dzienne spożycie (ADI)"
                + (f": przy przeciętnym jedzeniu – {mean}" if mean else "")
                + (f"; przy dużym spożyciu – {high}" if high else "")
                + ". Warto ograniczać produkty z tym dodatkiem."
            )
        elif source and risk == "en:moderate":
            level = "note"
            reason = (
                f"{what} EFSA w ocenie z {year} r. stwierdził, że osoby jedzące dużo produktów z tym dodatkiem"
                + (f" ({high})" if high else "")
                + " mogą przekraczać dopuszczalne dzienne spożycie (ADI). Przy zwykłym jedzeniu nie ma problemu."
            )
        elif source and risk == "en:no":
            level = "ok"
            reason = (
                f"{what} EFSA w ocenie z {year} r. nie stwierdził przekraczania dopuszczalnego dziennego "
                "spożycia (ADI) przy obecnym używaniu."
            )
        elif source:
            reason = f"{what} Dopuszczony w UE. EFSA ocenił go w {year} r. – szczegóły w opinii (link poniżej)."
        else:
            reason = f"{what} Dopuszczony w UE (ma numer E). Nie mamy oceny EFSA z poziomem ryzyka."

        aliases = unique([code, f"E {e}", f"E-{e}", pl, en] + extra_names.get(e, []))
        entries.append({
            "name": name,
            "aliases": aliases,
            "function": ", ".join(functions) or "dodatek do żywności",
            "level": level,
            "reason": reason,
            "source_url": source,
            "source_name": "EFSA (przez Open Food Facts)" if source else "Open Food Facts",
        })

    # Zwykłe składniki żywności (bez numeru E): tylko rozpoznanie i kategoria, bez oceny.
    plain = []
    for key, value in ingredients.items():
        if value.get("e_number"):
            continue
        pl = pick(value.get("name"), "pl")
        en = pick(value.get("name"), "en")
        if not pl:
            continue  # bez polskiej nazwy nie pokażemy sensownego opisu
        parent = find_parent_name(ingredients, value)
        plain.append([pl, unique([en]) if en and en.lower() != pl.lower() else [], parent or ""])

    # Popularne nazwy z polskich etykiet, których brakuje w taksonomii (tylko rozpoznanie, bez oceny).
    known = {p[0].lower() for p in plain}
    for name, aliases, parent in EXTRA_PLAIN:
        if name.lower() not in known:
            plain.append([name, aliases, parent])

    print(f"Jedzenie: {len(entries)} dodatków (z oceną EFSA: {sum(1 for x in entries if x['level'])}), "
          f"{len(plain)} zwykłych składników, sprawdzone DOI: {sum(checked.values())}/{len(checked)}")
    return {
        "about": "Wygenerowane przez tools/build_dictionary.py z taksonomii Open Food Facts (ODbL). Nie edytuj ręcznie.",
        "generated": date.today().isoformat(),
        "additives": entries,
        "plain": plain,
    }


# ---------------- Kosmetyki ----------------


def build_cosmetic():
    data = download("cosmetic")
    functions = sorted(set(COSMETIC_FUNCTIONS.values()))
    index = {name: i for i, name in enumerate(functions)}

    records = []
    for key, value in data.items():
        cosing = pick(value.get("cosing"), "en")
        inci = pick(value.get("name"), "en")
        if not inci:
            continue
        if not cosing or not cosing.isdigit():
            cosing = "0"  # 0 = brak numeru w CosIng (składnik rozpoznany, ale bez oceny)
        fn = []
        for tag in tags(value.get("inci_functions")):
            pl = COSMETIC_FUNCTIONS.get(tag.removeprefix("en:"))
            if pl and index[pl] not in fn:
                fn.append(index[pl])
        # Dodatkowe nazwy: INCI w innej formie i nazwa międzynarodowa (np. AQUA -> water).
        aliases = unique([pick(value.get("inn-name"), "en"), pick(value.get("inci"), "en")])
        aliases = [a for a in aliases if a.lower() != inci.lower()]
        restriction = (pick(value.get("inci_restriction"), "en") or "").replace("‚", ",")
        records.append([nice_case(inci), aliases, fn, restriction[:160], int(cosing)])

    print(f"Kosmetyki: {len(records)} składników z CosIng "
          f"(z odnośnikiem do załączników: {sum(1 for r in records if r[3])})")
    return {
        "about": "Wygenerowane przez tools/build_dictionary.py z taksonomii Open Beauty Facts (kopia CosIng, ODbL). "
                 "Rekord: [nazwa INCI, inne nazwy, funkcje (numery z listy functions), odnośnik do załączników, numer CosIng (0 = brak)]. "
                 "Nie edytuj ręcznie.",
        "generated": date.today().isoformat(),
        "functions": functions,
        "records": records,
    }


def save(name, data):
    path = DATA_DIR / name
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Zapisano {path.relative_to(ROOT)} ({path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    save("generated-cosmetic.json", build_cosmetic())
    save("generated-food.json", build_food())
