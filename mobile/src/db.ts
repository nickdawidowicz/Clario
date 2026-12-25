// Lokalna baza SQLite na telefonie: historia, poprawione składy, ustawienia, pamięć podręczna.
// Nic stąd nie wychodzi do internetu.

// Najmniejszy zestaw funkcji bazy, z którego korzystamy.
// Pasuje do niego baza z expo-sqlite (na telefonie) i baza testowa (w Jest).
export type Db = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};

export const DB_NAME = 'clario.db';

// Numer wersji schematu bazy. Zwiększ, gdy dodajesz nową migrację poniżej.
const SCHEMA_VERSION = 1;

// Tworzy tabele (i w przyszłości aktualizuje je do nowszych wersji).
export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;

  if (current < 1) {
    await db.execAsync(`
      -- Historia skanów. uid to stały identyfikator (chroni przed duplikatami przy imporcie).
      CREATE TABLE IF NOT EXISTS scans (
        uid TEXT PRIMARY KEY NOT NULL,
        created_at TEXT NOT NULL,
        code TEXT,
        name TEXT,
        type TEXT NOT NULL,
        score INTEGER,
        product_json TEXT,
        ingredients_text TEXT
      );
      CREATE INDEX IF NOT EXISTS scans_created ON scans (created_at);

      -- Składy poprawione przez użytkownika (dla produktów z kodem).
      CREATE TABLE IF NOT EXISTS corrections (
        code TEXT PRIMARY KEY NOT NULL,
        type TEXT NOT NULL,
        text TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Ustawienia: klucz -> wartość (tekst).
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      -- Pamięć podręczna produktów z baz (do pracy bez internetu). Nie jest eksportowana.
      CREATE TABLE IF NOT EXISTS product_cache (
        code TEXT PRIMARY KEY NOT NULL,
        product_json TEXT NOT NULL,
        fetched_at TEXT NOT NULL
      );
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
