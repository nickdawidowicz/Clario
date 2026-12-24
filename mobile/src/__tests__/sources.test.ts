// Testy pobierania produktów. Nie łączymy się z internetem –
// podstawiamy udawany fetch, który zwraca przygotowane odpowiedzi.

import {
  lookupProduct,
  normalizeBarcode,
  parseProduct,
  resetRateLimitForTests,
  FOOD_DB,
  BEAUTY_DB,
} from '../sources';

// W testach krótki odstęp między zapytaniami, żeby testy były szybkie.
jest.mock('../config', () => ({
  USER_AGENT: 'Clario/test (test)',
  MIN_REQUEST_INTERVAL_MS: 50,
  REQUEST_TIMEOUT_MS: 1000,
}));

// Pomocnik: tworzy odpowiedź HTTP z danym kodem i JSON-em.
function reply(status: number, body: unknown) {
  return Promise.resolve({
    status,
    ok: status >= 200 && status < 300,
    json: () => Promise.resolve(body),
  } as Response);
}

// Przykładowe odpowiedzi baz (skrócone, na wzór prawdziwych).
const NUTELLA = {
  status: 1,
  product: {
    code: '3017624010701',
    product_name: 'Nutella',
    brands: 'Ferrero',
    ingredients_text: 'sugar, palm oil, hazelnuts',
    ingredients_text_pl: 'cukier, olej palmowy, orzechy laskowe',
    nova_group: 4,
    nutriments: {
      sugars_100g: 56.3,
      salt_100g: 0.1075,
      'saturated-fat_100g': 10.6,
      proteins_100g: 6.3,
      'energy-kcal_100g': 539,
    },
  },
};

const CREAM = {
  status: 1,
  product: {
    code: '4005808123456',
    product_name: 'Krem',
    ingredients_text: 'Aqua, Glycerin, Parfum',
  },
};

const NOT_FOUND = { status: 0, status_verbose: 'product not found' };

beforeEach(() => {
  resetRateLimitForTests();
});

describe('normalizeBarcode', () => {
  test('przyjmuje poprawne kody i usuwa spacje', () => {
    expect(normalizeBarcode('3017624010701')).toBe('3017624010701');
    expect(normalizeBarcode(' 3017 6240 10701 ')).toBe('3017624010701');
    expect(normalizeBarcode('12345678')).toBe('12345678');
  });

  test('odrzuca złe kody', () => {
    expect(normalizeBarcode('')).toBeNull();
    expect(normalizeBarcode('123')).toBeNull();
    expect(normalizeBarcode('abc12345678')).toBeNull();
    expect(normalizeBarcode('../../etc')).toBeNull();
  });
});

describe('parseProduct', () => {
  test('jedzenie: polski skład, wartości odżywcze, NOVA', () => {
    const p = parseProduct(FOOD_DB, '3017624010701', NUTELLA);
    expect(p.name).toBe('Nutella');
    expect(p.type).toBe('food');
    expect(p.ingredientsText).toBe('cukier, olej palmowy, orzechy laskowe');
    expect(p.novaGroup).toBe(4);
    expect(p.nutriments).toEqual({
      sugars: 56.3,
      salt: 0.1075,
      saturatedFat: 10.6,
      fiber: null, // brak w bazie -> null, a nie 0
      proteins: 6.3,
      energyKcal: 539,
    });
    expect(p.source.license).toBe('ODbL');
    expect(p.source.productUrl).toBe('https://world.openfoodfacts.org/product/3017624010701');
  });

  test('kosmetyk: bez wartości odżywczych', () => {
    const p = parseProduct(BEAUTY_DB, '4005808123456', CREAM);
    expect(p.type).toBe('cosmetic');
    expect(p.nutriments).toBeNull();
    expect(p.novaGroup).toBeNull();
    expect(p.source.name).toBe('Open Beauty Facts');
  });

  test('pusty skład to null (aplikacja zaproponuje zdjęcie)', () => {
    const p = parseProduct(FOOD_DB, '12345678', { status: 1, product: { ingredients_text: '  ' } });
    expect(p.ingredientsText).toBeNull();
    expect(p.name).toBeNull();
  });
});

describe('lookupProduct', () => {
  test('znajduje jedzenie w Open Food Facts i wysyła User-Agent', async () => {
    const fetchFn = jest.fn(() => reply(200, NUTELLA));
    const result = await lookupProduct('3017624010701', fetchFn as any);

    expect(result.status).toBe('found');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, options] = (fetchFn.mock.calls[0] as unknown) as [string, RequestInit];
    expect(url).toContain('world.openfoodfacts.org/api/v2/product/3017624010701.json');
    expect((options.headers as Record<string, string>)['User-Agent']).toBe('Clario/test (test)');
  });

  test('gdy nie ma w bazie jedzenia, szuka w kosmetykach', async () => {
    const fetchFn = jest.fn((url: string) =>
      url.includes('openfoodfacts') ? reply(404, NOT_FOUND) : reply(200, CREAM),
    );
    const result = await lookupProduct('4005808123456', fetchFn as any);

    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('found');
    if (result.status === 'found') {
      expect(result.product.type).toBe('cosmetic');
    }
  });

  test('brak w obu bazach -> not_found', async () => {
    const fetchFn = jest.fn(() => reply(404, NOT_FOUND));
    expect(await lookupProduct('12345678', fetchFn as any)).toEqual({ status: 'not_found' });
  });

  test('status 0 przy kodzie HTTP 200 też oznacza brak produktu', async () => {
    const fetchFn = jest.fn(() => reply(200, NOT_FOUND));
    expect(await lookupProduct('12345678', fetchFn as any)).toEqual({ status: 'not_found' });
  });

  test('zły kod -> nie łączy się z internetem', async () => {
    const fetchFn = jest.fn();
    expect(await lookupProduct('abc', fetchFn as any)).toEqual({ status: 'invalid_code' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test('brak internetu -> błąd, a nie „nie ma produktu”', async () => {
    const fetchFn = jest.fn(() => Promise.reject(new TypeError('Network request failed')));
    const result = await lookupProduct('12345678', fetchFn as any);
    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.message).toContain('brak połączenia');
    }
  });

  test('błąd jednej bazy i brak w drugiej -> błąd', async () => {
    const fetchFn = jest.fn((url: string) =>
      url.includes('openfoodfacts') ? reply(503, {}) : reply(404, NOT_FOUND),
    );
    const result = await lookupProduct('12345678', fetchFn as any);
    expect(result.status).toBe('error');
  });

  test('za dużo zapytań (429) -> czytelny komunikat', async () => {
    const fetchFn = jest.fn(() => reply(429, {}));
    const result = await lookupProduct('12345678', fetchFn as any);
    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.message).toContain('za dużo zapytań');
    }
  });

  test('przestrzega odstępu między zapytaniami', async () => {
    const times: number[] = [];
    const fetchFn = jest.fn(() => {
      times.push(Date.now());
      return reply(404, NOT_FOUND);
    });
    await lookupProduct('12345678', fetchFn as any); // 2 zapytania
    await lookupProduct('87654321', fetchFn as any); // kolejne 2

    expect(times).toHaveLength(4);
    for (let i = 1; i < times.length; i++) {
      // 50 ms z mocka konfiguracji; drobny zapas na niedokładność zegara
      expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(45);
    }
  });
});

// Prawdziwe zapytania do internetu są w osobnym skrypcie: npm run live-check
