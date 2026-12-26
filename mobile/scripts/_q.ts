import { getDictionary, matchIngredient } from '../src/ingredients';
const d = getDictionary('food');
for (const t of process.argv.slice(2).join(' ').split(',')) {
  const m = matchIngredient(t.trim(), d);
  console.log((m ? (m.fuzzy ? '~ ' : '  ') : '!! ') + t.trim() + ' => ' + (m ? `${m.entry.name} [${m.entry.level ?? '-'}] {${m.entry.function}}` : ''));
}
