// Ocena produktu 0–100 z listą, za co odjęto (i dodano) punkty.
// Wszystkie progi i punkty są w scoring-config.ts.

import { SCORING } from './scoring-config';
import type { Nutriments, ProductType } from './sources';
import type { ParsedIngredient } from './parser';

// Jedna pozycja w uzasadnieniu, np. „Cukry: dużo (56 g/100 g)  −20”.
export type ScoreItem = {
  label: string;
  detail: string;
  points: number; // ujemne = odjęte, dodatnie = dodane
  sourceUrl?: string;
  why?: string; // wyjaśnienie (pokazywane po dotknięciu)
};

export type ScoreResult =
  | {
      status: 'scored';
      score: number;
      color: string;
      colorLabel: string;
      partial: boolean; // true = ocena tylko na podstawie składników
      items: ScoreItem[];
      knownCount: number; // składniki z oceną
      recognizedCount: number; // składniki rozpoznane (z oceną albo bez)
      totalCount: number;
    }
  | {
      status: 'insufficient'; // „za mało danych”
      reason: string;
      knownCount: number;
      recognizedCount: number;
      totalCount: number;
    };

export type ScoreInput = {
  type: ProductType;
  ingredients: ParsedIngredient[]; // może być pusta, gdy brak składu
  nutriments?: Nutriments | null; // tylko jedzenie z bazy
  novaGroup?: number | null;
};

// Liczba do wyświetlenia: 56.3 -> "56,3"
function fmt(n: number): string {
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

export function colorFor(score: number): { color: string; label: string } {
  const found = SCORING.colors.find((c) => score >= c.min) ?? SCORING.colors[SCORING.colors.length - 1];
  return { color: found.color, label: found.label };
}

// Czy mamy wszystkie trzy podstawowe wartości odżywcze?
function hasNutrition(n: Nutriments | null | undefined): n is Nutriments {
  return !!n && n.sugars !== null && n.salt !== null && n.saturatedFat !== null;
}

function nutrientWhy(rule: { label: string; medium: number; high: number; veryHigh: number }): string {
  return (
    `${rule.label}: według brytyjskich wytycznych znakowania żywności (FSA) powyżej ${fmt(rule.medium)} g na 100 g ` +
    `to „średnio”, a powyżej ${fmt(rule.high)} g – „dużo”. Ponad ${fmt(rule.veryHigh)} g (dwa razy więcej) odejmujemy ` +
    'więcej punktów. Nadmiar zwiększa ryzyko chorób serca, nadciśnienia lub otyłości, dlatego warto wybierać ' +
    'produkty z mniejszą ilością.'
  );
}

// Punkty za cukier, sól i tłuszcze nasycone.
function nutrientItems(n: Nutriments): ScoreItem[] {
  const items: ScoreItem[] = [];
  const keys = ['sugars', 'salt', 'saturatedFat'] as const;
  for (const key of keys) {
    const rule = SCORING.nutrients[key];
    const value = n[key]!;
    if (value > rule.veryHigh) {
      items.push({
        label: rule.label,
        detail: `bardzo dużo: ${fmt(value)} g/100 g (ponad dwa razy więcej niż ${fmt(rule.high)} g)`,
        points: -rule.veryHighPoints,
        sourceUrl: SCORING.nutrientsSource,
        why: nutrientWhy(rule),
      });
    } else if (value > rule.high) {
      items.push({
        label: rule.label,
        detail: `dużo: ${fmt(value)} g/100 g (więcej niż ${fmt(rule.high)} g)`,
        points: -rule.highPoints,
        sourceUrl: SCORING.nutrientsSource,
        why: nutrientWhy(rule),
      });
    } else if (value > rule.medium) {
      items.push({
        label: rule.label,
        detail: `średnio: ${fmt(value)} g/100 g (więcej niż ${fmt(rule.medium)} g)`,
        points: -rule.mediumPoints,
        sourceUrl: SCORING.nutrientsSource,
        why: nutrientWhy(rule),
      });
    }
  }
  return items;
}

// Plusy za błonnik i białko (łącznie najwyżej SCORING.maxBonus).
function bonusItems(n: Nutriments): ScoreItem[] {
  const items: ScoreItem[] = [];

  const fiber = SCORING.fiber;
  if (n.fiber !== null && n.fiber >= fiber.some) {
    const high = n.fiber >= fiber.high;
    items.push({
      label: fiber.label,
      detail: `${high ? 'wysoka zawartość' : 'źródło błonnika'}: ${fmt(n.fiber)} g/100 g`,
      points: high ? fiber.highPoints : fiber.somePoints,
      sourceUrl: SCORING.bonusSource,
    });
  }

  const protein = SCORING.proteinEnergyShare;
  if (n.proteins !== null && n.energyKcal !== null && n.energyKcal > 0) {
    const share = ((n.proteins * 4) / n.energyKcal) * 100; // % energii z białka
    if (share >= protein.some) {
      const high = share >= protein.high;
      items.push({
        label: protein.label,
        detail: `${high ? 'wysoka zawartość' : 'źródło białka'}: ${fmt(share)}% energii`,
        points: high ? protein.highPoints : protein.somePoints,
        sourceUrl: SCORING.bonusSource,
      });
    }
  }

  // Przycinamy sumę plusów do maxBonus (ostatnią pozycję zmniejszamy).
  let total = 0;
  for (const item of items) {
    const allowed = Math.max(0, SCORING.maxBonus - total);
    item.points = Math.min(item.points, allowed);
    total += item.points;
  }
  return items.filter((item) => item.points > 0);
}

const LEVEL_DETAIL = { ok: 'bez zastrzeżeń', note: 'uwaga', limit: 'ograniczać', avoid: 'lepiej unikać' } as const;

// Punkty za składniki ze słownika (każdy wpis liczony raz).
function ingredientItems(ingredients: ParsedIngredient[], skipCovered = false): ScoreItem[] {
  const items: ScoreItem[] = [];
  const seen = new Set<string>();
  let total = 0;

  for (const { entry } of ingredients) {
    if (!entry || entry.level === null || seen.has(entry.name)) continue;
    if (skipCovered && (SCORING.coveredByNutrients as readonly string[]).includes(entry.name)) continue;
    seen.add(entry.name);
    const points = SCORING.ingredientPoints[entry.level];
    if (points === 0) continue;

    const allowed = Math.max(0, SCORING.maxIngredientPenalty - total);
    const used = Math.min(points, allowed);
    total += used;
    items.push({
      label: entry.name,
      detail: LEVEL_DETAIL[entry.level],
      points: -used,
      sourceUrl: entry.source_url ?? undefined,
      why: entry.reason,
    });
  }
  return items;
}

export function scoreProduct(input: ScoreInput): ScoreResult {
  const totalCount = input.ingredients.length;
  const knownCount = input.ingredients.filter((i) => i.entry !== null && i.entry.level !== null).length;
  const recognizedCount = input.ingredients.filter((i) => i.entry !== null).length;
  const counts = { knownCount, recognizedCount, totalCount };

  let items: ScoreItem[];
  let partial: boolean;

  if (input.type === 'food' && hasNutrition(input.nutriments)) {
    // Pełna ocena jedzenia: wartości odżywcze + NOVA + dodatki ze słownika.
    items = nutrientItems(input.nutriments);
    if (input.novaGroup === 4) {
      items.push({
        label: 'Żywność ultraprzetworzona',
        detail: 'grupa NOVA 4 (dane z Open Food Facts)',
        points: -SCORING.nova4Points,
        sourceUrl: SCORING.novaSource,
        why:
          'Open Food Facts zaliczył produkt do grupy 4 klasyfikacji NOVA: produkty ultraprzetworzone, robione ' +
          'głównie z przetworzonych składników i dodatków (np. aromatów, emulgatorów, słodzików).',
      });
    }
    items.push(...ingredientItems(input.ingredients, true));
    items.push(...bonusItems(input.nutriments));
    partial = false;
  } else {
    // Ocena tylko ze składu: kosmetyki, zdjęcie składu, jedzenie bez wartości odżywczych.
    if (totalCount < SCORING.minIngredients) {
      return { status: 'insufficient', reason: 'Brak składu – nie da się ocenić produktu.', ...counts };
    }
    if (knownCount / totalCount < SCORING.minKnownShare) {
      return {
        status: 'insufficient',
        reason:
          `Ocenę ma tylko ${knownCount} z ${totalCount} składników. To za mało, żeby uczciwie ocenić produkt.` +
          (input.type === 'food'
            ? ' Jedzenie oceniamy głównie po wartościach odżywczych – wpisz je (cukry, sól, tłuszcze nasycone z tabeli na opakowaniu), a dostaniesz pełną ocenę.'
            : ''),
        ...counts,
      };
    }
    items = ingredientItems(input.ingredients);
    partial = true;
  }

  const sum = items.reduce((acc, item) => acc + item.points, 0);
  const score = Math.max(0, Math.min(100, SCORING.start + sum));
  const { color, label } = colorFor(score);
  return { status: 'scored', score, color, colorLabel: label, partial, items, ...counts };
}
