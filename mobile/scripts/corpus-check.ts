// Duży test na prawdziwych produktach: przepuszcza zapisane odpowiedzi wyszukiwarki Open Food Facts /
// Open Beauty Facts przez kod aplikacji i wypisuje wszystko, co wygląda podejrzanie.
//
// Użycie: npm run corpus-check -- <katalog>
//   <katalog>/food*.json  – odpowiedzi /api/v2/search z Open Food Facts ({ products: [...] })
//   <katalog>/cosm*.json  – to samo z Open Beauty Facts
//   <katalog>/extra/*.json (opcjonalnie) – allergens_tags, traces_tags, nutriscore_grade do porównania
// Wynik: <katalog>/raport.txt i <katalog>/wiersze.json

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { analyzeProduct } from '../src/analyze';
import { detectAllergens, AllergenId } from '../src/allergens';
import { getDictionary, normalize } from '../src/ingredients';
import { BEAUTY_DB, FOOD_DB, parseProduct } from '../src/sources';

type Database = typeof FOOD_DB;

const dir = process.argv[2];
if (!dir) {
  console.error('Podaj katalog z plikami JSON.');
  process.exit(1);
}

// Tagi alergenów Open Food Facts -> nasze grupy.
const OFF_ALLERGEN: Record<string, AllergenId> = {
  'en:gluten': 'gluten', 'en:crustaceans': 'crustaceans', 'en:eggs': 'eggs', 'en:fish': 'fish',
  'en:peanuts': 'peanuts', 'en:soybeans': 'soy', 'en:milk': 'milk', 'en:nuts': 'nuts', 'en:celery': 'celery',
  'en:mustard': 'mustard', 'en:sesame-seeds': 'sesame', 'en:sulphur-dioxide-and-sulphites': 'sulphites',
  'en:lupin': 'lupin', 'en:molluscs': 'molluscs',
};

type Extra = { allergens_tags?: string[]; traces_tags?: string[]; nutriscore_grade?: string };
const extra = new Map<string, Extra>();
if (existsSync(join(dir, 'extra'))) {
  for (const f of readdirSync(join(dir, 'extra'))) {
    try {
      for (const p of JSON.parse(readFileSync(join(dir, 'extra', f), 'utf8')).products ?? []) extra.set(p.code, p);
    } catch {
      /* zły plik – pomijamy */
    }
  }
}

// Słowniki budujemy z góry, żeby czas budowy nie wyglądał jak wolna analiza pierwszego produktu.
getDictionary('food');
getDictionary('cosmetic');

const count = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
const top = (m: Map<string, number>, n: number) =>
  [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v}× ${k}`).join('\n');

const rows: any[] = [];
const errors: string[] = [];
const unknown = new Map<string, number>();
const unknownPl = new Map<string, number>();
const harmful = new Map<string, number>();
const fuzzy = new Map<string, number>();
const partialMatch = new Map<string, number>();
const odd: string[] = [];
const allergenMissed: string[] = [];
const allergenExtra = new Map<string, number>();
const scoreVsNutri: string[] = [];
const seen = new Set<string>();
let ingredientsTotal = 0;
let recognizedTotal = 0;
let plProducts = 0;
let noText = 0;

function run(db: Database, raw: any) {
  if (!raw?.code || seen.has(raw.code + db.type)) return;
  seen.add(raw.code + db.type);
  try {
    const product = parseProduct(db, raw.code, { product: raw });
    if (!product.ingredientsText) {
      noText++;
      return;
    }
    const isPl = !!(raw.ingredients_text_pl && String(raw.ingredients_text_pl).trim());
    if (isPl) plProducts++;
    const t0 = Date.now();
    const a = analyzeProduct(product, null, null);
    const allergens = detectAllergens(a.ingredientsText);
    const ms = Date.now() - t0;
    if (ms > 300) errors.push(`wolno ${ms} ms: ${raw.code}`);

    for (const i of a.ingredients) {
      ingredientsTotal++;
      if (i.entry) recognizedTotal++;
      const t = i.text;
      if (!i.entry) {
        count(unknown, t.toLowerCase());
        if (isPl) count(unknownPl, t.toLowerCase());
      } else {
        if (i.fuzzy) count(fuzzy, `${t} → ${i.entry.name}`);
        const n = normalize(t);
        const exact = [i.entry.name, ...i.entry.aliases].some((x) => normalize(x) === n);
        if (!exact && !i.fromDatabase) count(partialMatch, `${t} → ${i.entry.name}${i.entry.level ? ` [${i.entry.level}]` : ''}`);
        if (i.entry.level === 'avoid' || i.entry.level === 'limit') count(harmful, `${t} → ${i.entry.name} [${i.entry.level}]`);
      }
      if (
        t.length > 70 ||
        /^[\d\s.,%/]+$/.test(t) ||
        /^(i|oraz|and|lub|or|w|z|ze|na|do|et|und)$/i.test(t) ||
        /[()[\]{}]/.test(t) ||
        /\d+\s*(g|mg|kg|ml|l)\b/i.test(t) ||
        /:/.test(t) ||
        t.length <= 2
      ) {
        odd.push(`${raw.code}: «${t}»`);
      }
    }

    // Porównanie alergenów z Open Food Facts (tylko jedzenie z polskim składem – tekst, który widzimy).
    const ex = extra.get(raw.code);
    if (ex && db.type === 'food' && isPl) {
      const ours = new Set(allergens.map((h) => h.id));
      const offMain = new Set((ex.allergens_tags ?? []).map((t) => OFF_ALLERGEN[t]).filter(Boolean));
      for (const id of offMain) if (!ours.has(id)) allergenMissed.push(`${raw.code} ${product.name}: brak „${id}” | ${a.ingredientsText!.slice(0, 160)}`);
      const offAll = new Set([...offMain, ...(ex.traces_tags ?? []).map((t) => OFF_ALLERGEN[t]).filter(Boolean)]);
      for (const h of allergens) if (!offAll.has(h.id)) count(allergenExtra, `${h.id}: ${h.words.join('/')}`);
    }

    const s = a.score;
    if (ex?.nutriscore_grade && s.status === 'scored' && !s.partial) {
      const g = ex.nutriscore_grade;
      if ((g === 'a' && s.score < 45) || (g === 'e' && s.score >= 75)) {
        scoreVsNutri.push(`${raw.code} ${product.name}: Nutri-Score ${g.toUpperCase()}, nasza ${s.score} | ${s.items.map((i) => `${i.label} ${i.points}`).join(', ')}`);
      }
    }
    rows.push({
      code: raw.code,
      name: product.name,
      type: product.type,
      pl: isPl,
      score: s.status === 'scored' ? `${s.score}${s.partial ? 'p' : ''}` : s.status,
      n: a.ingredients.length,
      known: a.ingredients.filter((i) => i.entry).length,
      allergens: allergens.map((h) => h.id + (h.tracesOnly ? '?' : '')),
    });
  } catch (e: any) {
    errors.push(`WYJĄTEK ${raw.code}: ${e?.stack ?? e}`);
  }
}

for (const f of readdirSync(dir).sort()) {
  if (!f.endsWith('.json') || f === 'wiersze.json') continue;
  const db = f.startsWith('cosm') ? BEAUTY_DB : f.startsWith('food') ? FOOD_DB : null;
  if (!db) continue;
  try {
    for (const p of JSON.parse(readFileSync(join(dir, f), 'utf8')).products ?? []) run(db, p);
  } catch (e: any) {
    errors.push(`plik ${f}: ${e?.message}`);
  }
}

const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) : '0') + '%';
let out = `Produkty przeanalizowane: ${rows.length} (bez składu: ${noText}, z polskim składem: ${plProducts})\n`;
out += `Składniki: ${ingredientsTotal}, rozpoznane: ${recognizedTotal} (${pct(recognizedTotal, ingredientsTotal)})\n`;
for (const [label, f] of [
  ['jedzenie PL', (r: any) => r.type === 'food' && r.pl],
  ['jedzenie inne języki', (r: any) => r.type === 'food' && !r.pl],
  ['kosmetyki', (r: any) => r.type === 'cosmetic'],
] as const) {
  const r = rows.filter(f);
  const n = r.reduce((s, x) => s + x.n, 0);
  const k = r.reduce((s, x) => s + x.known, 0);
  out += `  ${label}: ${r.length} produktów, ${pct(k, n)} składników rozpoznanych\n`;
}
const statuses = new Map<string, number>();
for (const r of rows) count(statuses, r.score === 'insufficient' ? 'za mało danych' : r.score.endsWith('p') ? 'częściowa' : 'pełna');
out += `Oceny: ${[...statuses.entries()].map(([k, v]) => `${k} ${v}`).join(', ')}\n`;
out += `\n== Błędy (${errors.length}) ==\n${errors.join('\n')}\n`;
out += `\n== Alergeny: OFF ma, my nie (${allergenMissed.length}) ==\n${allergenMissed.join('\n')}\n`;
out += `\n== Alergeny: my mamy, OFF nie (najczęstsze) ==\n${top(allergenExtra, 40)}\n`;
out += `\n== Ocena a Nutri-Score (${scoreVsNutri.length}) ==\n${scoreVsNutri.join('\n')}\n`;
out += `\n== Szkodliwe (limit/avoid) – co dopasowano ==\n${top(harmful, 150)}\n`;
out += `\n== Literówki (fuzzy) ==\n${top(fuzzy, 150)}\n`;
out += `\n== Dopasowania fragmentem ==\n${top(partialMatch, 250)}\n`;
out += `\n== Najczęstsze nieznane w polskich składach ==\n${top(unknownPl, 200)}\n`;
out += `\n== Najczęstsze nieznane (wszystkie) ==\n${top(unknown, 100)}\n`;
out += `\n== Dziwne fragmenty (${odd.length}) ==\n${odd.slice(0, 300).join('\n')}\n`;
writeFileSync(join(dir, 'raport.txt'), out);
writeFileSync(join(dir, 'wiersze.json'), JSON.stringify(rows, null, 1));
console.log(out.split('\n== Szkodliwe')[0]);
