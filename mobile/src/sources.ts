// Pobieranie produktów z Open Food Facts (jedzenie) i Open Beauty Facts (kosmetyki).
// Do internetu wysyłamy TYLKO kod kreskowy produktu.

import { MIN_REQUEST_INTERVAL_MS, REQUEST_TIMEOUT_MS, USER_AGENT } from './config';

export type ProductType = 'food' | 'cosmetic';

// Wartości odżywcze na 100 g (null = baza nie podaje tej wartości).
export type Nutriments = {
  sugars: number | null;
  salt: number | null;
  saturatedFat: number | null;
  fiber: number | null;
  proteins: number | null;
  energyKcal: number | null; // kalorie na 100 g (potrzebne do udziału białka w energii)
};

// Informacja o źródle danych, którą pokazujemy w aplikacji.
export type DataSource = {
  name: string;
  productUrl: string;
  license: string;
  licenseUrl: string;
};

export type Product = {
  code: string;
  name: string | null;
  brand: string | null;
  type: ProductType;
  ingredientsText: string | null; // null = brak składu w bazie -> zaproponuj zdjęcie
  additiveTags?: string[]; // dodatki rozpoznane przez Open Food Facts, np. ["E330", "E471"]
  nutriments: Nutriments | null; // tylko dla jedzenia
  novaGroup: number | null; // 1–4, tylko dla jedzenia
  imageUrl: string | null;
  source: DataSource;
};

// Wynik wyszukiwania: albo produkt, albo powód, dlaczego go nie ma.
export type LookupResult =
  | { status: 'found'; product: Product }
  | { status: 'not_found' }
  | { status: 'invalid_code' }
  | { status: 'error'; message: string };

// Opis jednej bazy produktów.
type Database = {
  type: ProductType;
  name: string;
  host: string;
};

export const FOOD_DB: Database = {
  type: 'food',
  name: 'Open Food Facts',
  host: 'https://world.openfoodfacts.org',
};

export const BEAUTY_DB: Database = {
  type: 'cosmetic',
  name: 'Open Beauty Facts',
  host: 'https://world.openbeautyfacts.org',
};

// Pobieramy tylko potrzebne pola, żeby odpowiedź była mała.
const FIELDS = [
  'code',
  'product_name',
  'product_name_pl',
  'brands',
  'ingredients_text',
  'ingredients_text_pl',
  'ingredients_text_en',
  'additives_tags',
  'nutriments',
  'nova_group',
  'image_front_url',
].join(',');

const LICENSE = 'ODbL';
const LICENSE_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';

// Kod kreskowy: same cyfry, od 8 do 14 znaków (EAN-8, UPC, EAN-13, GTIN-14).
export function normalizeBarcode(raw: string): string | null {
  const code = raw.replace(/\s|-/g, '');
  if (!/^\d{8,14}$/.test(code)) {
    return null;
  }
  return code;
}

// ---------- Limit zapytań ----------

let lastRequestTime = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Czeka, aż minie MIN_REQUEST_INTERVAL_MS od poprzedniego zapytania.
async function waitForRateLimit(): Promise<void> {
  const waitMs = lastRequestTime + MIN_REQUEST_INTERVAL_MS - Date.now();
  if (waitMs > 0) {
    await sleep(waitMs);
  }
  // Zapamiętujemy FAKTYCZNY czas wysłania (nie planowany), żeby odstęp był zawsze zachowany.
  lastRequestTime = Date.now();
}

// Tylko dla testów: zeruje licznik limitu.
export function resetRateLimitForTests(): void {
  lastRequestTime = 0;
}

// ---------- Zamiana odpowiedzi bazy na nasz typ Product ----------

// Zamienia wartość z bazy na liczbę albo null.
function toNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// Zwraca niepusty tekst albo null.
function toText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  return text === '' ? null : text;
}

// ["en:e330", "en:e471"] -> ["E330", "E471"]
function additiveCodes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t): t is string => typeof t === 'string' && /^en:e\d{3,4}[a-z]*$/.test(t))
    .map((t) => 'E' + t.slice(4));
}

export function parseProduct(db: Database, code: string, data: any): Product {
  const p = data.product ?? {};
  const n = p.nutriments;

  let nutriments: Nutriments | null = null;
  if (db.type === 'food' && n) {
    nutriments = {
      sugars: toNumber(n.sugars_100g),
      salt: toNumber(n.salt_100g),
      saturatedFat: toNumber(n['saturated-fat_100g']),
      fiber: toNumber(n.fiber_100g),
      proteins: toNumber(n.proteins_100g),
      energyKcal: toNumber(n['energy-kcal_100g']),
    };
  }

  const nova = toNumber(p.nova_group);

  return {
    code,
    // Najpierw polska nazwa i skład, potem domyślne.
    name: toText(p.product_name_pl) ?? toText(p.product_name),
    brand: toText(p.brands),
    type: db.type,
    ingredientsText: toText(p.ingredients_text_pl) ?? toText(p.ingredients_text) ?? toText(p.ingredients_text_en),
    additiveTags: additiveCodes(p.additives_tags),
    nutriments,
    novaGroup: db.type === 'food' && nova !== null && nova >= 1 && nova <= 4 ? nova : null,
    imageUrl: toText(p.image_front_url),
    source: {
      name: db.name,
      productUrl: `${db.host}/product/${code}`,
      license: LICENSE,
      licenseUrl: LICENSE_URL,
    },
  };
}

// ---------- Zapytanie do jednej bazy ----------

// fetch jest parametrem, żeby w testach podstawić udawany serwer.
type FetchFn = typeof fetch;

export async function fetchFromDatabase(
  db: Database,
  code: string,
  fetchFn: FetchFn = fetch,
): Promise<LookupResult> {
  await waitForRateLimit();

  const url = `${db.host}/api/v2/product/${code}.json?fields=${FIELDS}`;

  // Przerywamy zapytanie, jeśli trwa za długo.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetchFn(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });

    // Baza zwraca 404, gdy nie zna produktu.
    if (response.status === 404) {
      return { status: 'not_found' };
    }
    if (response.status === 429) {
      return { status: 'error', message: `${db.name}: za dużo zapytań, spróbuj za chwilę.` };
    }
    if (!response.ok) {
      return { status: 'error', message: `${db.name}: błąd serwera (${response.status}).` };
    }

    const data = await response.json();
    // status 1 = produkt znaleziony, 0 = brak produktu.
    if (data.status !== 1 || !data.product) {
      return { status: 'not_found' };
    }
    return { status: 'found', product: parseProduct(db, code, data) };
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    return {
      status: 'error',
      message: aborted
        ? `${db.name}: serwer nie odpowiada.`
        : `${db.name}: brak połączenia z internetem.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Wyszukiwanie w obu bazach ----------

// Najpierw szukamy w bazie jedzenia, potem w bazie kosmetyków.
// Zapytania idą po kolei (nie równolegle), żeby nie obciążać serwerów.
export async function lookupProduct(rawCode: string, fetchFn: FetchFn = fetch): Promise<LookupResult> {
  const code = normalizeBarcode(rawCode);
  if (code === null) {
    return { status: 'invalid_code' };
  }

  const errors: string[] = [];
  for (const db of [FOOD_DB, BEAUTY_DB]) {
    const result = await fetchFromDatabase(db, code, fetchFn);
    if (result.status === 'found') {
      return result;
    }
    if (result.status === 'error') {
      errors.push(result.message);
    }
  }

  // Jeśli któraś baza nie odpowiedziała, nie mówimy „nie ma produktu” – mówimy o błędzie.
  if (errors.length > 0) {
    return { status: 'error', message: errors.join(' ') };
  }
  return { status: 'not_found' };
}
