// Podział tekstu składu (z bazy albo ze zdjęcia) na pojedyncze składniki.
//
// Przykład:
//   "Składniki: cukier, olej palmowy 20%, emulgator (lecytyny sojowe), E 330."
//   -> ["cukier", "olej palmowy", "emulgator", "lecytyny sojowe", "E 330"]

import { Dictionary, IngredientEntry, matchIngredient } from './ingredients';

export type ParsedIngredient = {
  text: string; // nazwa tak, jak na etykiecie (po oczyszczeniu)
  entry: IngredientEntry | null; // null = brak w słowniku -> „brak oceny”
  fuzzy?: boolean; // true = rozpoznane mimo literówki (np. błąd OCR) – warto sprawdzić
  fromDatabase?: boolean; // true = dodatek wykryty przez Open Food Facts, a nie w tekście składu
};

// Słowa na początku składu, które nie są składnikami.
const PREFIX = /^\s*(sk[łlt]adniki|sk[łlt]ad|ingredients?|ingr[ée]dients|zutaten|inci)\s*[:.\-]?\s*/i;

// „Składniki:” w środku tekstu (np. zdjęcie z nazwą produktu nad składem). Wymagamy dwukropka.
// Najpierw szukamy polskiego słowa, dopiero potem angielskiego (etykiety bywają wielojęzyczne).
const START_PL = /sk[łlt]ad(niki)?\s*(\([^)]{0,30}\))?\s*:/i;
const START_OTHER = /(ingredients?|ingr[ée]dients|inci)\s*(\([^)]{0,30}\))?\s*:/i;

// Miejsca, w których skład się kończy: wartości odżywcze, przechowywanie, skład w innym języku itd.
const END = new RegExp(
  [
    'warto[śs][ćc] od[żz]ywcz', 'warto[śs]ci od[żz]ywcz', 'informacja o warto', 'nutrition', 'n[äa]hrwert',
    'przechowywa[ćc]', 'przechowywanie', 'najlepiej spo[żz]y[ćc]', 'nale[żz]y spo[żz]y[ćc]', 'data minimalnej',
    'masa netto', 'zawarto[śs][ćc] netto', 'producent:', 'wyprodukowano', 'dystrybutor', 'importer',
    'spos[óo]b u[żz]ycia', 'spos[óo]b przygotowania', 'ostrze[żz]eni', 'termin przydatno',
    'kraj pochodzenia', 'nr partii', 'made in', 'zutaten', 'sl[oa]žen[íi]', 'zlo[žz]enie', '[öo]sszetev',
    'sudedamosios', 'sastāvdaļas', 'koostis', 'ingredien[tț]e', 'skladi[šs]t',
    'ingredients?\\s*:', 'sk[łlt]adniki\\s*:',
    '\\b(de|en|cz|sk|hu|lt|lv|ro|ua|gb|fr|it|es|nl)\\s*[:/]\\s',
  ].join('|'),
  'i',
);

// Wycina z tekstu (np. całego zdjęcia etykiety) sam skład.
// Jeśli nie ma słowa „Składniki:”, bierzemy tekst od początku.
export function extractIngredientsSection(rawText: string): string {
  let text = rawText.replace(/-\s*\n\s*/g, ''); // "kon-\nserwant" -> "konserwant"
  const start = text.match(START_PL) ?? text.match(START_OTHER);
  if (start && start.index !== undefined) {
    text = text.slice(start.index + start[0].length);
  } else {
    text = text.replace(PREFIX, '');
  }
  const end = text.search(END);
  if (end > 0) text = text.slice(0, end);
  return text.trim();
}

// Nazwy grup dodatków, które same nie są składnikami (porównujemy bez polskich znaków).
const CATEGORIES = [
  'emulgator', 'emulgatory', 'konserwant', 'konserwanty', 'barwnik', 'barwniki',
  'przeciwutleniacz', 'przeciwutleniacze', 'regulator kwasowosci', 'regulatory kwasowosci',
  'substancja zageszczajaca', 'substancje zageszczajace', 'stabilizator', 'stabilizatory',
  'substancja slodzaca', 'substancje slodzace', 'wzmacniacz smaku', 'wzmacniacze smaku',
  'substancja spulchniajaca', 'substancje spulchniajace', 'substancja zelujaca',
  'emulsifier', 'emulsifiers', 'preservative', 'preservatives', 'colour', 'colours',
  'color', 'colors', 'antioxidant', 'antioxidants', 'acidity regulator', 'thickener',
  'stabiliser', 'stabilizer', 'sweetener', 'sweeteners', 'flavour enhancer', 'raising agent',
];

function isCategory(name: string): boolean {
  const n = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .trim();
  return CATEGORIES.includes(n);
}

// Dopiski, które nie są składnikami: pochodzenie („z soi”, „z mleka”, „from milk”)
// i słowa przy zawartości („minimum”, „co najmniej”).
const NOTE_WORDS = /^(minimum|min|maksimum|maks|max|co najmniej|nie mniej niż|około|ok)$/i;
function isNote(name: string): boolean {
  const n = name.trim();
  if (NOTE_WORDS.test(n)) return true;
  // „zawiera źródło fenyloalaniny”, „zawiera naturalnie występujące cukry…”, „składnik ekologiczny”
  if (/^(zawiera|contains)\s/i.test(n) || /^sk[łl]adniki? ekologiczn/i.test(n) || /^produkt$/i.test(n)) return true;
  // „z soi”, „ze słonecznika”, „from milk” – krótki dopisek o pochodzeniu (najwyżej 3 słowa)
  return /^(z|ze|from)\s+\S+(\s+\S+){0,2}$/i.test(n) && !/\d/.test(n);
}

// Dzieli tekst po przecinkach/średnikach, ale nie wewnątrz nawiasów.
// "a, b (c, d), e" -> ["a", "b (c, d)", "e"]
export function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '(' || char === '[') depth++;
    if ((char === ')' || char === ']') && depth > 0) depth--;
    // Kropka dzieli tylko, gdy po niej jest spacja (nie „2.5” i nie „E 330.”) – np. „…kakao. Emulgator…”.
    const isDot = char === '.' && /\s/.test(text[i + 1] ?? '') && !/\d/.test(text[i - 1] ?? '');
    if ((char === ',' || char === ';' || char === '•' || char === '\n' || char === '·' || isDot) && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

// Czyści jeden kawałek: usuwa procenty, gwiazdki, kropki na końcu, nadmiar spacji.
function clean(part: string): string {
  return part
    .replace(/\d+([.,]\d+)?\s*%/g, '') // "20%" / "2,5 %"
    .replace(/[*†‡_]/g, '') // gwiazdki i podkreślenia (Open Food Facts tak zaznacza alergeny)
    .replace(/\s+/g, ' ')
    .replace(/^[\s.:\-–]+|[\s.:\-–]+$/g, '')
    .trim();
}

// Zamienia tekst składu na listę nazw składników (bez oceniania).
export function splitIngredients(rawText: string): string[] {
  let text = extractIngredientsSection(rawText);
  // „Może zawierać …” to śladowe ilości (alergeny sprawdzamy osobno), nie składniki.
  text = text.split(/\b((produkt )?mo[żz]e zawiera[ćc]|may contain)/i)[0];
  // Przecinek dziesiętny („25,5% rodzynki”) to nie separator składników.
  text = text.replace(/(\d),(\d)/g, '$1.$2');
  // Dopiski o uprawie ekologicznej to nie składniki.
  text = text.replace(/\*?\s*sk[łl]adniki? pochodz[ąa]c[ey]+ z (upraw|rolnictwa) ekologiczn\w*/gi, ' ');

  const result: string[] = [];
  for (const part of splitTopLevel(text)) {
    // "emulgator (lecytyny sojowe)" -> główna nazwa + środek nawiasu osobno
    const match = part.trim().match(/^([^([]*)[([](.*)[)\]]$/s);
    if (match) {
      const main = clean(match[1]);
      // Kategorię („emulgator”, „konserwant”) pomijamy – liczy się to, co w nawiasie.
      if (main && !isCategory(main)) result.push(main);
      result.push(...splitIngredients(match[2]));
    } else {
      // Nawias w środku nazwy: "mleko (w proszku) odtłuszczone" -> jedna nazwa bez nawiasów
      const name = clean(part.replace(/[()[\]]/g, ' '));
      if (name) result.push(name);
    }
  }

  // "emulgator: E471" -> "E471" (słowo przed dwukropkiem to tylko kategoria)
  return result
    .map((name) => (name.includes(':') ? clean(name.split(':').pop()!) || name : name))
    .filter((name) => name.length > 1 && !isNote(name));
}

// Dzieli skład i dla każdego składnika szuka wpisu w słowniku.
export function parseIngredients(rawText: string, dict: Dictionary): ParsedIngredient[] {
  return splitIngredients(rawText).map((text) => {
    const match = matchIngredient(text, dict);
    return match ? { text, entry: match.entry, fuzzy: match.fuzzy || undefined } : { text, entry: null };
  });
}
