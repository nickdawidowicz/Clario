// Testy wykrywania alergenów.

import { detectAllergens, detectMyAllergens, parseMyAllergens } from '../allergens';

const ids = (text: string) => detectAllergens(text).map((h) => h.id);

test('typowy skład z mlekiem, glutenem i soją', () => {
  expect(ids('mąka pszenna, cukier, mleko w proszku odtłuszczone, lecytyna sojowa')).toEqual(
    expect.arrayContaining(['gluten', 'milk', 'soy']),
  );
});

test('odmiana słów i brak polskich znaków (OCR)', () => {
  expect(ids('jajka, orzechy laskowe')).toEqual(['eggs', 'nuts']);
  expect(ids('maka zytnia, maslo')).toEqual(['gluten', 'milk']);
});

test('„może zawierać” = śladowe ilości', () => {
  const hits = detectAllergens('cukier, kakao. Może zawierać orzeszki ziemne i sezam.');
  expect(hits.map((h) => [h.id, h.tracesOnly])).toEqual([
    ['peanuts', true],
    ['sesame', true],
  ]);
});

test('masło kakaowe, mleko kokosowe i kwas mlekowy to nie mleko', () => {
  expect(ids('masło kakaowe, mleko kokosowe, kwas mlekowy, mleczan wapnia')).toEqual([]);
});

test('soja w dopełniaczu („z soi”, „ziarno soi”)', () => {
  expect(detectAllergens('emulgator: lecytyny (z soi)').map((h) => h.id)).toEqual(['soy']);
  expect(detectAllergens('woda, ziarno soi, sól').map((h) => h.id)).toEqual(['soy']);
});

test('ryboflawina i rybonukleotydy to nie ryba, orzech kokosowy to nie orzech', () => {
  expect(detectAllergens('ryboflawina, 5′-rybonukleotydy disodowe, wiórki z orzecha kokosowego')).toEqual([]);
  expect(detectAllergens('filet z mintaja').map((h) => h.id)).toEqual(['fish']);
});

test('masło orzechowe: orzechy tak, mleko nie', () => {
  expect(detectAllergens('masło orzechowe 30%').map((h) => h.id)).toEqual(['nuts']);
  expect(detectAllergens('serek twarogowy, maślanka').map((h) => h.id)).toEqual(['milk']);
});

test('siarczyny po numerze E', () => {
  expect(ids('wino, E 220')).toEqual(['sulphites']);
});

test('kosmetyk INCI: olej migdałowy', () => {
  expect(ids('Aqua, Prunus Amygdalus Dulcis Oil, Parfum')).toEqual(['nuts']);
});

test('pusty skład', () => {
  expect(detectAllergens(null)).toEqual([]);
  expect(detectAllergens('')).toEqual([]);
});

test('tylko moje alergeny', () => {
  expect(detectMyAllergens('mleko, jaja', ['eggs']).map((h) => h.id)).toEqual(['eggs']);
  expect(detectMyAllergens('mleko, jaja', [])).toEqual([]);
});

test('odczyt ustawień odporny na śmieci', () => {
  expect(parseMyAllergens('["milk","xxx"]')).toEqual(['milk']);
  expect(parseMyAllergens('zepsute')).toEqual([]);
  expect(parseMyAllergens(null)).toEqual([]);
});
