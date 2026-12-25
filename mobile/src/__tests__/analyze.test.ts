// Testy całości (skład -> ocena) na PRAWDZIWYM słowniku z src/data/.

import { analyzeProduct, analyzeText } from '../analyze';
import { CURATED_ENTRIES } from '../ingredients';
import type { Product } from '../sources';

const hasFood = CURATED_ENTRIES.some((e) => e.type === 'food');
const foodTest = hasFood ? test : test.skip;

foodTest('polski skład jedzenia: rozpoznaje dodatki z numerami E i nazwami', () => {
  const a = analyzeText('Składniki: cukier, olej palmowy, barwnik: E 102, konserwant: azotyn sodu, sól.', 'food');
  const names = a.ingredients.map((i) => i.entry?.name ?? null);
  // cukier, olej palmowy, E102, azotyn sodu i sól są w słowniku
  expect(names.filter((n) => n !== null).length).toBeGreaterThanOrEqual(4);
  expect(a.score.status).toBe('scored');
  if (a.score.status === 'scored') {
    expect(a.score.partial).toBe(true);
    expect(a.score.score).toBeLessThan(100);
  }
});

foodTest('produkt z bazy: pełna ocena z wartościami odżywczymi', () => {
  const product: Product = {
    code: '3017624010701',
    name: 'Nutella',
    brand: 'Ferrero',
    type: 'food',
    ingredientsText: 'sugar, palm oil, hazelnuts, skimmed milk powder, fat reduced cocoa, emulsifier, vanillin',
    nutriments: { sugars: 56.3, salt: 0.1075, saturatedFat: 10.6, fiber: null, proteins: 6.3, energyKcal: 539 },
    novaGroup: null,
    imageUrl: null,
    source: { name: 'Open Food Facts', productUrl: '', license: 'ODbL', licenseUrl: '' },
  };
  const a = analyzeProduct(product);
  expect(a.score.status).toBe('scored');
  if (a.score.status === 'scored') {
    expect(a.score.partial).toBe(false);
    expect(a.score.score).toBeLessThanOrEqual(60); // cukier i tłuszcze nasycone: −40
  }
});

test('poprawiony skład ma pierwszeństwo przed składem z bazy', () => {
  const product: Product = {
    code: '12345678', name: 'X', brand: null, type: 'cosmetic', ingredientsText: 'Aqua',
    nutriments: null, novaGroup: null, imageUrl: null,
    source: { name: 'Open Beauty Facts', productUrl: '', license: 'ODbL', licenseUrl: '' },
  };
  const a = analyzeProduct(product, 'Aqua, Parfum');
  expect(a.usedCorrection).toBe(true);
  expect(a.ingredients.map((i) => i.text)).toEqual(['Aqua', 'Parfum']);
});

test('skład bez składników -> za mało danych', () => {
  expect(analyzeText('   ', 'cosmetic').score.status).toBe('insufficient');
});
