// Po zmianie zasad oceny (nowa wersja aplikacji) przeliczamy oceny zapisane w historii,
// żeby lista nie pokazywała starych liczb. Robimy to raz na wersję zasad.

import { analyzeProduct, analyzeText } from './analyze';
import type { Db } from './db';
import type { Product } from './sources';
import { getSetting, getUserNutriments, listScans, setSetting, updateScan } from './storage';

// Zmień przy każdej zmianie progów lub słownika, która wpływa na oceny.
export const SCORE_RULES_VERSION = '1.1.5';
export const SCORE_RULES_SETTING = 'score_rules_version';

// Zwraca true, gdy coś się zmieniło (trzeba odświeżyć listę).
export async function rescoreHistory(db: Db): Promise<boolean> {
  if ((await getSetting(db, SCORE_RULES_SETTING)) === SCORE_RULES_VERSION) return false;
  let changed = false;
  for (const scan of await listScans(db)) {
    try {
      const product: Product | null = scan.product_json ? JSON.parse(scan.product_json) : null;
      const nutriments = await getUserNutriments(db, { code: scan.code, uid: scan.uid });
      // Tak samo jak przy otwieraniu wpisu z historii (ekran wyniku).
      const analysis = product
        ? analyzeProduct(product, scan.ingredients_text !== product.ingredientsText ? scan.ingredients_text : null, nutriments)
        : analyzeText(scan.ingredients_text ?? '', scan.type, nutriments);
      const score = analysis.score.status === 'scored' ? analysis.score.score : null;
      if (score !== scan.score) {
        await updateScan(db, scan.uid, { score });
        changed = true;
      }
    } catch {
      // Uszkodzony wpis – zostawiamy starą ocenę, przeliczy się po otwarciu.
    }
  }
  await setSetting(db, SCORE_RULES_SETTING, SCORE_RULES_VERSION);
  return changed;
}
