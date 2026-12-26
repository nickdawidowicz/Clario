// Słownik składników: wczytanie danych i szukanie składnika po nazwie.
//
// Trzy źródła, w tej kolejności (pierwsze wygrywa przy tej samej nazwie):
// 1. Nasze ręcznie sprawdzone wpisy (ingredients-food.json, ingredients-cosmetic.json).
// 2. Dane wygenerowane z oficjalnych baz (tools/build_dictionary.py):
//    - kosmetyki: unijna baza CosIng (funkcja składnika, zakazy i ograniczenia z załączników),
//    - jedzenie: dodatki E z oceną EFSA i zwykłe składniki żywności (Open Food Facts).
// Składnik, którego nie ma nigdzie, to „brak oceny” – nigdy „bezpieczny”.

import foodData from './data/ingredients-food.json';
import cosmeticData from './data/ingredients-cosmetic.json';
import generatedFood from './data/generated-food.json';
import generatedCosmetic from './data/generated-cosmetic.json';
import type { ProductType } from './sources';

// ok = bez zastrzeżeń, note = uwaga (ograniczenie prawne / ryzyko przy dużym spożyciu),
// limit = ograniczać, avoid = lepiej unikać.
export type Level = 'ok' | 'note' | 'limit' | 'avoid';

// Dodatkowe wyjaśnienie z innego źródła (np. ocena EFSA obok naszego wpisu).
export type ExtraInfo = { reason: string; source_url: string | null; source_name?: string };

export type IngredientEntry = {
  name: string;
  aliases: string[];
  type: ProductType;
  level: Level | null; // null = składnik rozpoznany, ale bez oceny
  reason: string; // „dlaczego” po polsku
  function?: string; // co robi w produkcie, np. „konserwant”
  source_url: string | null;
  source_name?: string;
  checked_date?: string;
  extra?: ExtraInfo[];
};

// Ręcznie sprawdzone wpisy (zawsze mają poziom i źródło).
export const CURATED_ENTRIES: IngredientEntry[] = [
  ...(foodData as IngredientEntry[]),
  ...(cosmeticData as IngredientEntry[]),
];

// Kolejność „surowości” poziomów – przy dwóch źródłach bierzemy surowszy.
const SEVERITY: Record<Level, number> = { ok: 0, note: 1, limit: 2, avoid: 3 };
export function stricter(a: Level | null, b: Level | null): Level | null {
  if (a === null) return b;
  if (b === null) return a;
  return SEVERITY[b] > SEVERITY[a] ? b : a;
}

// Ujednolica tekst do porównań:
// małe litery, bez polskich znaków (OCR często je gubi), "E 250" / "e-250" -> "e250",
// pojedyncze spacje zamiast wielu.
const EXTRA_ALIASES: [string, string][] = [
  ['cyklaminiany', 'E952'],
  ['cyklaminian sodu', 'E952'],
  ['cyklaminian', 'E952'],
  ['B1', 'tiamina'],
  ['B2', 'ryboflawina'],
  ['B6', 'witamina B6'],
  ['B9', 'kwas foliowy'],
  ['D2', 'witamina D'],
  ['D3', 'witamina D'],
  ['B5', 'kwas pantotenowy'],
  ['witamina B5', 'kwas pantotenowy'],
  ['B7', 'biotyna'],
  // Bez tego „sól wapniowo-disodowa EDTA” trafiała we fragment „sól”.
  ['sól wapniowo-disodowa EDTA', 'E385'],
  ['wersenian wapniowo-disodowy', 'E385'],
  ['EDTA', 'E385'],
  ['oleina palmowa', 'olej palmowy'],
  ['olej z nasion palmowych', 'olej palmowy'],
  ['olej z pestek palmowych', 'olej palmowy'],
  ['gliceryna', 'E422'],
  ['glukonolakton', 'E575'],
  ['glukono-delta-lakton', 'E575'],
  ['betanina', 'E162'],
  ['neohesperydyna DC', 'E959'],
  ['dekstryna', 'E1400'],
  ['dextryna', 'E1400'],
  ['wyciąg z rozmarynu', 'E392'],
  ['ekstrakt z rozmarynu', 'E392'],
  ['ekstrakt rozmarynu', 'E392'],
  ['ekstrakty przypraw', 'ekstrakt z przyprawy'],
  ['ekstrakty z przypraw', 'ekstrakt z przyprawy'],
  ['masa kakaowa', 'miazga kakaowa'],
  ['aromat naturalny', 'Naturalny aromat'],
  ['nasiona soi', 'soja'],
  ['obrane nasiona soi', 'soja'],
  ['natka pietruszki', 'pietruszka'],
  ['koperek', 'koper'],
  ['ogórki', 'ogórek'],
  ['pestki dyni', 'nasiona dyni'],
  ['grysik pszenny', 'kasza manna'],
  ['fermenty mlekowe', 'Kultury bakterii'],
  ['bakterie fermentacji kwasu mlekowego', 'Kultury bakterii'],
  ['shea', 'masło shea'],
  ['ziarna sezamu', 'sezam'],
  ['nasiona sezamu', 'sezam'],
];

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // usuwa ogonki i kreski (ą -> a, ó -> o)
    .replace(/ł/g, 'l') // "ł" nie rozkłada się jak inne litery
    .replace(/\be[\s-]?(\d{3,4}[a-z]{0,3})\b/g, 'e$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// ---------- Wpisy z danych wygenerowanych ----------

const CHECKED = generatedFood.generated; // data pobrania danych

const PLAIN_FOOD_REASON =
  'Rozpoznany składnik żywności. Nie oceniamy go osobno – w ocenie jedzenia liczą się wartości odżywcze ' +
  '(cukry, sól, tłuszcze nasycone) i dodatki.';

// Dodatki E (Open Food Facts + oceny EFSA).
function foodAdditiveEntries(): IngredientEntry[] {
  return generatedFood.additives.map((a) => ({
    name: a.name,
    aliases: a.aliases,
    type: 'food' as const,
    level: (a.level as Level | null) ?? null,
    reason: a.reason,
    function: a.function,
    source_url: a.source_url ?? null,
    source_name: a.source_name,
    checked_date: CHECKED,
  }));
}

// Zwykłe składniki żywności: [nazwa, inne nazwy, kategoria].
function plainFoodEntries(): IngredientEntry[] {
  return (generatedFood.plain as [string, string[], string][]).map(([name, aliases, parent]) => ({
    name,
    aliases,
    type: 'food' as const,
    level: null,
    reason: PLAIN_FOOD_REASON,
    function: parent || 'składnik żywności',
    source_url: null,
    source_name: 'Open Food Facts',
  }));
}

const COSING_URL = 'https://ec.europa.eu/growth/tools-databases/cosing/details/';

const COSING_OK =
  'Jest w unijnym spisie składników kosmetycznych (CosIng) i nie ma tam dla niego zakazu ani ograniczeń.';

// Zamienia odnośnik do załączników (np. "III/98 V/3") na poziom i wyjaśnienie po polsku.
// Załączniki rozporządzenia 1223/2009: II – zakazane, III – z ograniczeniami, IV – barwniki,
// V – konserwanty, VI – filtry UV. CMR – substancje rakotwórcze/mutagenne/szkodliwe dla rozrodu.
export function cosmeticLevel(restriction: string): { level: Level; reason: string } {
  if (!restriction) return { level: 'ok', reason: COSING_OK };
  const annexes = new Set([...restriction.matchAll(/\b(II|III|IV|V|VI)\s*\/\s*\w+/g)].map((m) => m[1]));
  const where = `CosIng: ${restriction}.`;

  if (/CMR/i.test(restriction)) {
    return {
      level: 'limit',
      reason:
        'CosIng oznacza go jako CMR (może być rakotwórczy, mutagenny lub szkodliwy dla rozrodu). Takie ' +
        `substancje są co do zasady zakazane w kosmetykach (art. 15 rozporządzenia 1223/2009). ${where}`,
    };
  }
  if (annexes.has('II') && annexes.size === 1) {
    // Wpisy z zał. II w CosIng często dotyczą tylko jednej postaci składnika (np. wazelina zakazana,
    // gdy nie jest w pełni oczyszczona; olejki cytrusowe – tylko nadmiar furokumaryn). Dlatego „uwaga”, nie „unikać”.
    return {
      level: 'note',
      reason:
        'CosIng łączy go z listą substancji zakazanych w kosmetykach (załącznik II rozporządzenia 1223/2009). ' +
        'Zwykle zakaz dotyczy tylko określonej postaci lub zanieczyszczeń (np. niedostatecznie oczyszczonej ' +
        `wazeliny), a legalny kosmetyk z UE musi zawierać dozwoloną postać. Szczegóły w CosIng. ${where}`,
    };
  }
  if (annexes.has('II')) {
    return {
      level: 'note',
      reason:
        'W niektórych postaciach lub zastosowaniach jest zakazany (załącznik II), w innych dozwolony tylko ' +
        `z ograniczeniami. ${where}`,
    };
  }
  if (annexes.has('III')) {
    return {
      level: 'note',
      reason:
        'Dozwolony w UE tylko z ograniczeniami (załącznik III): do określonego stężenia, w wybranych rodzajach ' +
        `produktów albo z obowiązkowym ostrzeżeniem na etykiecie. ${where}`,
    };
  }
  if (annexes.has('V')) {
    return {
      level: 'note',
      reason: `Konserwant dozwolony w UE tylko do określonego stężenia (załącznik V). ${where}`,
    };
  }
  if (annexes.has('IV')) {
    return { level: 'ok', reason: `Barwnik dopuszczony w kosmetykach w UE (załącznik IV). ${where}` };
  }
  if (annexes.has('VI')) {
    return { level: 'ok', reason: `Filtr UV dopuszczony w kosmetykach w UE (załącznik VI). ${where}` };
  }
  return { level: 'ok', reason: `${COSING_OK} ${where}` };
}

// Kosmetyki z CosIng: [nazwa INCI, inne nazwy, funkcje (numery), odnośnik do załączników, numer CosIng].
function cosmeticEntries(): IngredientEntry[] {
  const functions = generatedCosmetic.functions;
  return (generatedCosmetic.records as [string, string[], number[], string, number][]).map(
    ([name, aliases, fn, restriction, cosing]) => {
      const fnText = fn.map((i) => functions[i]).join(', ') || undefined;
      if (cosing === 0) {
        // Bez numeru CosIng: znamy nazwę, ale nie oceniamy.
        return {
          name,
          aliases,
          type: 'cosmetic' as const,
          level: null,
          reason: 'Rozpoznany składnik kosmetyczny (Open Beauty Facts), ale nie znaleźliśmy go w CosIng – nie oceniamy go.',
          function: fnText,
          source_url: null,
          source_name: 'Open Beauty Facts',
        };
      }
      const { level, reason } = cosmeticLevel(restriction);
      return {
        name,
        aliases,
        type: 'cosmetic' as const,
        level,
        reason,
        function: fnText,
        source_url: COSING_URL + cosing,
        source_name: 'CosIng (Komisja Europejska)',
        checked_date: generatedCosmetic.generated,
      };
    },
  );
}

// ---------- Słownik ----------

export type Dictionary = {
  type: ProductType;
  byAlias: Map<string, IngredientEntry>; // alias po normalizacji -> wpis
  maxWords: number; // najdłuższy alias (w słowach)
  byLength: Map<number, string[]>; // aliasy według długości (do szukania literówek)
};

// Dokłada wpis do słownika. Gdy któraś nazwa jest już zajęta przez wcześniejszy (ważniejszy) wpis,
// nowe nazwy też wskazują na tamten wpis, a różniąca się ocena trafia do „extra”.
function addEntry(byAlias: Map<string, IngredientEntry>, entry: IngredientEntry, merge: boolean) {
  const keys = [entry.name, ...entry.aliases].map(normalize).filter((k) => k.length >= 3 || /^e\d/.test(k));
  let target = entry;
  if (merge) {
    const existing = keys.map((k) => byAlias.get(k)).find((e) => e !== undefined);
    if (existing && existing !== entry) {
      target = existing;
      if (!existing.function && entry.function) existing.function = entry.function;
      if (entry.level !== null && entry.level !== existing.level && entry.source_url) {
        const extraInfo = { reason: entry.reason, source_url: entry.source_url, source_name: entry.source_name };
        if (stricter(existing.level, entry.level) === entry.level) {
          // Drugie źródło jest surowsze: jego wyjaśnienie idzie na pierwsze miejsce (pasuje do poziomu),
          // a nasze dotychczasowe – do „extra”.
          existing.extra = [
            { reason: existing.reason, source_url: existing.source_url, source_name: existing.source_name },
            ...(existing.extra ?? []),
          ];
          existing.reason = extraInfo.reason;
          existing.source_url = extraInfo.source_url;
          existing.source_name = extraInfo.source_name;
          existing.level = entry.level;
        } else {
          existing.extra = [...(existing.extra ?? []), extraInfo];
        }
      }
    }
  }
  for (const key of keys) {
    if (!byAlias.has(key)) byAlias.set(key, target);
  }
}

export function buildDictionary(entries: IngredientEntry[], type: ProductType, extra: IngredientEntry[] = []): Dictionary {
  const byAlias = new Map<string, IngredientEntry>();
  for (const entry of entries) {
    if (entry.type === type) addEntry(byAlias, entry, false);
  }
  for (const entry of extra) {
    if (entry.type === type) addEntry(byAlias, entry, true);
  }
  // Polskie nazwy z etykiet, których brakuje w taksonomii (wskazują na istniejący wpis).
  for (const [alias, target] of EXTRA_ALIASES) {
    const found = byAlias.get(normalize(target));
    if (found && !byAlias.has(normalize(alias))) byAlias.set(normalize(alias), found);
  }
  let maxWords = 1;
  const byLength = new Map<number, string[]>();
  for (const key of byAlias.keys()) {
    maxWords = Math.max(maxWords, key.split(' ').length);
    const list = byLength.get(key.length) ?? [];
    list.push(key);
    byLength.set(key.length, list);
  }
  return { type, byAlias, maxWords, byLength };
}

// Gotowe słowniki z prawdziwymi danymi (budowane przy pierwszym użyciu).
// Kopie wpisów ręcznych, żeby łączenie z danymi EFSA nie zmieniało oryginałów.
const cache: Partial<Record<ProductType, Dictionary>> = {};
export function getDictionary(type: ProductType): Dictionary {
  if (!cache[type]) {
    const curated = CURATED_ENTRIES.map((e) => ({ ...e }));
    const generated = type === 'food' ? [...foodAdditiveEntries(), ...plainFoodEntries()] : cosmeticEntries();
    cache[type] = buildDictionary(curated, type, generated);
  }
  return cache[type]!;
}

// ---------- Szukanie ----------

export type Match = {
  entry: IngredientEntry;
  fuzzy: boolean; // true = dopasowane mimo literówki (np. błąd OCR)
};

// Odległość edycyjna (ile liter trzeba zmienić/dodać/usunąć), z przerwaniem po przekroczeniu max.
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// Polska odmiana (liczba mnoga, inny rodzaj): „aromaty naturalne” -> „aromat naturalny”, „figi” -> „figa”.
// Zmieniamy tylko końcówki słów od 4 liter, najwyżej w 3-wyrazowej nazwie (do 64 prób).
function endings(word: string): string[] {
  if (word.length < 4) return [word];
  const stem = word.slice(0, -1);
  if (word.endsWith('ow')) return [word, word.slice(0, -2)];
  switch (word[word.length - 1]) {
    case 'y':
      return [word, stem, stem + 'a'];
    case 'i':
      return [word, stem + 'a', stem];
    case 'e':
      return [word, stem + 'y', stem + 'a', stem + 'o', stem];
    case 'a':
      return [word, stem + 'o', stem + 'y'];
    default:
      return [word];
  }
}

function inflected(text: string, dict: Dictionary): IngredientEntry | undefined {
  const words = text.split(' ');
  if (words.length > 3) return undefined;
  let variants = [''];
  for (const word of words) {
    variants = variants.flatMap((v) => endings(word).map((e) => (v ? `${v} ${e}` : e)));
  }
  for (const v of variants) {
    const found = dict.byAlias.get(v);
    if (found) return found;
  }
  return undefined;
}

// Liczniki znaków a–z, 0–9 i spacji (do szybkiego odrzucania kandydatów na literówkę).
function letterCounts(text: string): Int16Array {
  const counts = new Int16Array(37);
  for (let i = 0; i < text.length; i++) counts[charSlot(text.charCodeAt(i))]++;
  return counts;
}
function charSlot(code: number): number {
  if (code >= 97 && code <= 122) return code - 97;
  if (code >= 48 && code <= 57) return code - 22;
  return 36;
}
const diffBuffer = new Int16Array(37);
function closeLetters(hist: Int16Array, key: string, limit: number): boolean {
  diffBuffer.set(hist);
  for (let i = 0; i < key.length; i++) diffBuffer[charSlot(key.charCodeAt(i))]--;
  let sum = 0;
  for (let i = 0; i < 37; i++) {
    const v = diffBuffer[i];
    sum += v < 0 ? -v : v;
    if (sum > limit) return false;
  }
  return true;
}

// Szuka wpisu dla jednego składnika, np. "emulgator lecytyny (soja)".
// 1. Dokładne dopasowanie całej nazwy.
// 2. Najdłuższy fragment (całe słowa), który jest nazwą ze słownika: "olej palmowy utwardzony" -> "olej palmowy".
// 3. Literówka (najczęściej błąd OCR) w nazwie od 6 liter: "phenoxyethanoi" -> "phenoxyethanol"
//    (1 litera różnicy, przy nazwach od 15 liter – 2).
export function matchIngredient(ingredient: string, dict: Dictionary): Match | null {
  const text = normalize(ingredient);
  if (text === '') return null;

  const exact = dict.byAlias.get(text) ?? inflected(text, dict);
  if (exact) return { entry: exact, fuzzy: false };

  // Fragmenty nazwy (całe słowa). Wygrywa najpoważniejszy poziom, przy remisie – najdłuższy fragment:
  // „olej palmowy częściowo utwardzony” -> tłuszcze trans (unikać), a nie sam olej palmowy.
  const words = text.split(' ');
  let best: { entry: IngredientEntry; rank: number; size: number } | null = null;
  for (let size = Math.min(words.length - 1, dict.maxWords); size >= 1; size--) {
    for (let start = 0; start + size <= words.length; start++) {
      const found = dict.byAlias.get(words.slice(start, start + size).join(' '));
      if (!found) continue;
      const rank = found.level === null ? -1 : SEVERITY[found.level];
      if (!best || rank > best.rank || (rank === best.rank && size > best.size)) best = { entry: found, rank, size };
    }
  }
  if (best) return { entry: best.entry, fuzzy: false };

  // Nie przy numerach (CI 77891 i CI 77491 to różne barwniki), ale pojedyncza cyfra w słowie to zwykle błąd OCR (0 zamiast o).
  if (text.length >= 6 && !/\d{2,}/.test(text)) {
    const max = text.length >= 15 ? 2 : 1;
    const hist = letterCounts(text);
    let best: { key: string; d: number } | null = null;
    for (let len = text.length - max; len <= text.length + max; len++) {
      for (const key of dict.byLength.get(len) ?? []) {
        // Szybkie odrzucenie: każda zmiana litery zmienia licznik liter najwyżej o 2.
        if (!closeLetters(hist, key, 2 * max)) continue;
        const d = editDistance(text, key, max);
        if (d <= max && (!best || d < best.d)) best = { key, d };
      }
    }
    if (best) return { entry: dict.byAlias.get(best.key)!, fuzzy: true };
  }

  if (dict.type === 'cosmetic') {
    const plant = botanicalEntry(ingredient);
    if (plant) return { entry: plant, fuzzy: false };
  }
  return null;
}

// Składniki roślinne w INCI mają łacińską nazwę rośliny i część, np. „Olea Europaea Fruit Oil”.
// Jeśli takiego nie ma w spisie, mówimy przynajmniej, czym jest (bez oceny).
const PLANT_PARTS: [RegExp, string][] = [
  [/\b(seed|fruit|kernel|nut|leaf|peel|flower|root|bark)?\s*oil$/i, 'olej roślinny'],
  [/\bbutter$/i, 'masło roślinne'],
  [/\b(extract|ferment)$/i, 'ekstrakt roślinny'],
  [/\b(water|juice)$/i, 'woda / sok roślinny'],
  [/\b(powder)$/i, 'sproszkowana roślina'],
  [/\b(wax)$/i, 'wosk roślinny'],
];

export function botanicalEntry(ingredient: string): IngredientEntry | null {
  const text = ingredient.trim();
  // Łacińska nazwa: dwa słowa na początku, np. „Olea Europaea” albo „OLEA EUROPAEA” (OCR).
  if (!/^[a-z]+\s+[a-z]+\s+\S/i.test(text)) return null;
  const part = PLANT_PARTS.find(([re]) => re.test(text));
  if (!part) return null;
  const name = text === text.toUpperCase() ? text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : text;
  return {
    name,
    aliases: [],
    type: 'cosmetic',
    level: null,
    reason:
      'Składnik pochodzenia roślinnego (łacińska nazwa rośliny i jej części, jak wymaga INCI). Nie ma go w naszym ' +
      'spisie, więc nie oceniamy go. Oleje i ekstrakty roślinne mogą czasem uczulać – przy wrażliwej skórze zrób próbę.',
    function: part[1],
    source_url: null,
  };
}

// Krótsza wersja: sam wpis albo null.
export function findEntry(ingredient: string, dict: Dictionary): IngredientEntry | null {
  return matchIngredient(ingredient, dict)?.entry ?? null;
}
