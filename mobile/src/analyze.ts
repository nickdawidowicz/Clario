// Łączy wszystko: skład -> składniki -> ocena.

import { getDictionary } from './ingredients';
import { parseIngredients, ParsedIngredient } from './parser';
import { scoreProduct, ScoreResult } from './scoring';
import type { Product, ProductType } from './sources';

export type Analysis = {
  type: ProductType;
  ingredientsText: string | null;
  ingredients: ParsedIngredient[];
  score: ScoreResult;
  usedCorrection: boolean; // true = użyto składu poprawionego przez użytkownika
};

// Produkt z bazy. correctedText = skład poprawiony przez użytkownika (ma pierwszeństwo).
export function analyzeProduct(product: Product, correctedText?: string | null): Analysis {
  const usedCorrection = !!correctedText;
  const text = correctedText || product.ingredientsText;
  const ingredients = text ? parseIngredients(text, getDictionary(product.type)) : [];
  return {
    type: product.type,
    ingredientsText: text,
    ingredients,
    score: scoreProduct({
      type: product.type,
      ingredients,
      nutriments: product.nutriments,
      novaGroup: product.novaGroup,
    }),
    usedCorrection,
  };
}

// Sam skład (ze zdjęcia albo wpisany ręcznie) – zawsze ocena częściowa.
export function analyzeText(text: string, type: ProductType): Analysis {
  const ingredients = parseIngredients(text, getDictionary(type));
  return {
    type,
    ingredientsText: text,
    ingredients,
    score: scoreProduct({ type, ingredients }),
    usedCorrection: false,
  };
}
