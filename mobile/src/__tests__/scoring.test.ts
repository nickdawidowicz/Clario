// Testy oceny 0–100.

import { IngredientEntry } from '../ingredients';
import { ParsedIngredient } from '../parser';
import { colorFor, scoreProduct } from '../scoring';
import { Nutriments } from '../sources';

const entry = (name: string, level: 'ok' | 'limit' | 'avoid', type: 'food' | 'cosmetic' = 'food'): IngredientEntry => ({
  name, aliases: [name], type, level, reason: 'testowe wyjaśnienie', source_url: `https://example.org/${name}`, checked_date: '2026-12-24',
});

const known = (e: IngredientEntry): ParsedIngredient => ({ text: e.name, entry: e });
const unknown = (text: string): ParsedIngredient => ({ text, entry: null });

const nutr = (over: Partial<Nutriments> = {}): Nutriments => ({
  sugars: 1, salt: 0.1, saturatedFat: 0.5, fiber: null, proteins: null, energyKcal: null, ...over,
});

describe('jedzenie z wartościami odżywczymi', () => {
  test('zdrowy produkt bez zastrzeżeń = 100', () => {
    const r = scoreProduct({ type: 'food', ingredients: [], nutriments: nutr() });
    expect(r).toMatchObject({ status: 'scored', score: 100, partial: false });
  });

  test('Nutella: bardzo dużo cukru (−35) i tłuszczów nasyconych (−35), NOVA 4 (−15)', () => {
    const r = scoreProduct({
      type: 'food',
      ingredients: [],
      nutriments: nutr({ sugars: 56.3, salt: 0.1075, saturatedFat: 10.6, proteins: 6.3, energyKcal: 539 }),
      novaGroup: 4,
    });
    expect(r.status).toBe('scored');
    if (r.status !== 'scored') return;
    expect(r.score).toBe(15);
    expect(r.items.map((i) => [i.label, i.points])).toEqual([
      ['Cukry', -35],
      ['Tłuszcze nasycone', -35],
      ['Żywność ultraprzetworzona', -15],
    ]);
    // każda pozycja za wartości odżywcze ma źródło progów
    expect(r.items[0].sourceUrl).toContain('gov.uk');
  });

  test('czysty cukier, miód, sos sojowy nie są „dobrze” (próg „bardzo dużo”)', () => {
    const sugar = scoreProduct({ type: 'food', ingredients: [], nutriments: nutr({ sugars: 100 }) });
    expect(sugar).toMatchObject({ score: 65 });
    const soy = scoreProduct({
      type: 'food', ingredients: [], nutriments: nutr({ salt: 16, proteins: 8, energyKcal: 60 }),
    });
    expect(soy).toMatchObject({ score: 70 });
    // dokładnie 2× próg to jeszcze „dużo”, nie „bardzo dużo”
    expect(scoreProduct({ type: 'food', ingredients: [], nutriments: nutr({ salt: 3 }) })).toMatchObject({ score: 80 });
  });

  test('progi są ostre: dokładnie 5 g cukru to jeszcze nie „średnio”', () => {
    const r = scoreProduct({ type: 'food', ingredients: [], nutriments: nutr({ sugars: 5 }) });
    expect(r).toMatchObject({ score: 100 });
    const r2 = scoreProduct({ type: 'food', ingredients: [], nutriments: nutr({ sugars: 5.1 }) });
    expect(r2).toMatchObject({ score: 90 });
  });

  test('dodatki z poziomem limit/avoid odejmują punkty, ok nie', () => {
    const r = scoreProduct({
      type: 'food',
      ingredients: [known(entry('E211', 'limit')), known(entry('E330', 'ok')), known(entry('E171', 'avoid'))],
      nutriments: nutr(),
    });
    expect(r).toMatchObject({ score: 80 }); // 100 − 5 − 15
  });

  test('ten sam dodatek dwa razy liczy się raz', () => {
    const e = entry('E211', 'limit');
    const r = scoreProduct({ type: 'food', ingredients: [known(e), known(e)], nutriments: nutr() });
    expect(r).toMatchObject({ score: 95 });
  });

  test('błonnik i białko dodają punkty (najwyżej +10, nie ponad 100)', () => {
    const r = scoreProduct({
      type: 'food',
      ingredients: [],
      nutriments: nutr({ sugars: 10, fiber: 7, proteins: 25, energyKcal: 350 }), // białko 28,6% energii
    });
    if (r.status !== 'scored') throw new Error('powinno być ocenione');
    expect(r.items.map((i) => [i.label, i.points])).toEqual([
      ['Cukry', -10],
      ['Błonnik', 5],
      ['Białko', 5],
    ]);
    expect(r.score).toBe(100);
  });

  test('białko jako % energii: 6,3 g przy 539 kcal to za mało na plus', () => {
    const r = scoreProduct({ type: 'food', ingredients: [], nutriments: nutr({ proteins: 6.3, energyKcal: 539 }) });
    if (r.status !== 'scored') throw new Error();
    expect(r.items).toEqual([]);
  });

  test('ocena nie spada poniżej 0', () => {
    const many = Array.from({ length: 10 }, (_, i) => known(entry(`X${i}`, 'avoid')));
    const r = scoreProduct({
      type: 'food',
      ingredients: many,
      nutriments: nutr({ sugars: 50, salt: 5, saturatedFat: 20 }),
      novaGroup: 4,
    });
    expect(r).toMatchObject({ score: 0 });
  });
});

describe('ocena tylko ze składu (częściowa)', () => {
  test('kosmetyk: ocena częściowa ze składników', () => {
    const r = scoreProduct({
      type: 'cosmetic',
      ingredients: [known(entry('SLS', 'limit', 'cosmetic')), known(entry('Aqua', 'ok', 'cosmetic')), unknown('Parfum')],
    });
    expect(r).toMatchObject({ status: 'scored', score: 95, partial: true, knownCount: 2, totalCount: 3 });
  });

  test('za mało rozpoznanych składników -> „za mało danych”, nie 100', () => {
    const r = scoreProduct({
      type: 'cosmetic',
      ingredients: [known(entry('Aqua', 'ok', 'cosmetic')), unknown('a'), unknown('b'), unknown('c'), unknown('d')],
    });
    expect(r.status).toBe('insufficient');
    if (r.status === 'insufficient') expect(r.reason).toContain('1 z 5');
  });

  test('brak składu -> „za mało danych”', () => {
    expect(scoreProduct({ type: 'cosmetic', ingredients: [] }).status).toBe('insufficient');
  });

  test('jedzenie bez wartości odżywczych ocenia się częściowo ze składu', () => {
    const r = scoreProduct({
      type: 'food',
      ingredients: [known(entry('E211', 'limit'))],
      nutriments: nutr({ salt: null }),
    });
    expect(r).toMatchObject({ status: 'scored', partial: true, score: 95 });
  });

  test('suma kar za składniki ma limit (50)', () => {
    const many = Array.from({ length: 6 }, (_, i) => known(entry(`X${i}`, 'avoid', 'cosmetic')));
    const r = scoreProduct({ type: 'cosmetic', ingredients: many });
    expect(r).toMatchObject({ score: 50 });
  });
});

describe('kolory', () => {
  test('progi kolorów', () => {
    expect(colorFor(100).label).toBe('dobrze');
    expect(colorFor(75).label).toBe('dobrze');
    expect(colorFor(74).label).toBe('średnio');
    expect(colorFor(30).label).toBe('słabo');
    expect(colorFor(0).label).toBe('źle');
  });
});
