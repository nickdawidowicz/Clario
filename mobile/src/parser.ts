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
    // ostrzeżenie o barwnikach („… E 133. E 102, E 129: mogą mieć szkodliwy wpływ…”) – po kropce razem z numerami
    '\\.\\s*(?:E\\s?-?\\d{3}[a-z]?[\\s,i]*)+[:\\-–]?\\s*mo[gżz][aą] mie[ćc] szkodliwy', 'mo[gżz][aą] mie[ćc] szkodliwy',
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
  'substancja konserwujaca', 'substancje konserwujace', 'substancja wiazaca', 'substancje wiazace',
  'substancja wzbogacajaca', 'substancje wzbogacajace', 'substancja utrzymujaca wilgoc',
  'substancje utrzymujace wilgoc', 'substancja przeciwzbrylajaca', 'substancje przeciwzbrylajace',
  'substancja glazurujaca', 'substancje glazurujace', 'nosnik', 'nosniki', 'sekwestrant', 'gaz do pakowania',
  'acid', 'acids', 'acidity regulators', 'thickeners', 'flavour enhancers', 'raising agents', 'stabilisers',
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
  // „zawierają seler”, „bez dodatku cukru”, „nie zawiera cukrów”, „pochodzenie: Polska”, „zawartość tłuszczu…”,
  // „148 g pomidorów na 100 g ketchupu”, „pakowano w atmosferze ochronnej”
  if (/^(zawieraj\S*|bez|nie zawiera\S*|pochodz\S*|zawarto[śs][ćc]|pakowan\S*|patrz|opr[óo]cz)\s/i.test(n)) return true;
  if (/^(ekologiczn\S*|w zmiennych proporcjach)$/i.test(n)) return true;
  if (/\d\s*(g|ml)\b.*\bna\s*100\s*(g|ml)\b/i.test(n) || /\bu[żz]yto\b/i.test(n)) return true;
  if (/^(do (wyprodukowania|produkcji)|zgodnie z)\s/i.test(n)) return true;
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
    // Po liczbie dzielimy tylko, gdy dalej jest litera: „E 133. E 102” tak, „2. 5” nie.
    const isDot =
      char === '.' && /\s/.test(text[i + 1] ?? '') && (!/\d/.test(text[i - 1] ?? '') || /^\s+\p{L}/u.test(text.slice(i + 1)));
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
    .replace(/[*†‡_¹²³]/g, '') // gwiazdki, odnośniki i podkreślenia (Open Food Facts tak zaznacza alergeny)
    .replace(/\bw zmiennych proporcjach\b/gi, '')
    .replace(/^\s*w tym\s+/i, '') // „w tym gorczyca” -> „gorczyca”
    .replace(/\s(minimum|min\.?|co najmniej)\s*$/i, '')
    .replace(/\s\d+([.,]\d+)?\s*(g|mg|kg|ml)$/i, '') // „mąka pszenna 104 g”
    .replace(/[()[\]{}]/g, ' ') // pojedynczy, niesparowany nawias
    .replace(/\s+/g, ' ')
    .replace(/^[\s.:\-–]+|[\s.:\-–]+$/g, '')
    .trim();
}

// Zamienia tekst składu na listę nazw składników (bez oceniania).
export function splitIngredients(rawText: string): string[] {
  let text = extractIngredientsSection(rawText);
  // „Może zawierać …” to śladowe ilości (alergeny sprawdzamy osobno), nie składniki.
  text = text.split(/(?:^|[\s.,;(])((produkt )?mo[żz]e zawiera[ćc]|mo[żz]e zawiera[ćc] [śs]ladow|[śs]ladowe ilo[śs]ci|may contain|peut contenir|kann spuren)/i)[0];
  // Przecinek dziesiętny („25,5% rodzynki”) to nie separator składników.
  text = text.replace(/(\d),(\d)/g, '$1.$2');
  // Dopiski o uprawie ekologicznej to nie składniki.
  text = text.replace(/\*?\s*sk[łl]adniki? pochodz[ąa]c[ey]+ z (upraw|rolnictwa) ekologiczn\w*/gi, ' ');

  const result: string[] = [];
  for (const raw of splitTopLevel(text)) {
    // Kropka lub inny znak po nawiasie („(… bulgaricus).”) nie może psuć rozpoznania nawiasu.
    const part = raw.trim().replace(/[\s.:;]+$/, '');
    const groups = bracketGroups(part);
    if (groups) {
      // "emulgator (lecytyny sojowe)" -> główna nazwa + środek nawiasu osobno.
      // "makaron (91,7%) [mąka, sól]" -> nawias z samym procentem pomijamy.
      const main = clean(groups.main);
      // Kategorię („emulgator”, „konserwant”) pomijamy – liczy się to, co w nawiasie.
      if (main && !isCategory(main)) result.push(main);
      for (const inner of groups.inner) {
        if (/^[\d\s.,%]*$/.test(inner)) continue;
        result.push(...splitIngredients(inner).map((child) => withParent(main, child)));
      }
    } else {
      // Nawias w środku nazwy: "mleko (w proszku) odtłuszczone" -> jedna nazwa bez nawiasów
      const name = clean(part.replace(/[()[\]]/g, ' '));
      if (name) result.push(name);
    }
  }

  // "emulgator: E471" -> "E471" (słowo przed dwukropkiem to tylko kategoria)
  return result
    .map((name) => {
      if (!name.includes(':')) return name;
      const before = clean(name.slice(0, name.indexOf(':')));
      const after = clean(name.split(':').pop()!);
      // „pochodzenie: Polska”, „kraj pochodzenia: …” – to nie składnik
      if (/^(pochodzeni|kraj|origin)/i.test(before)) return '';
      // „tłuszcze roślinne: palmowy” -> „tłuszcz palmowy”
      return after ? withParent(before, after) : name;
    })
    .filter((name) => name.length > 1 && !isNote(name) && !isCategory(name));
}

// Dzieli "nazwa (a) [b, c]" na nazwę i zawartość nawiasów najwyższego poziomu.
// Działa tylko, gdy tekst kończy się nawiasem; inaczej null.
function bracketGroups(part: string): { main: string; inner: string[] } | null {
  if (!/[)\]]$/.test(part) || !/[([]/.test(part)) return null;
  let depth = 0;
  let main = '';
  let current = '';
  const inner: string[] = [];
  for (const char of part) {
    if (char === '(' || char === '[') {
      if (depth > 0) current += char;
      depth++;
    } else if (char === ')' || char === ']') {
      if (depth === 0) continue; // niesparowany nawias zamykający – pomijamy
      depth--;
      if (depth > 0) current += char;
      else {
        inner.push(current);
        current = '';
      }
    } else if (depth > 0) current += char;
    else main += char;
  }
  if (depth > 0) inner.push(current); // niezamknięty nawias
  return { main, inner };
}

// Tylko gdy nazwa przed nawiasem to sam rodzaj składnika (bez bliższego określenia):
// „oleje roślinne (palmowy, rzepakowy)” -> „olej palmowy”, „olej rzepakowy”;
// „mąka (pszenna, kukurydziana)” -> „mąka pszenna”, „mąka kukurydziana”.
const PARENTS: [RegExp, string, 'm' | 'f' | 'pl'][] = [
  [/^olej(e|ów)?( ro[śs]linn\S*)?$/i, 'olej', 'm'],
  [/^t[łl]uszcz(e|ów)?( ro[śs]linn\S*)?$/i, 'tłuszcz', 'm'],
  [/^m[ąa]k[ai]$/i, 'mąka', 'f'],
  [/^skrobi[ae]$/i, 'skrobia', 'f'],
  [/^lecytyn[ay]$/i, 'lecytyny', 'pl'],
];
function withParent(main: string, child: string): string {
  const m = child.match(/^(\S+(?:ow|n))(y|a|e)(\s.*)?$/i);
  if (!m) return child;
  const parent = PARENTS.find(([re]) => re.test(main));
  if (!parent) return child;
  const [, noun, gender] = parent;
  const ending = gender === 'm' ? 'y' : gender === 'f' ? 'a' : 'e';
  return `${noun} ${m[1]}${ending}${m[3] ?? ''}`;
}

// Dzieli skład i dla każdego składnika szuka wpisu w słowniku.
export function parseIngredients(rawText: string, dict: Dictionary): ParsedIngredient[] {
  return splitIngredients(rawText)
    .flatMap((text) => splitDashes(text, dict))
    .map((text) => {
      const match = matchIngredient(text, dict);
      return match ? { text, entry: match.entry, fuzzy: match.fuzzy || undefined } : { text, entry: null };
    });
}

// Myślnik ze spacjami bywa separatorem („węglany amonu - węglany sodu - difosforany”), ale też śladem
// przeniesienia wyrazu („Potassium Hydro - xide”). Dzielimy tylko, gdy słownik zna większość kawałków.
function splitDashes(text: string, dict: Dictionary): string[] {
  if (!/\s[-–]\s/.test(text)) return [text];
  const pieces = text
    .split(/\s[-–]\s/)
    .map((p) => clean(p))
    .filter((p) => p.length > 1);
  if (pieces.length < 2) return [text];
  const known = pieces.filter((p) => isCategory(p) || matchIngredient(p, dict)).length;
  if (known < 2 || known / pieces.length < 0.6) return [text];
  return pieces.filter((p) => !isCategory(p) && !isNote(p));
}
