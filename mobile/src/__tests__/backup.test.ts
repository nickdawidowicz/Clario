/** @jest-environment node */
// Test: eksport -> czysta instalacja -> import (oraz łączenie, zastępowanie i błędy).
// Używamy prawdziwego SQLite wbudowanego w Node (node:sqlite), opakowanego jak expo-sqlite.

import { DatabaseSync } from 'node:sqlite';
import { exportData, importData, validateImport } from '../backup';
import { Db, migrate } from '../db';
import { addScan, getSetting, listCorrections, listScans, saveCorrection, setSetting } from '../storage';

// Nowa, pusta baza w pamięci = „czysta instalacja”.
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

// Telefon z przykładowymi danymi.
async function phoneWithData(): Promise<Db> {
  const db = await freshDb();
  await addScan(db, { code: '3017624010701', name: 'Nutella', type: 'food', score: 45, product_json: '{}', ingredients_text: 'cukier' });
  await addScan(db, { code: null, name: null, type: 'cosmetic', score: null, product_json: null, ingredients_text: 'Aqua, Parfum' });
  await saveCorrection(db, '5900017078731', 'cosmetic', 'Aqua, Alcohol Denat.');
  await setSetting(db, 'theme', 'light');
  return db;
}

test('eksport -> czysta instalacja -> import przywraca wszystko', async () => {
  const oldPhone = await phoneWithData();
  const file = JSON.stringify(await exportData(oldPhone));

  const newPhone = await freshDb();
  const check = validateImport(file);
  expect(check.ok).toBe(true);
  if (!check.ok) return;

  const summary = await importData(newPhone, check.data, 'merge');
  expect(summary.scansAdded).toBe(2);
  expect(await listScans(newPhone)).toEqual(await listScans(oldPhone));
  expect(await listCorrections(newPhone)).toEqual(await listCorrections(oldPhone));
  expect(await getSetting(newPhone, 'theme')).toBe('light');
});

test('plik ma format i numer wersji', async () => {
  const data = await exportData(await phoneWithData());
  expect(data.format).toBe('clario-export');
  expect(data.version).toBe(1);
});

test('ponowny import (połącz) nie tworzy duplikatów', async () => {
  const db = await phoneWithData();
  const data = await exportData(db);
  const summary = await importData(db, data, 'merge');
  expect(summary.scansAdded).toBe(0);
  expect(await listScans(db)).toHaveLength(2);
});

test('połącz: zachowuje lokalne dane i dodaje nowe', async () => {
  const a = await phoneWithData();
  const b = await freshDb();
  await addScan(b, { code: '12345678', name: 'Inny', type: 'food', score: 80, product_json: null, ingredients_text: null });
  await setSetting(b, 'theme', 'dark');

  await importData(b, await exportData(a), 'merge');
  expect(await listScans(b)).toHaveLength(3);
  expect(await getSetting(b, 'theme')).toBe('dark'); // lokalne ustawienie zostaje
});

test('zastąp: usuwa lokalne dane i wczytuje plik', async () => {
  const a = await phoneWithData();
  const b = await freshDb();
  await addScan(b, { code: '12345678', name: 'Inny', type: 'food', score: 80, product_json: null, ingredients_text: null });
  await setSetting(b, 'theme', 'dark');

  await importData(b, await exportData(a), 'replace');
  expect(await listScans(b)).toEqual(await listScans(a));
  expect(await getSetting(b, 'theme')).toBe('light');
});

test('błąd w trakcie importu nie niszczy danych', async () => {
  const db = await phoneWithData();
  const before = await listScans(db);
  const data = await exportData(db);

  // Baza, która „psuje się” przy drugim zapisie skanu (np. brak miejsca na telefonie).
  let inserts = 0;
  const failing: Db = {
    ...db,
    runAsync: async (q, params) => {
      if (q.includes('INTO scans') && ++inserts === 2) throw new Error('dysk pełny');
      return db.runAsync(q, params);
    },
  };

  await expect(importData(failing, data, 'replace')).rejects.toThrow('dysk pełny');
  expect(await listScans(db)).toEqual(before); // „zastąp” zostało cofnięte
});

describe('validateImport odrzuca złe pliki', () => {
  test.each([
    ['nie JSON', 'abc', 'poprawny plik JSON'],
    ['inny format', '{"format":"x"}', 'nie jest plik eksportu'],
    ['nowsza wersja', '{"format":"clario-export","version":99,"scans":[],"corrections":[],"settings":{}}', 'nowszej wersji'],
    ['brak historii', '{"format":"clario-export","version":1}', 'brakuje'],
    [
      'zły wpis',
      '{"format":"clario-export","version":1,"scans":[{"uid":"a"}],"corrections":[],"settings":{}}',
      'wpis historii nr 1',
    ],
  ])('%s', (_name, text, message) => {
    const r = validateImport(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(message);
  });
});
