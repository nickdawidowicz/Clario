// Testy dużego słownika (CosIng + dodatki EFSA), wycinania składu ze zdjęcia i literówek OCR.

import { addDatabaseAdditives, analyzeProduct, analyzeText } from '../analyze';
import { buildDictionary, cosmeticLevel, editDistance, getDictionary, IngredientEntry, matchIngredient } from '../ingredients';
import { extractIngredientsSection, parseIngredients, splitIngredients } from '../parser';
import { parseNutriments } from '../storage';
import { parseProduct, FOOD_DB, Product } from '../sources';

describe('wycinanie składu z tekstu całej etykiety (OCR)', () => {
  test('„Składniki:” w środku tekstu i koniec na „Wartość odżywcza”', () => {
    const ocr =
      'CIASTKA OWSIANE 200 g Składniki: płatki owsiane 40%, cukier, olej rzepakowy, sól. ' +
      'Wartość odżywcza w 100 g: energia 450 kcal';
    expect(extractIngredientsSection(ocr)).toBe('płatki owsiane 40%, cukier, olej rzepakowy, sól.');
  });

  test('błąd OCR „Sktadniki” i koniec na „Przechowywać”', () => {
    expect(extractIngredientsSection('Sktadniki: woda, cukier. Przechowywać w suchym miejscu')).toBe('woda, cukier.');
  });

  test('etykieta wielojęzyczna: bierze polski skład, kończy na innym języku', () => {
    const ocr = 'EN: Ingredients: sugar, cocoa. PL: Składniki: cukier, kakao. DE: Zutaten: Zucker, Kakao.';
    expect(extractIngredientsSection(ocr)).toBe('cukier, kakao.');
  });

  test('bez słowa „Składniki” – cały tekst', () => {
    expect(extractIngredientsSection('Aqua, Glycerin, Parfum')).toBe('Aqua, Glycerin, Parfum');
  });

  test('kropka ze spacją dzieli składniki, ale nie liczby', () => {
    expect(splitIngredients('kakao 2.5%. Emulgator: lecytyny')).toEqual(['kakao', 'lecytyny']);
  });
});

describe('szukanie w słowniku', () => {
  const entry = (name: string, aliases: string[], level: IngredientEntry['level']): IngredientEntry => ({
    name, aliases, type: 'food', level, reason: 'wyjaśnienie testowe', source_url: 'https://example.org',
  });

  test('najdłuższy fragment nazwy wygrywa', () => {
    const dict = buildDictionary([entry('Olej', ['olej'], null), entry('Olej palmowy', ['olej palmowy'], 'limit')], 'food');
    expect(matchIngredient('olej palmowy częściowo utwardzony', dict)?.entry.name).toBe('Olej palmowy');
    expect(matchIngredient('olej rzepakowy', dict)?.entry.name).toBe('Olej');
  });

  test('literówka z OCR jest rozpoznana i oznaczona', () => {
    const dict = getDictionary('cosmetic');
    const m = matchIngredient('Phenoxyethan0l', dict);
    expect(m?.fuzzy).toBe(true);
    expect(m?.entry.name).toBe('Fenoksyetanol');
  });

  test('odległość edycyjna', () => {
    expect(editDistance('kot', 'kot', 1)).toBe(0);
    expect(editDistance('kot', 'kit', 1)).toBe(1);
    expect(editDistance('kot', 'pies', 1)).toBe(2); // przerwane po przekroczeniu
  });

  test('dwa źródła: wpis ręczny wygrywa, surowszy poziom i dodatkowe wyjaśnienie z EFSA', () => {
    const curated = entry('Benzoesan sodu', ['E211'], 'ok');
    const efsa = { ...entry('E211 Benzoesan sodu', ['E211', 'sodium benzoate'], 'limit'), reason: 'EFSA: ADI przekroczone' };
    const dict = buildDictionary([curated], 'food', [efsa]);
    const found = matchIngredient('sodium benzoate', dict)!.entry;
    expect(found.name).toBe('Benzoesan sodu');
    expect(found.level).toBe('limit');
    // surowsze źródło na pierwszym miejscu, nasze wyjaśnienie w „extra”
    expect(found.reason).toBe('EFSA: ADI przekroczone');
    expect(found.extra?.[0].reason).toBe('wyjaśnienie testowe');
  });
});

describe('poziomy z załączników CosIng', () => {
  test('mapowanie załączników', () => {
    expect(cosmeticLevel('').level).toBe('ok');
    // Sam zakaz z zał. II często dotyczy tylko konkretnej formy (np. wazelina nieoczyszczona).
    expect(cosmeticLevel('II/1373').level).toBe('note');
    expect(cosmeticLevel('II/1339 III/14').level).toBe('note');
    expect(cosmeticLevel('III/98 V/3').level).toBe('note');
    expect(cosmeticLevel('V/29').level).toBe('note');
    expect(cosmeticLevel('IV/63').level).toBe('ok');
    expect(cosmeticLevel('VI/27').level).toBe('ok');
    expect(cosmeticLevel('CMR1B').level).toBe('limit');
  });
});

describe('prawdziwe dane', () => {
  test('typowy szampon: prawie wszystko rozpoznane, jest ocena i wyjaśnienia', () => {
    const a = analyzeText(
      'Ingredients: Aqua (Water), Sodium Laureth Sulfate, Cocamidopropyl Betaine, Sodium Chloride, Glycerin, ' +
        'Parfum, Citric Acid, Sodium Benzoate, Methylisothiazolinone, Limonene, Linalool, CI 42090.',
      'cosmetic',
    );
    const unknown = a.ingredients.filter((i) => i.entry === null).map((i) => i.text);
    expect(unknown).toEqual([]);
    expect(a.score.status).toBe('scored');
    const mi = a.ingredients.find((i) => i.text === 'Methylisothiazolinone');
    expect(mi?.entry?.level).toBe('avoid');
    expect(mi?.entry?.reason.length).toBeGreaterThan(30);
    const sles = a.ingredients.find((i) => i.text === 'Sodium Laureth Sulfate');
    expect(sles?.entry?.function).toContain('myjący');
    expect(sles?.entry?.source_url).toMatch(/^https:\/\/ec\.europa\.eu\/growth\/tools-databases\/cosing\/details\/\d+$/);
  });

  test('dodatki E: nazwa, funkcja i ocena EFSA z linkiem DOI', () => {
    const dict = getDictionary('food');
    const e407 = matchIngredient('E 407', dict)!.entry;
    expect(e407.level).toBe('limit'); // EFSA 2018: przekroczenia ADI
    const urls = [e407.source_url, ...(e407.extra ?? []).map((x) => x.source_url)];
    expect(urls.some((u) => u?.startsWith('https://doi.org/10.2903/j.efsa.'))).toBe(true);
    const e471 = matchIngredient('E471', dict)!.entry;
    expect(e471.function).toContain('emulgator');
    expect(e471.level).toBeNull(); // bez oceny EFSA z poziomem ryzyka – „brak oceny”, nie „bezpieczny”
  });

  test('roślinny składnik spoza spisu: opis bez oceny', () => {
    const m = matchIngredient('Olea Europaea Fruit Oil', getDictionary('cosmetic'));
    expect(m?.entry.level).toBeNull();
    expect(m?.entry.function).toBe('olej roślinny');
    expect(matchIngredient('Zupełnie Nieznana Rzecz', getDictionary('cosmetic'))).toBeNull();
  });

  test('zwykłe składniki żywności są rozpoznane (bez oceny)', () => {
    const list = parseIngredients('mąka pszenna, płatki owsiane, woda', getDictionary('food'));
    expect(list.every((i) => i.entry !== null)).toBe(true);
  });

  test('zdjęcie jedzenia + wpisane wartości odżywcze = pełna ocena', () => {
    const n = { sugars: 30, salt: 0.2, saturatedFat: 2, fiber: null, proteins: null, energyKcal: null };
    const a = analyzeText('cukier, mąka pszenna, masło', 'food', n);
    expect(a.score.status).toBe('scored');
    if (a.score.status === 'scored') {
      expect(a.score.partial).toBe(false);
      expect(a.score.items.find((i) => i.label === 'Cukry')?.why).toContain('FSA');
      // cukier ze składu nie jest liczony drugi raz
      expect(a.score.items.find((i) => i.label === 'Cukier')).toBeUndefined();
    }
  });

  test('dodatki wykryte przez Open Food Facts są dopisane, bez powtórzeń', () => {
    const parsed = parseIngredients('sugar, E330', getDictionary('food'));
    const result = addDatabaseAdditives(parsed, ['E330', 'E471']);
    expect(result.filter((i) => i.fromDatabase).map((i) => i.entry?.name)).toEqual(['E471 Mono- i diglicerydy kwasów tłuszczowych']);
  });

  test('produkt z bazy po angielsku z dodatkami z Open Food Facts', () => {
    const product: Product = parseProduct(FOOD_DB, '12345678', {
      product: {
        ingredients_text_en: 'sugar, wheat flour, emulsifier',
        additives_tags: ['en:e322', 'en:e471', 'en:e1442'],
        nutriments: { sugars_100g: 40, salt_100g: 0.5, 'saturated-fat_100g': 8 },
      },
    });
    expect(product.ingredientsText).toBe('sugar, wheat flour, emulsifier');
    expect(product.additiveTags).toEqual(['E322', 'E471', 'E1442']);
    const a = analyzeProduct(product);
    expect(a.ingredients.filter((i) => i.fromDatabase).length).toBe(3);
  });

  test('budowa słownika i analiza są szybkie', () => {
    const start = Date.now();
    getDictionary('cosmetic');
    getDictionary('food');
    const text = Array.from({ length: 40 }, (_, i) => `Nieznany Skladnik ${i}`).join(', ');
    analyzeText(text, 'cosmetic');
    expect(Date.now() - start).toBeLessThan(5000);
  });
});

describe('wartości odżywcze wpisane przez użytkownika', () => {
  test('odczyt zapisu', () => {
    expect(parseNutriments('{"sugars":5,"salt":"x"}')).toEqual({
      sugars: 5, salt: null, saturatedFat: null, fiber: null, proteins: null, energyKcal: null,
    });
    expect(parseNutriments('{}')).toBeNull();
    expect(parseNutriments('zepsute')).toBeNull();
    expect(parseNutriments(null)).toBeNull();
  });
});

describe('poprawki 1.1.3', () => {
  const names = (text: string, type: 'food' | 'cosmetic' = 'food') =>
    analyzeText(text, type, null).ingredients.map((i) => i.entry?.name ?? null);

  test('tłuszcz utwardzony wygrywa z ogólnym „tłuszczem roślinnym”', () => {
    const [ing] = analyzeText('częściowo utwardzony tłuszcz roślinny', 'food', null).ingredients;
    expect(ing.entry?.level).toBe('avoid');
  });

  test('dopiski o pochodzeniu i ilości nie są składnikami', () => {
    expect(splitIngredients('lecytyna (z soi), mleko (z mleka), kakao minimum 50%')).not.toContain('z soi');
    const parsed = splitIngredients('mąka pszenna, lecytyna (z soi), minimum').map((i) => i.toLowerCase());
    expect(parsed).not.toContain('z soi');
    expect(parsed).not.toContain('minimum');
    expect(parsed).toContain('mąka pszenna');
  });

  test('nazwa botaniczna WIELKIMI literami jest rozpoznana', () => {
    expect(names('OLEA EUROPAEA FRUIT OIL', 'cosmetic')[0]).not.toBeNull();
  });

  test('popularne składniki jedzenia mają wpis', () => {
    for (const n of ['olej rzepakowy', 'oliwa z oliwek', 'jaja', 'błonnik', 'imbir']) {
      expect(names(n)[0]).not.toBeNull();
    }
  });
});

describe('poprawki z testu na prawdziwych produktach', () => {
  test('przecinek dziesiętny i „Produkt może zawierać”', () => {
    expect(splitIngredients('62% płatki owsiane, 25,5% rodzynki, sól. Produkt może zawierać orzechy.')).toEqual([
      'płatki owsiane',
      'rodzynki',
      'sól',
    ]);
  });

  test('dopiski „zawiera…” i o uprawie ekologicznej nie są składnikami', () => {
    expect(splitIngredients('woda, owies* 11%, sól. *Składniki pochodzące z upraw ekologicznych')).toEqual(['woda', 'owies', 'sól']);
    expect(splitIngredients('cukier, zawiera źródło fenyloalaniny')).toEqual(['cukier']);
  });

  test('witaminy jako kody, białka mleka, cyklaminiany', () => {
    const d = getDictionary('food');
    for (const t of ['B2', 'B12', 'D2', 'białka mleka', 'owies']) expect(matchIngredient(t, d)).not.toBeNull();
    expect(matchIngredient('cyklaminiany', d)?.entry.name).toMatch(/^E952/);
  });
});
