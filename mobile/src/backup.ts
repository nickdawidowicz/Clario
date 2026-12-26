// Eksport i import danych do jednego pliku JSON.
// Plik zawiera: historię skanów, poprawione składy i ustawienia (bez pamięci podręcznej).

import type { Db } from './db';
import { SCORE_RULES_SETTING } from './rescore';
import {
  Correction,
  insertScan,
  listCorrections,
  listScans,
  listSettings,
  Scan,
} from './storage';

export const EXPORT_FORMAT = 'clario-export';
export const EXPORT_VERSION = 1;

export type ExportFile = {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  scans: Scan[];
  corrections: Correction[];
  settings: Record<string, string>;
};

export async function exportData(db: Db): Promise<ExportFile> {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    scans: await listScans(db),
    corrections: await listCorrections(db),
    settings: await listSettings(db),
  };
}

// ---------- Sprawdzanie pliku przed importem ----------

export type ValidationResult = { ok: true; data: ExportFile } | { ok: false; error: string };

const isText = (v: unknown) => typeof v === 'string';
const isTextOrNull = (v: unknown) => v === null || typeof v === 'string';
const isType = (v: unknown) => v === 'food' || v === 'cosmetic';

function validScan(s: any): boolean {
  return (
    s && isText(s.uid) && s.uid !== '' && isText(s.created_at) && isType(s.type) &&
    isTextOrNull(s.code) && isTextOrNull(s.name) &&
    (s.score === null || (typeof s.score === 'number' && s.score >= 0 && s.score <= 100)) &&
    isTextOrNull(s.product_json) && isTextOrNull(s.ingredients_text)
  );
}

function validCorrection(c: any): boolean {
  return c && isText(c.code) && isType(c.type) && isText(c.text) && isText(c.updated_at);
}

// Sprawdza tekst pliku. Nic nie zapisuje.
export function validateImport(fileText: string): ValidationResult {
  let data: any;
  try {
    data = JSON.parse(fileText);
  } catch {
    return { ok: false, error: 'To nie jest poprawny plik JSON.' };
  }
  if (!data || data.format !== EXPORT_FORMAT) {
    return { ok: false, error: 'To nie jest plik eksportu z aplikacji Clario.' };
  }
  if (typeof data.version !== 'number' || data.version > EXPORT_VERSION) {
    return { ok: false, error: 'Plik pochodzi z nowszej wersji aplikacji. Zaktualizuj aplikację.' };
  }
  if (!Array.isArray(data.scans) || !Array.isArray(data.corrections) || typeof data.settings !== 'object' || data.settings === null) {
    return { ok: false, error: 'W pliku brakuje części danych.' };
  }
  const badScan = data.scans.findIndex((s: unknown) => !validScan(s));
  if (badScan >= 0) return { ok: false, error: `Uszkodzony wpis historii nr ${badScan + 1}.` };
  const badCorr = data.corrections.findIndex((c: unknown) => !validCorrection(c));
  if (badCorr >= 0) return { ok: false, error: `Uszkodzony poprawiony skład nr ${badCorr + 1}.` };
  if (Object.values(data.settings).some((v) => typeof v !== 'string')) {
    return { ok: false, error: 'Uszkodzone ustawienia.' };
  }
  return { ok: true, data: data as ExportFile };
}

// ---------- Import ----------

export type ImportMode = 'merge' | 'replace';
export type ImportSummary = { scansAdded: number; correctionsSaved: number };

// Wczytuje dane w jednej transakcji: przy jakimkolwiek błędzie baza zostaje bez zmian.
// merge   – dodaje brakujące skany (po uid, bez duplikatów); poprawka nowsza wygrywa;
//           ustawienia z pliku tylko tam, gdzie lokalnie ich nie ma.
// replace – kasuje historię, poprawki i ustawienia, potem wczytuje plik.
export async function importData(db: Db, data: ExportFile, mode: ImportMode): Promise<ImportSummary> {
  const summary: ImportSummary = { scansAdded: 0, correctionsSaved: 0 };

  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      await db.runAsync('DELETE FROM scans');
      await db.runAsync('DELETE FROM corrections');
      await db.runAsync('DELETE FROM settings');
    }

    const before = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM scans');
    for (const scan of data.scans) {
      await insertScan(db, scan); // INSERT OR IGNORE: ten sam uid nie doda się drugi raz
    }
    const after = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM scans');
    summary.scansAdded = (after?.n ?? 0) - (before?.n ?? 0);

    for (const c of data.corrections) {
      await db.runAsync(
        `INSERT INTO corrections (code, type, text, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET type = excluded.type, text = excluded.text, updated_at = excluded.updated_at
         WHERE excluded.updated_at > corrections.updated_at`,
        [c.code, c.type, c.text, c.updated_at],
      );
      summary.correctionsSaved++;
    }

    for (const [key, value] of Object.entries(data.settings)) {
      await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [key, value]);
    }
    // Zaimportowane wpisy mogą mieć oceny ze starszej wersji – historia przeliczy je przy następnym otwarciu.
    await db.runAsync('DELETE FROM settings WHERE key = ?', [SCORE_RULES_SETTING]);
  });

  return summary;
}
