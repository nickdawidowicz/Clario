// Sprawdzenie na żywo: pyta prawdziwe bazy o kilka kodów i wypisuje wynik.
// Uruchom: npm run live-check            (domyślne kody)
//      lub: npm run live-check -- 5900...  (własne kody)

import { lookupProduct } from '../src/sources';

// Przykłady: Nutella (jedzenie) i dwa kosmetyki z Open Beauty Facts.
const DEFAULT_CODES = ['3017624010701', '5900017078731', '5011321336032', '0000000000000'];

async function main() {
  const codes = process.argv.slice(2).length > 0 ? process.argv.slice(2) : DEFAULT_CODES;

  for (const code of codes) {
    const result = await lookupProduct(code);
    if (result.status === 'found') {
      const p = result.product;
      console.log(`${code}: ZNALEZIONO w ${p.source.name} (${p.type})`);
      console.log(`  nazwa: ${p.name ?? '—'}`);
      console.log(`  skład: ${p.ingredientsText ? p.ingredientsText.slice(0, 100) : 'BRAK – zaproponuj zdjęcie'}`);
      if (p.nutriments) {
        console.log(`  na 100 g: cukry ${p.nutriments.sugars}, sól ${p.nutriments.salt}, NOVA ${p.novaGroup}`);
      }
    } else if (result.status === 'error') {
      console.log(`${code}: BŁĄD – ${result.message}`);
    } else {
      console.log(`${code}: ${result.status}`);
    }
  }
}

main();
