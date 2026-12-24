// Podział tekstu składu (z bazy albo ze zdjęcia) na pojedyncze składniki.
//
// Przykład:
//   "Składniki: cukier, olej palmowy 20%, emulgator (lecytyny sojowe), E 330."
//   -> ["cukier", "olej palmowy", "emulgator", "lecytyny sojowe", "E 330"]

import { Dictionary, findEntry, IngredientEntry } from './ingredients';

export type ParsedIngredient = {
  text: string; // nazwa tak, jak na etykiecie (po oczyszczeniu)
  entry: IngredientEntry | null; // null = brak w słowniku -> „brak oceny”
};

// Słowa na początku składu, które nie są składnikami.
const PREFIX = /^\s*(sk[łl]adniki|sk[łl]ad|ingredients?|ingr[ée]dients|zutaten|inci)\s*[:.\-]?\s*/i;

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

// Dzieli tekst po przecinkach/średnikach, ale nie wewnątrz nawiasów.
// "a, b (c, d), e" -> ["a", "b (c, d)", "e"]
export function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(' || char === '[') depth++;
    if ((char === ')' || char === ']') && depth > 0) depth--;
    if ((char === ',' || char === ';' || char === '•' || char === '\n') && depth === 0) {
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
    .replace(/[*†‡]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.:\-–]+|[\s.:\-–]+$/g, '')
    .trim();
}

// Zamienia tekst składu na listę nazw składników (bez oceniania).
export function splitIngredients(rawText: string): string[] {
  // Łączymy słowa przeniesione do nowej linii ("kon-\nserwant" -> "konserwant").
  let text = rawText.replace(/-\s*\n\s*/g, '').replace(PREFIX, '');
  // Typowe zakończenia, po których nie ma już składników.
  text = text.split(/\b(mo[żz]e zawiera[ćc]|may contain|przechowywa[ćc]|najlepiej spo[żz]y[ćc])/i)[0];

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
    .filter((name) => name.length > 1);
}

// Dzieli skład i dla każdego składnika szuka wpisu w słowniku.
export function parseIngredients(rawText: string, dict: Dictionary): ParsedIngredient[] {
  return splitIngredients(rawText).map((text) => ({ text, entry: findEntry(text, dict) }));
}
