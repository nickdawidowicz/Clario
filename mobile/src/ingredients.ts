// Słownik składników: wczytanie plików JSON i szukanie składnika po nazwie.

import foodData from './data/ingredients-food.json';
import cosmeticData from './data/ingredients-cosmetic.json';
import type { ProductType } from './sources';

export type Level = 'ok' | 'limit' | 'avoid';

export type IngredientEntry = {
  name: string;
  aliases: string[];
  type: ProductType;
  level: Level;
  reason: string;
  source_url: string;
  checked_date: string;
};

export const ALL_ENTRIES: IngredientEntry[] = [
  ...(foodData as IngredientEntry[]),
  ...(cosmeticData as IngredientEntry[]),
];

// Ujednolica tekst do porównań:
// małe litery, bez polskich znaków (OCR często je gubi), "E 250" / "e-250" -> "e250",
// pojedyncze spacje zamiast wielu.
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // usuwa ogonki i kreski (ą -> a, ó -> o)
    .replace(/ł/g, 'l') // "ł" nie rozkłada się jak inne litery
    .replace(/\be[\s-]?(\d{3,4}[a-z]?)\b/g, 'e$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Słownik przygotowany do szybkiego szukania.
export type Dictionary = {
  // alias po normalizacji -> wpis
  byAlias: Map<string, IngredientEntry>;
  // aliasy posortowane od najdłuższego (żeby "sodium laureth sulfate" wygrało z "sulfate")
  aliasesLongestFirst: string[];
};

export function buildDictionary(entries: IngredientEntry[], type: ProductType): Dictionary {
  const byAlias = new Map<string, IngredientEntry>();
  for (const entry of entries) {
    if (entry.type !== type) continue;
    for (const alias of [entry.name, ...entry.aliases]) {
      const key = normalize(alias);
      if (key !== '' && !byAlias.has(key)) {
        byAlias.set(key, entry);
      }
    }
  }
  const aliasesLongestFirst = [...byAlias.keys()].sort((a, b) => b.length - a.length);
  return { byAlias, aliasesLongestFirst };
}

// Gotowe słowniki z prawdziwymi danymi (budowane przy pierwszym użyciu).
const cache: Partial<Record<ProductType, Dictionary>> = {};
export function getDictionary(type: ProductType): Dictionary {
  if (!cache[type]) {
    cache[type] = buildDictionary(ALL_ENTRIES, type);
  }
  return cache[type]!;
}

// Szuka wpisu dla jednego składnika, np. "emulgator lecytyny (soja)".
// 1. Dokładne dopasowanie całej nazwy.
// 2. Najdłuższy alias, który występuje w nazwie jako całe słowo(a).
export function findEntry(ingredient: string, dict: Dictionary): IngredientEntry | null {
  const text = normalize(ingredient);
  if (text === '') return null;

  const exact = dict.byAlias.get(text);
  if (exact) return exact;

  const padded = ` ${text} `;
  for (const alias of dict.aliasesLongestFirst) {
    if (padded.includes(` ${alias} `)) {
      return dict.byAlias.get(alias)!;
    }
  }
  return null;
}
