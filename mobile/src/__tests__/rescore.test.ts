/** @jest-environment node */
// Test: po zmianie zasad oceny historia przelicza stare oceny (raz na wersję zasad).

import { DatabaseSync } from 'node:sqlite';
import { importData, validateImport, exportData } from '../backup';
import { Db, migrate } from '../db';
import { rescoreHistory, SCORE_RULES_SETTING, SCORE_RULES_VERSION } from '../rescore';
import type { Product } from '../sources';
import { addScan, getSetting, listScans } from '../storage';

async function freshDb(): Promise<Db> {
  const sql = new DatabaseSync(':memory:');
  const db: Db = {
    execAsync: async (q) => {
      sql.exec(q);
    },
    runAsync: async (q, params = []) => sql.prepare(q).run(...params),
    getAllAsync: async <T,>(q: string, params: (string | number | null)[] = []) => sql.prepare(q).all(...params) as T[],
    getFirstAsync: async <T,>(q: string, params: (string | number | null)[] = []) =>
      (sql.prepare(q).get(...params) as T | undefined) ?? null,
    withTransactionAsync: async (task) => {
      sql.exec('BEGIN');
      try {
        await task();
        sql.exec('COMMIT');
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
  };
  await migrate(db);
  return db;
}

const sugar: Product = {
  code: '5907069000017',
  name: 'Cukier biały',
  brand: null,
  type: 'food',
  ingredientsText: 'cukier',
  additiveTags: [],
  nutriments: { sugars: 100, salt: 0, saturatedFat: 0, fiber: 0, proteins: 0, energyKcal: 400 },
  novaGroup: 2,
  imageUrl: null,
  source: { name: 'Open Food Facts', productUrl: 'https://world.openfoodfacts.org/product/5907069000017', license: 'ODbL', licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/' },
};

test('stara ocena w historii jest przeliczana raz', async () => {
  const db = await freshDb();
  // Wersja 1.1.4 dawała czystemu cukrowi 80.
  await addScan(db, { code: sugar.code, name: sugar.name, type: 'food', score: 80, product_json: JSON.stringify(sugar), ingredients_text: 'cukier' });
  await addScan(db, { code: null, name: null, type: 'cosmetic', score: 1, product_json: null, ingredients_text: 'Aqua, Parfum' });
  await addScan(db, { code: '1', name: 'zepsuty', type: 'food', score: 50, product_json: '{zły json', ingredients_text: null });

  expect(await rescoreHistory(db)).toBe(true);
  const byName = Object.fromEntries((await listScans(db)).map((s) => [s.name ?? 'kosmetyk', s.score]));
  expect(byName['Cukier biały']).toBe(65);
  expect(byName.kosmetyk).toBe(100);
  expect(byName.zepsuty).toBe(50); // uszkodzony wpis zostaje bez zmian
  expect(await getSetting(db, SCORE_RULES_SETTING)).toBe(SCORE_RULES_VERSION);

  // Drugi raz nic nie robi.
  expect(await rescoreHistory(db)).toBe(false);
});

test('import starszej kopii zapasowej wymusza ponowne przeliczenie', async () => {
  const db = await freshDb();
  await rescoreHistory(db);
  const file = validateImport(JSON.stringify(await exportData(db)));
  if (!file.ok) throw new Error(file.error);
  await importData(db, file.data, 'merge');
  expect(await getSetting(db, SCORE_RULES_SETTING)).toBeNull();
});
