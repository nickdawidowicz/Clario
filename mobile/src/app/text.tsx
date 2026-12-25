// Ekran 2: zdjęcie składu i poprawianie rozpoznanego tekstu (albo wpisanie ręczne).
// Parametry: photo=1 (od razu aparat), code (produkt z kodem), type, text (tekst do poprawy),
// n (wartości odżywcze wpisane wcześniej, JSON).

import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { analyzeText } from '../analyze';
import { Button, COLORS, Disclaimer, styles, useDb } from '../components/ui';
import { isOcrAvailable, recognizeText } from '../ocr';
import { extractIngredientsSection } from '../parser';
import { addScan, getUserNutriments, parseNutriments, saveCorrection, saveUserNutriments, updateScan } from '../storage';
import type { Nutriments, ProductType } from '../sources';

// Pola wartości odżywczych (na 100 g).
const NUTRIENT_FIELDS: { key: keyof Nutriments; label: string }[] = [
  { key: 'sugars', label: 'Cukry (g)' },
  { key: 'salt', label: 'Sól (g)' },
  { key: 'saturatedFat', label: 'Kwasy tł. nasycone (g)' },
  { key: 'fiber', label: 'Błonnik (g)' },
  { key: 'proteins', label: 'Białko (g)' },
  { key: 'energyKcal', label: 'Energia (kcal)' },
];

type NutrientTexts = Record<keyof Nutriments, string>;

function toTexts(n: Nutriments | null): NutrientTexts {
  const result = {} as NutrientTexts;
  for (const { key } of NUTRIENT_FIELDS) {
    result[key] = n && n[key] !== null ? String(n[key]).replace('.', ',') : '';
  }
  return result;
}

// "2,5" -> 2.5; puste albo błędne -> null.
function toNutriments(texts: NutrientTexts): Nutriments | null {
  const result = {} as Nutriments;
  let any = false;
  for (const { key } of NUTRIENT_FIELDS) {
    const v = Number(texts[key].replace(',', '.').trim());
    result[key] = texts[key].trim() !== '' && Number.isFinite(v) && v >= 0 ? v : null;
    if (result[key] !== null) any = true;
  }
  return any ? result : null;
}

export default function TextScreen() {
  const params = useLocalSearchParams<{ photo?: string; code?: string; uid?: string; type?: string; text?: string; n?: string }>();
  const db = useDb();
  const [type, setType] = useState<ProductType>(params.type === 'cosmetic' ? 'cosmetic' : 'food');
  const [text, setText] = useState(params.text ?? '');
  const [fullText, setFullText] = useState<string | null>(null); // cały tekst ze zdjęć (przed wycięciem składu)
  const [nutrients, setNutrients] = useState<NutrientTexts>(toTexts(parseNutriments(params.n ?? null)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromPhoto, setFromPhoto] = useState(false);
  const started = useRef(false);

  // Produkt z kodem: wczytaj wcześniej wpisane wartości odżywcze.
  useEffect(() => {
    if (params.code && !params.n) {
      getUserNutriments(db, { code: params.code }).then((n) => n && setNutrients(toTexts(n)));
    }
  }, [db, params.code, params.n]);

  // Zrób zdjęcie (albo wybierz z galerii) i rozpoznaj tekst na telefonie.
  // append = dopisz do tego, co już jest (długi skład w kilku zdjęciach).
  async function takePhoto(fromGallery: boolean, append: boolean) {
    setError(null);
    if (!isOcrAvailable()) {
      setError('Rozpoznawanie tekstu ze zdjęcia działa w zainstalowanej aplikacji (APK), nie w Expo Go. Wpisz skład ręcznie.');
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: true };
    let result: ImagePicker.ImagePickerResult;
    if (fromGallery) {
      result = await ImagePicker.launchImageLibraryAsync(options);
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError('Bez dostępu do aparatu nie zrobimy zdjęcia. Możesz wybrać zdjęcie z galerii albo wpisać skład.');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    }
    if (result.canceled || !result.assets?.[0]) return;

    setBusy(true);
    try {
      const recognized = await recognizeText(result.assets[0].uri);
      if (!recognized) {
        setError('Nie udało się odczytać tekstu. Zrób wyraźniejsze zdjęcie samego składu, przy dobrym świetle.');
        return;
      }
      // Z całej etykiety wycinamy sam skład (od „Składniki:” do np. „Wartość odżywcza”).
      const section = extractIngredientsSection(recognized) || recognized;
      if (append && text.trim()) {
        setText(`${text.trim().replace(/[,.;]$/, '')}, ${section}`);
        setFullText(`${fullText ?? text}\n\n${recognized}`);
      } else {
        setText(section);
        setFullText(recognized);
      }
      setFromPhoto(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się rozpoznać tekstu.');
    } finally {
      setBusy(false);
    }
  }

  // Jeśli przyszliśmy z przycisku „Zrób zdjęcie składu” – od razu otwórz aparat.
  useEffect(() => {
    if (params.photo === '1' && !started.current) {
      started.current = true;
      takePhoto(false, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Oceń (tekst poprawiony przez użytkownika).
  async function submit() {
    const clean = text.trim();
    if (clean.length < 3) {
      setError('Wpisz skład produktu (składniki oddzielone przecinkami).');
      return;
    }
    const nutriments = type === 'food' ? toNutriments(nutrients) : null;
    if (params.code || params.uid) {
      // Produkt z kodem: zapamiętaj poprawiony skład i wartości dla tego kodu.
      if (params.code) await saveCorrection(db, params.code, type, clean);
      // Wpis z historii: popraw ten sam wpis (bez tworzenia duplikatu). Ocenę przeliczy ekran wyniku.
      if (params.uid) await updateScan(db, params.uid, { type, ingredients_text: clean });
      await saveUserNutriments(db, params.code ? { code: params.code } : { uid: params.uid }, nutriments);
      router.dismissTo({
        pathname: '/result',
        params: params.uid ? { uid: params.uid } : { code: params.code },
      });
      return;
    }
    const analysis = analyzeText(clean, type, nutriments);
    const scan = await addScan(db, {
      code: null,
      name: null,
      type,
      score: analysis.score.status === 'scored' ? analysis.score.score : null,
      product_json: null,
      ingredients_text: clean,
    });
    await saveUserNutriments(db, { uid: scan.uid }, nutriments);
    router.replace({ pathname: '/result', params: { uid: scan.uid } });
  }

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text style={styles.h2}>Co to za produkt?</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['food', 'cosmetic'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setType(t)}
            accessibilityRole="radio"
            accessibilityState={{ selected: type === t }}
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 10,
              borderWidth: 2,
              borderColor: type === t ? COLORS.green : COLORS.border,
              backgroundColor: type === t ? '#e8f5e9' : '#fff',
            }}
          >
            <Text style={{ textAlign: 'center', fontWeight: 'bold' }}>{t === 'food' ? '🍎 Jedzenie' : '🧴 Kosmetyk'}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button title="📷 Zdjęcie" kind="secondary" onPress={() => takePhoto(false, false)} disabled={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="🖼️ Z galerii" kind="secondary" onPress={() => takePhoto(true, false)} disabled={busy} />
        </View>
      </View>
      {text.trim() !== '' && isOcrAvailable() && (
        <Button title="➕ Dodaj kolejne zdjęcie (dalsza część składu)" kind="secondary" onPress={() => takePhoto(false, true)} disabled={busy} />
      )}
      {isOcrAvailable() ? (
        <Text style={[styles.muted, { marginTop: 6 }]}>
          Rób zdjęcie z bliska, przy dobrym świetle, i zaznacz cały skład. Długi skład (np. na zaokrąglonym opakowaniu)
          sfotografuj w częściach – „Dodaj kolejne zdjęcie”.
        </Text>
      ) : (
        <Text style={[styles.muted, { marginTop: 6 }]}>
          Zdjęcie składu działa w zainstalowanej aplikacji (APK), nie w Expo Go ani w przeglądarce – wpisz albo wklej
          skład poniżej.
        </Text>
      )}

      {busy && (
        <View style={{ marginTop: 16, alignItems: 'center' }}>
          <ActivityIndicator color={COLORS.green} />
          <Text style={styles.muted}>Rozpoznaję tekst na telefonie…</Text>
        </View>
      )}

      <Text style={styles.h2}>{fromPhoto ? 'Sprawdź i popraw rozpoznany skład' : 'Skład'}</Text>
      {fromPhoto && (
        <Text style={[styles.muted, { marginBottom: 6 }]}>
          Rozpoznawanie tekstu się myli. Porównaj z opakowaniem i popraw błędy przed oceną.
        </Text>
      )}
      <TextInput
        style={[styles.input, { minHeight: 180, textAlignVertical: 'top' }]}
        multiline
        placeholder="np. cukier, olej palmowy, orzechy laskowe 13%, emulgator: lecytyny (soja)"
        value={text}
        onChangeText={setText}
      />
      {fromPhoto && fullText && fullText.trim() !== text.trim() && (
        <Text style={styles.link} onPress={() => setText(fullText)}>
          Brakuje czegoś? Wstaw cały odczytany tekst (także spoza składu)
        </Text>
      )}

      {type === 'food' && (
        <>
          <Text style={styles.h2}>Wartości odżywcze na 100 g (nieobowiązkowo)</Text>
          <Text style={[styles.muted, { marginBottom: 6 }]}>
            Przepisz z tabeli na opakowaniu. Cukry, sól i kwasy tłuszczowe nasycone dają pełną ocenę jedzenia.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NUTRIENT_FIELDS.map(({ key, label }) => (
              <View key={key} style={{ width: '48%' }}>
                <Text style={styles.muted}>{label}</Text>
                <TextInput
                  style={[styles.input, { paddingVertical: 8 }]}
                  keyboardType="decimal-pad"
                  value={nutrients[key]}
                  onChangeText={(v) => setNutrients({ ...nutrients, [key]: v })}
                  placeholder="–"
                  accessibilityLabel={label}
                />
              </View>
            ))}
          </View>
        </>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      <Button title="Oceń skład" onPress={submit} disabled={busy} />
      <Text style={[styles.muted, { marginTop: 8 }]}>
        Skład oceniamy na telefonie, bez internetu. Zdjęcie nigdzie nie jest wysyłane.
      </Text>
      <Disclaimer />
    </ScrollView>
  );
}
