// Ostrzeżenia o alergenach: 14 grup alergenów, które prawo UE każe wyróżniać na etykiecie
// (rozporządzenie (UE) nr 1169/2011, załącznik II).
//
// To tylko POMOC: szukamy słów w składzie, więc możemy coś przeoczyć (np. błąd OCR)
// albo ostrzec niepotrzebnie. Przy alergii zawsze czytaj etykietę.

import { normalize } from './ingredients';

export const ALLERGENS_SOURCE = 'https://eur-lex.europa.eu/legal-content/PL/TXT/HTML/?uri=CELEX:32011R1169';

export type AllergenId =
  | 'gluten' | 'crustaceans' | 'eggs' | 'fish' | 'peanuts' | 'soy' | 'milk'
  | 'nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs';

type Allergen = { id: AllergenId; name: string; pattern: RegExp };

// Wzorce działają na tekście po normalize(): małe litery, bez polskich znaków.
// \w* na końcu łapie odmianę (mleko, mleka, mleczny...).
export const ALLERGENS: Allergen[] = [
  {
    id: 'gluten',
    name: 'Gluten (pszenica, żyto, jęczmień, owies, orkisz)',
    pattern: /\b(pszen\w*|zyt(o|a|ni|nia|nie|niej|nich)\w*|jeczmie\w*|owies|owsa|owsian\w*|orkisz\w*|gluten\w*|kuskus\w*|bulgur\w*|seitan|wheat|rye|barley|oats?|spelt|kamut|semolin\w*|couscous|triticum|hordeum|avena)\b/,
  },
  {
    id: 'crustaceans',
    name: 'Skorupiaki',
    pattern: /\b(skorupiak\w*|krewet\w*|krab\w*|homar\w*|langust\w*|crustacean\w*|shrimps?|prawns?|crabs?|lobsters?)\b/,
  },
  { id: 'eggs', name: 'Jaja', pattern: /\b(jaj\w*|eggs?|albumin\w*|ovalbumin\w*)\b/ },
  {
    id: 'fish',
    name: 'Ryby',
    pattern: /\b(ryb\w*|fish|losos\w*|tunczyk\w*|dorsz\w*|sardyn\w*|makrel\w*|sledz\w*|anchois|mintaj\w*|pstrag\w*|szprot\w*|morszczuk\w*|halibut\w*|tilapi\w*|pangi|panga|miruna|mirun\w*|dorsz\w*|sandacz\w*|wegorz\w*|flader|fladr\w*|bonito|katsuwonus|theragra|gadus|salmo|salmon|tuna|cod|anchov\w*|sardines?)\b/,
  },
  { id: 'peanuts', name: 'Orzeszki ziemne (arachidowe)', pattern: /\b(orzesz\w* ziemn\w*|arachid\w*|peanuts?|groundnuts?)\b/ },
  // „soi” (z soi, ziarno soi) to też soja – bez tego lecytyna „z soi” nie dawała ostrzeżenia.
  { id: 'soy', name: 'Soja', pattern: /\b(soj\w*|soi|soy\w*|soya|glycine soja|edamame|tofu)\b/ },
  {
    id: 'milk',
    name: 'Mleko (w tym laktoza)',
    pattern: /\b(mlek\w*|mleczn\w*|serwatk\w*|ser|sera|sery|serow\w*|smietan\w*|smietank\w*|serek|serka|serkiem|twarog\w*|maslo|masla|maslem|maslank\w*|mleczk\w*|jogurt\w*|kefir\w*|laktoz\w*|kazein\w*|mozzarell\w*|parmezan\w*|mascarpone|ricott\w*|ementaler\w*|gouda|edam\w*|cheddar\w*|feta|brie|camembert\w*|gorgonzol\w*|pecorino|halloumi|skyr\w*|ghee|milk|lactose|casein\w*|whey|butter|cream|cheese)\b/,
  },
  {
    id: 'nuts',
    name: 'Orzechy (migdały, laskowe, włoskie, nerkowce, pekan, brazylijskie, pistacje, makadamia)',
    pattern: /\b(orzech\w*|migdal\w*|nerkowc\w*|pekan\w*|pistacj\w*|makadami\w*|almonds?|hazelnuts?|walnuts?|cashews?|pecans?|pistachios?|macadamia|brazil nuts?|amygdalus|corylus|juglans)\b/,
  },
  { id: 'celery', name: 'Seler', pattern: /\b(seler\w*|celery|celeriac)\b/ },
  { id: 'mustard', name: 'Gorczyca (musztarda)', pattern: /\b(gorczyc\w*|musztard\w*|mustard)\b/ },
  { id: 'sesame', name: 'Sezam', pattern: /\b(sezam\w*|sesam\w*|tahin\w*)\b/ },
  {
    id: 'sulphites',
    name: 'Dwutlenek siarki i siarczyny',
    pattern: /\b(siarczyn\w*|(dwu|di)tlen\w* siarki|disiarczyn\w*|pirosiarczyn\w*|sulphites?|sulfites?|sulphur dioxide|sulfur dioxide|e22[0-8])\b/,
  },
  { id: 'lupin', name: 'Łubin', pattern: /\b(lubin\w*|lupin\w*)\b/ },
  {
    id: 'molluscs',
    name: 'Mięczaki',
    pattern: /\b(mieczak\w*|malz\w*|ostryg\w*|kalmar\w*|osmiornic\w*|slimak\w*|molluscs?|mussels?|oysters?|squid|octopus|clams?)\b/,
  },
];

// Zwroty, które wyglądają jak alergen, ale nim nie są.
const NOT_ALLERGENS = [
  /\bmasl\w* kakaow\w*/g, // masło kakaowe – tłuszcz z kakao, nie mleko
  /\bcocoa butter\b/g,
  /\bshea butter\b/g,
  /\bmasl\w* shea\b/g,
  /\bml\w* kokosow\w*/g, // mleko / mleczko kokosowe
  /\borzech\w* kokosow\w*/g, // orzech kokosowy – nie jest orzechem z listy alergenów UE
  // masło orzechowe / arachidowe – to orzechy, nie mleko (usuwamy samo słowo „masło”, orzechy zostają)
  /\bmasl\w*(?= (orzechow|z orzechow|arachidow|migdalow|sezamow))/g,
  /\bcoconut milk\b/g,
  /\bryb(oflawin|onukleotyd|oz)\w*/g, // ryboflawina (witamina B2), rybonukleotydy, ryboza – nie ryba
  /\bmleczan\w*/g, // mleczan (np. wapnia) – sól kwasu mlekowego, nie mleko
  /\bkwas\w* mlekow\w*/g,
  /\blactic acid\b/g,
  /\bgalk\w* muszkatolow\w*/g,
];

export type AllergenHit = {
  id: AllergenId;
  name: string;
  words: string[]; // słowa ze składu, które pasowały
  tracesOnly: boolean; // true = tylko w „może zawierać”
};

// Dzieli tekst na skład właściwy i część „może zawierać …”.
function splitTraces(text: string): { main: string; traces: string } {
  const m = text.match(/(mo[żz]e zawiera[ćc]|mo[żz]liwa obecno[śs][ćc]|may contain|traces of|[śs]lad\w*)/i);
  if (!m || m.index === undefined) return { main: text, traces: '' };
  return { main: text.slice(0, m.index), traces: text.slice(m.index) };
}

function clean(text: string): string {
  let n = normalize(text);
  for (const re of NOT_ALLERGENS) n = n.replace(re, ' ');
  return n;
}

// Szuka alergenów w składzie. Zwraca każdą grupę raz.
export function detectAllergens(text: string | null): AllergenHit[] {
  if (!text) return [];
  const { main, traces } = splitTraces(text);
  const mainN = clean(main);
  const tracesN = clean(traces);

  const hits: AllergenHit[] = [];
  for (const a of ALLERGENS) {
    const global = new RegExp(a.pattern.source, 'g');
    const inMain = [...mainN.matchAll(global)].map((m) => m[0]);
    const inTraces = [...tracesN.matchAll(global)].map((m) => m[0]);
    if (inMain.length === 0 && inTraces.length === 0) continue;
    hits.push({
      id: a.id,
      name: a.name,
      words: [...new Set([...inMain, ...inTraces])].slice(0, 4),
      tracesOnly: inMain.length === 0,
    });
  }
  return hits;
}

// Tylko alergeny wybrane przez użytkownika w ustawieniach.
export function detectMyAllergens(text: string | null, mine: AllergenId[]): AllergenHit[] {
  if (mine.length === 0) return [];
  return detectAllergens(text).filter((h) => mine.includes(h.id));
}

// Zapis wyboru w ustawieniach (tekst JSON).
export const ALLERGENS_SETTING = 'my_allergens';

export function parseMyAllergens(value: string | null): AllergenId[] {
  if (!value) return [];
  try {
    const list = JSON.parse(value);
    const valid = new Set(ALLERGENS.map((a) => a.id));
    return Array.isArray(list) ? list.filter((x): x is AllergenId => valid.has(x)) : [];
  } catch {
    return [];
  }
}
