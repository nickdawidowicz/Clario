// Łączy wszystko: skład -> składniki -> ocena.

import { findEntry, getDictionary } from './ingredients';
import { parseIngredients, ParsedIngredient } from './parser';
import { scoreProduct, ScoreResult } from './scoring';
import type { Nutriments, Product, ProductType } from './sources';

export type Analysis = {
  type: ProductType;
  ingredientsText: string | null;
  ingredients: ParsedIngredient[];
  score: ScoreResult;
  usedCorrection: boolean; // true = użyto składu poprawionego przez użytkownika
  userNutriments: boolean; // true = wartości odżywcze wpisane przez użytkownika
};

// Wartości odżywcze: z bazy, a brakujące – wpisane przez użytkownika.
export function mergeNutriments(fromDb: Nutriments | null, fromUser: Nutriments | null | undefined): Nutriments | null {
  if (!fromUser) return fromDb;
  if (!fromDb) return fromUser;
  const result = { ...fromDb };
  for (const key of Object.keys(result) as (keyof Nutriments)[]) {
    if (result[key] === null) result[key] = fromUser[key];
  }
  return result;
}

// Dodatki rozpoznane przez Open Food Facts, których nie znaleźliśmy w tekście składu
// (np. skład po angielsku albo z błędem) – dopisujemy je na końcu listy.
export function addDatabaseAdditives(ingredients: ParsedIngredient[], tags: string[] | undefined): ParsedIngredient[] {
  if (!tags || tags.length === 0) return ingredients;
  const dict = getDictionary('food');
  const found = new Set(ingredients.map((i) => i.entry).filter((e) => e !== null));
  const extra: ParsedIngredient[] = [];
  for (const tag of tags) {
    const entry = findEntry(tag, dict);
    if (entry && !found.has(entry)) {
      found.add(entry);
      extra.push({ text: entry.name, entry, fromDatabase: true });
    }
  }
  return [...ingredients, ...extra];
}

// Produkt z bazy. correctedText = skład poprawiony przez użytkownika (ma pierwszeństwo).
export function analyzeProduct(product: Product, correctedText?: string | null, userNutriments?: Nutriments | null): Analysis {
  const usedCorrection = !!correctedText;
  const text = correctedText || product.ingredientsText;
  let ingredients = text ? parseIngredients(text, getDictionary(product.type)) : [];
  if (product.type === 'food' && !usedCorrection) {
    ingredients = addDatabaseAdditives(ingredients, product.additiveTags);
  }
  const nutriments = product.type === 'food' ? mergeNutriments(product.nutriments, userNutriments) : null;
  return {
    type: product.type,
    ingredientsText: text,
    ingredients,
    score: scoreProduct({ type: product.type, ingredients, nutriments, novaGroup: product.novaGroup }),
    usedCorrection,
    userNutriments: !!userNutriments && nutriments !== product.nutriments,
  };
}

// Sam skład (ze zdjęcia albo wpisany ręcznie). Bez wartości odżywczych – ocena częściowa.
export function analyzeText(text: string, type: ProductType, nutriments?: Nutriments | null): Analysis {
  const ingredients = parseIngredients(text, getDictionary(type));
  return {
    type,
    ingredientsText: text,
    ingredients,
    score: scoreProduct({ type, ingredients, nutriments: type === 'food' ? nutriments : null }),
    usedCorrection: false,
    userNutriments: type === 'food' && !!nutriments,
  };
}
