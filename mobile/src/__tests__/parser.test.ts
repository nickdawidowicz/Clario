// Testy podziału składu na składniki i szukania w słowniku.

import { buildDictionary, findEntry, IngredientEntry, normalize } from '../ingredients';
import { parseIngredients, splitIngredients } from '../parser';

// Mały słownik testowy (prawdziwe dane są w src/data/).
const entry = (name: string, aliases: string[], type: 'food' | 'cosmetic', level: 'ok' | 'limit' | 'avoid'): IngredientEntry => ({
  name, aliases, type, level, reason: 'testowe wyjaśnienie składnika', source_url: 'https://example.org', checked_date: '2026-12-24',
});

const ENTRIES = [
  entry('Benzoesan sodu', ['E211', 'sodium benzoate', 'benzoesan sodu'], 'food', 'limit'),
  entry('Kwas cytrynowy', ['E330', 'citric acid', 'kwas cytrynowy'], 'food', 'ok'),
  entry('Olej palmowy', ['palm oil', 'olej palmowy'], 'food', 'limit'),
  entry('Lecytyny', ['E322', 'lecytyna', 'lecytyny', 'lecytyny sojowe', 'lecithins'], 'food', 'ok'),
  entry('Sodium Laureth Sulfate', ['sodium laureth sulfate', 'SLES'], 'cosmetic', 'limit'),
  entry('Kwas cytrynowy (kosmetyk)', ['citric acid'], 'cosmetic', 'ok'),
];
const FOOD = buildDictionary(ENTRIES, 'food');
const COSMETIC = buildDictionary(ENTRIES, 'cosmetic');

describe('normalize', () => {
  test('ujednolica numery E, litery i polskie znaki', () => {
    expect(normalize('E 250')).toBe('e250');
    expect(normalize('e-330')).toBe('e330');
    expect(normalize('Kwas Cytrynowy')).toBe('kwas cytrynowy');
    expect(normalize('sól')).toBe('sol');
    expect(normalize('Łój')).toBe('loj');
  });
});

describe('splitIngredients', () => {
  test('prosty skład z przedrostkiem i procentami', () => {
    expect(splitIngredients('Składniki: cukier, olej palmowy 20%, orzechy laskowe 13 %.')).toEqual([
      'cukier',
      'olej palmowy',
      'orzechy laskowe',
    ]);
  });

  test('nawiasy: kategoria pominięta, środek osobno', () => {
    expect(splitIngredients('mąka, emulgator (lecytyny sojowe, E471), sól')).toEqual([
      'mąka',
      'lecytyny sojowe',
      'E471',
      'sól',
    ]);
  });

  test('nawiasy przy zwykłym składniku: zostaje i nazwa, i środek', () => {
    expect(splitIngredients('czekolada (cukier, kakao), mleko')).toEqual(['czekolada', 'cukier', 'kakao', 'mleko']);
  });

  test('dwukropek: kategoria pominięta', () => {
    expect(splitIngredients('konserwant: E211; barwniki: E102, E110')).toEqual(['E211', 'E102', 'E110']);
  });

  test('ucina „może zawierać” i łączy wyrazy przeniesione przez OCR', () => {
    expect(splitIngredients('woda, kon-\nserwant: benzoesan sodu. Może zawierać orzechy.')).toEqual([
      'woda',
      'benzoesan sodu',
    ]);
  });

  test('skład kosmetyku INCI', () => {
    expect(splitIngredients('Ingredients: Aqua, Sodium Laureth Sulfate, Parfum, CI 19140.')).toEqual([
      'Aqua',
      'Sodium Laureth Sulfate',
      'Parfum',
      'CI 19140',
    ]);
  });

  test('kilka nawiasów po nazwie: procent pominięty, środek rozbity', () => {
    expect(splitIngredients('makaron (91,7%) [mąka pszenna, sól, stabilizatory (trifosforany, guma guar)]; kurkuma')).toEqual([
      'makaron', 'mąka pszenna', 'sól', 'trifosforany', 'guma guar', 'kurkuma',
    ]);
    expect(splitIngredients('curry w proszku (9,2%) (kurkuma, anyż), pieprz')).toEqual(['curry w proszku', 'kurkuma', 'anyż', 'pieprz']);
  });

  test('kropka po nawiasie nie skleja środka', () => {
    expect(splitIngredients('cukier, kultury bakterii (Streptococcus thermophilus, Lactobacillus bulgaricus).')).toEqual([
      'cukier', 'kultury bakterii', 'Streptococcus thermophilus', 'Lactobacillus bulgaricus',
    ]);
  });

  test('„oleje roślinne (palmowy, rzepakowy)” i „mąka (pszenna)” – nazwa rodzaju dopisana', () => {
    expect(splitIngredients('oleje roślinne (palmowy, rzepakowe), mąka (pszenna, kukurydziana)')).toEqual([
      'oleje roślinne', 'olej palmowy', 'olej rzepakowy', 'mąka', 'mąka pszenna', 'mąka kukurydziana',
    ]);
    expect(splitIngredients('tłuszcze roślinne: palmowy nieutwardzony, shea')).toEqual(['tłuszcz palmowy nieutwardzony', 'shea']);
    // określona nazwa przed nawiasem zostaje bez zmian
    expect(splitIngredients('olej palmowy (rafinowany)')).toEqual(['olej palmowy', 'rafinowany']);
  });

  test('dopiski, które nie są składnikami', () => {
    expect(
      splitIngredients(
        'pomidory, cukier, bez dodatku konserwantów, 148 g pomidorów na 100 g ketchupu, czekolada (zawierają mleko), ' +
          'pochodzenie: Polska, masa kakaowa minimum 50%, tłuszcze w zmiennych proporcjach. Śladowe ilości orzechów.',
      ),
    ).toEqual(['pomidory', 'cukier', 'czekolada', 'masa kakaowa', 'tłuszcze']);
  });

  test('ostrzeżenie o barwnikach ucięte, numery E przed nim nie są dublowane', () => {
    expect(
      splitIngredients('cukier, barwniki: E 129, E 102, E 133. E 102, E 129: mogą mieć szkodliwy wpływ na aktywność i skupienie uwagi u dzieci.'),
    ).toEqual(['cukier', 'E 129', 'E 102', 'E 133']);
  });

  test('„substancja konserwująca (…)” i „w tym …”', () => {
    expect(splitIngredients('substancja konserwująca (azotyn sodu), przyprawy (w tym gorczyca)')).toEqual([
      'azotyn sodu', 'przyprawy', 'gorczyca',
    ]);
  });

  test('„może zawierać” po francusku i niemiecku też ucina', () => {
    expect(splitIngredients('sucre, cacao. Peut contenir des traces de soja')).toEqual(['sucre', 'cacao']);
  });

  test('pusty tekst -> pusta lista', () => {
    expect(splitIngredients('')).toEqual([]);
    expect(splitIngredients('Składniki:  ')).toEqual([]);
  });
});

describe('findEntry', () => {
  test('dopasowanie po numerze E w różnych zapisach', () => {
    expect(findEntry('E211', FOOD)?.name).toBe('Benzoesan sodu');
    expect(findEntry('e 211', FOOD)?.name).toBe('Benzoesan sodu');
    expect(findEntry('konserwant E-211', FOOD)?.name).toBe('Benzoesan sodu');
  });

  test('dopasowanie bez polskich znaków (błąd OCR)', () => {
    expect(findEntry('benzoesan sodu', FOOD)?.name).toBe('Benzoesan sodu');
    expect(findEntry('Olej Palmowy', FOOD)?.name).toBe('Olej palmowy');
  });

  test('myślnik jako separator, gdy słownik zna kawałki', () => {
    expect(parseIngredients('E330 - olej palmowy - E211', FOOD).map((i) => i.text)).toEqual(['E330', 'olej palmowy', 'E211']);
    // przeniesienie wyrazu („Potassium Hydro - xide”) zostaje jednym składnikiem
    expect(parseIngredients('Sodium Laure - th Sulfate', COSMETIC).map((i) => i.text)).toEqual(['Sodium Laure - th Sulfate']);
  });

  test('liczba mnoga i inny rodzaj bez oznaczenia literówki', () => {
    const m = parseIngredients('oleje palmowe', FOOD)[0];
    expect(m.entry?.name).toBe('Olej palmowy');
    expect(m.fuzzy).toBeUndefined();
  });

  test('nie dopasowuje kawałka słowa', () => {
    expect(findEntry('olejek palmowy', FOOD)).toBeNull();
  });

  test('nieznany składnik -> null (brak oceny)', () => {
    expect(findEntry('mąka pszenna', FOOD)).toBeNull();
  });

  test('słownik jedzenia i kosmetyków są osobne', () => {
    expect(findEntry('SLES', FOOD)).toBeNull();
    expect(findEntry('SLES', COSMETIC)?.name).toBe('Sodium Laureth Sulfate');
  });
});

describe('parseIngredients', () => {
  test('dzieli i ocenia', () => {
    const result = parseIngredients('cukier, olej palmowy, E330, mąka', FOOD);
    expect(result.map((r) => [r.text, r.entry?.name ?? null])).toEqual([
      ['cukier', null],
      ['olej palmowy', 'Olej palmowy'],
      ['E330', 'Kwas cytrynowy'],
      ['mąka', null],
    ]);
  });
});
