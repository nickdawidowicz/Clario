// WSZYSTKIE progi i punkty oceny w jednym miejscu.
// Zmieniasz liczbę tutaj -> zmienia się ocena w całej aplikacji. Opis w README.

export const SCORING = {
  // Każda ocena startuje od tej liczby punktów.
  start: 100,

  // ---------- Jedzenie z bazy: wartości odżywcze na 100 g ----------
  // Progi „średnio” (> medium) i „dużo” (> high) na 100 g żywności – z brytyjskich wytycznych
  // znakowania „świateł” (Annex 3, Table 2, s. 19). Punkty za przekroczenie to nasz wybór.
  nutrientsSource:
    'https://assets.publishing.service.gov.uk/media/5a80cd03ed915d74e33fc7c5/FoP_Nutrition_labelling_UK_guidance.pdf',
  // „Bardzo dużo” (> veryHigh, dwa razy próg „dużo”) to nasz dodatkowy próg: bez niego czysty cukier, miód,
  // masło czy sos sojowy (jedna wartość wielokrotnie ponad normę) dostawały 80+ i kolor „dobrze”.
  nutrients: {
    sugars: { label: 'Cukry', medium: 5, high: 22.5, veryHigh: 45, mediumPoints: 10, highPoints: 20, veryHighPoints: 35 },
    salt: { label: 'Sól', medium: 0.3, high: 1.5, veryHigh: 3, mediumPoints: 10, highPoints: 20, veryHighPoints: 35 },
    saturatedFat: {
      label: 'Tłuszcze nasycone', medium: 1.5, high: 5, veryHigh: 10, mediumPoints: 10, highPoints: 20, veryHighPoints: 35,
    },
  },

  // Żywność ultraprzetworzona (NOVA 4, klasyfikacja z Open Food Facts).
  nova4Points: 15,
  novaSource: 'https://world.openfoodfacts.org/nova',

  // Plusy. Progi jak w oświadczeniach żywieniowych UE (rozporządzenie 1924/2006, załącznik):
  // błonnik: „źródło” >= 3 g/100 g, „wysoka zawartość” >= 6 g/100 g;
  // białko: „źródło” >= 12% energii z białka, „wysoka zawartość” >= 20% (1 g białka = 4 kcal).
  bonusSource: 'https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:02006R1924-20141213',
  fiber: { label: 'Błonnik', some: 3, high: 6, somePoints: 3, highPoints: 5 },
  proteinEnergyShare: { label: 'Białko', some: 12, high: 20, somePoints: 3, highPoints: 5 },
  maxBonus: 10,

  // ---------- Składniki ze słownika (jedzenie i kosmetyki) ----------
  // note = „uwaga” (np. ograniczenie w prawie UE, ryzyko tylko przy dużym spożyciu).
  ingredientPoints: { ok: 0, note: 2, limit: 5, avoid: 15 },
  // Najwięcej punktów, jakie można odjąć łącznie za składniki.
  maxIngredientPenalty: 50,
  // Te składniki liczymy już w wartościach odżywczych (cukry, sól) – przy pełnej ocenie
  // nie odejmujemy za nie drugi raz (nadal są pokazane w „Na co uważać”).
  coveredByNutrients: ['Cukier', 'Syrop glukozowy lub glukozowo-fruktozowy', 'Sól'],

  // Ocena tylko ze składu (kosmetyki, zdjęcie składu) wymaga, żeby słownik znał
  // co najmniej taką część składników. Inaczej: „za mało danych”.
  minKnownShare: 0.3,
  // ...i co najmniej tyle składników w ogóle.
  minIngredients: 1,

  // ---------- Kolory ----------
  // Ocena >= próg -> kolor. Sprawdzane od góry.
  colors: [
    { min: 75, color: '#2e7d32', label: 'dobrze' },
    { min: 50, color: '#f9a825', label: 'średnio' },
    { min: 25, color: '#ef6c00', label: 'słabo' },
    { min: 0, color: '#c62828', label: 'źle' },
  ],
} as const;
