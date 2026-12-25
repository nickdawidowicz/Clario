// Zapisywanie i czytanie danych z lokalnej bazy (historia, poprawki, ustawienia, cache).

import type { Db } from './db';
import type { Nutriments, Product, ProductType } from './sources';

export type Scan = {
  uid: string;
  created_at: string; // data ISO, np. "2026-12-25T10:00:00.000Z"
  code: string | null; // null = skład ze zdjęcia / wpisany ręcznie
  name: string | null;
  type: ProductType;
  score: number | null; // null = „za mało danych”
  product_json: string | null; // produkt z bazy (żeby wynik działał bez internetu)
  ingredients_text: string | null; // skład użyty do oceny
};

// Losowy identyfikator, np. "k3x9...". Wystarczy do odróżnienia skanów.
export function newUid(): string {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

// ---------- Historia ----------

export async function addScan(db: Db, scan: Omit<Scan, 'uid' | 'created_at'>): Promise<Scan> {
  const full: Scan = { uid: newUid(), created_at: new Date().toISOString(), ...scan };
  await insertScan(db, full);
  return full;
}

export async function insertScan(db: Db, s: Scan): Promise<void> {
  await db.runAsync(
    `INSERT OR IGNORE INTO scans (uid, created_at, code, name, type, score, product_json, ingredients_text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [s.uid, s.created_at, s.code, s.name, s.type, s.score, s.product_json, s.ingredients_text],
  );
}

// Aktualizuje istniejący wpis (np. po poprawieniu składu) zamiast dodawać nowy.
export async function updateScan(
  db: Db,
  uid: string,
  fields: Partial<Pick<Scan, 'name' | 'type' | 'score' | 'product_json' | 'ingredients_text'>>,
): Promise<void> {
  const keys = (['name', 'type', 'score', 'product_json', 'ingredients_text'] as const).filter((k) => k in fields);
  if (keys.length === 0) return;
  await db.runAsync(`UPDATE scans SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE uid = ?`, [
    ...keys.map((k) => fields[k] ?? null),
    uid,
  ]);
}

export async function listScans(db: Db): Promise<Scan[]> {
  return db.getAllAsync<Scan>('SELECT * FROM scans ORDER BY created_at DESC, uid DESC');
}

export async function getScan(db: Db, uid: string): Promise<Scan | null> {
  return db.getFirstAsync<Scan>('SELECT * FROM scans WHERE uid = ?', [uid]);
}

export async function deleteScan(db: Db, uid: string): Promise<void> {
  await db.runAsync('DELETE FROM scans WHERE uid = ?', [uid]);
  await db.runAsync('DELETE FROM settings WHERE key = ?', [nutrimentsKey({ uid })]);
}

export async function clearHistory(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM scans');
  await db.runAsync("DELETE FROM settings WHERE key LIKE 'nutriments:scan:%'");
}

// ---------- Poprawione składy ----------

export type Correction = { code: string; type: ProductType; text: string; updated_at: string };

export async function getCorrection(db: Db, code: string): Promise<Correction | null> {
  return db.getFirstAsync<Correction>('SELECT * FROM corrections WHERE code = ?', [code]);
}

export async function saveCorrection(db: Db, code: string, type: ProductType, text: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO corrections (code, type, text, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET type = excluded.type, text = excluded.text, updated_at = excluded.updated_at`,
    [code, type, text, new Date().toISOString()],
  );
}

export async function listCorrections(db: Db): Promise<Correction[]> {
  return db.getAllAsync<Correction>('SELECT * FROM corrections ORDER BY code');
}

// ---------- Ustawienia ----------

export async function getSetting(db: Db, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: Db, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function listSettings(db: Db): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ---------- Wartości odżywcze wpisane przez użytkownika ----------
// Trzymamy je w ustawieniach (więc trafiają też do eksportu):
// "nutriments:<kod>" dla produktu z kodem, "nutriments:scan:<uid>" dla składu bez kodu.

export function nutrimentsKey(where: { code?: string | null; uid?: string }): string {
  return where.code ? `nutriments:${where.code}` : `nutriments:scan:${where.uid}`;
}

const NUTRIMENT_KEYS = ['sugars', 'salt', 'saturatedFat', 'fiber', 'proteins', 'energyKcal'] as const;

// Odczytuje zapisane wartości; błędny zapis -> null.
export function parseNutriments(json: string | null): Nutriments | null {
  if (!json) return null;
  try {
    const data = JSON.parse(json);
    const result = {} as Nutriments;
    for (const key of NUTRIMENT_KEYS) {
      const v = data?.[key];
      result[key] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
    }
    return NUTRIMENT_KEYS.some((k) => result[k] !== null) ? result : null;
  } catch {
    return null;
  }
}

export async function getUserNutriments(db: Db, where: { code?: string | null; uid?: string }): Promise<Nutriments | null> {
  return parseNutriments(await getSetting(db, nutrimentsKey(where)));
}

// null albo same puste wartości -> usuwa zapis.
export async function saveUserNutriments(
  db: Db,
  where: { code?: string | null; uid?: string },
  n: Nutriments | null,
): Promise<void> {
  const key = nutrimentsKey(where);
  if (!n || NUTRIMENT_KEYS.every((k) => n[k] === null)) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', [key]);
  } else {
    await setSetting(db, key, JSON.stringify(n));
  }
}

// ---------- Pamięć podręczna produktów ----------

export async function cacheProduct(db: Db, product: Product): Promise<void> {
  await db.runAsync(
    `INSERT INTO product_cache (code, product_json, fetched_at) VALUES (?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET product_json = excluded.product_json, fetched_at = excluded.fetched_at`,
    [product.code, JSON.stringify(product), new Date().toISOString()],
  );
}

export async function getCachedProduct(db: Db, code: string): Promise<{ product: Product; fetchedAt: string } | null> {
  const row = await db.getFirstAsync<{ product_json: string; fetched_at: string }>(
    'SELECT product_json, fetched_at FROM product_cache WHERE code = ?',
    [code],
  );
  if (!row) return null;
  try {
    return { product: JSON.parse(row.product_json) as Product, fetchedAt: row.fetched_at };
  } catch {
    return null; // uszkodzony wpis – traktujemy jak brak
  }
}
