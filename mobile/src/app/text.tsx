// Ekran 2: zdjęcie składu i poprawianie rozpoznanego tekstu (albo wpisanie ręczne).
// Parametry: photo=1 (od razu aparat), code (produkt z kodem), type, text (tekst do poprawy).

import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { analyzeText } from '../analyze';
import { Button, COLORS, Disclaimer, styles, useDb } from '../components/ui';
import { isOcrAvailable, recognizeText } from '../ocr';
import { addScan, saveCorrection } from '../storage';
import type { ProductType } from '../sources';

export default function TextScreen() {
  const params = useLocalSearchParams<{ photo?: string; code?: string; type?: string; text?: string }>();
  const db = useDb();
  const [type, setType] = useState<ProductType>(params.type === 'cosmetic' ? 'cosmetic' : 'food');
  const [text, setText] = useState(params.text ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromPhoto, setFromPhoto] = useState(false);
  const started = useRef(false);

  // Zrób zdjęcie (albo wybierz z galerii) i rozpoznaj tekst na telefonie.
  async function takePhoto(fromGallery = false) {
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
      } else {
        setText(recognized);
        setFromPhoto(true);
      }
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
      takePhoto();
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
    if (params.code) {
      // Produkt z kodem: zapamiętaj poprawiony skład i pokaż wynik dla tego kodu.
      await saveCorrection(db, params.code, type, clean);
      router.dismissTo({ pathname: '/result', params: { code: params.code } });
      return;
    }
    const analysis = analyzeText(clean, type);
    const scan = await addScan(db, {
      code: null,
      name: null,
      type,
      score: analysis.score.status === 'scored' ? analysis.score.score : null,
      product_json: null,
      ingredients_text: clean,
    });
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
          <Button title="📷 Zdjęcie" kind="secondary" onPress={() => takePhoto(false)} disabled={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="🖼️ Z galerii" kind="secondary" onPress={() => takePhoto(true)} disabled={busy} />
        </View>
      </View>
      {!isOcrAvailable() && (
        <Text style={[styles.muted, { marginTop: 6 }]}>
          W Expo Go zdjęcie składu nie działa – wpisz albo wklej skład poniżej.
        </Text>
      )}

      {busy && (
        <View style={{ marginTop: 16, alignItems: 'center' }}>
          <ActivityIndicator color={COLORS.green} />
          <Text style={styles.muted}>Rozpoznaję tekst na telefonie…</Text>
        </View>
      )}

      <Text style={styles.h2}>{fromPhoto ? 'Sprawdź i popraw rozpoznany tekst' : 'Skład'}</Text>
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
      {error && <Text style={styles.error}>{error}</Text>}

      <Button title="Oceń skład" onPress={submit} disabled={busy} />
      <Text style={[styles.muted, { marginTop: 8 }]}>
        Skład oceniamy na telefonie, bez internetu. Zdjęcie nigdzie nie jest wysyłane.
      </Text>
      <Disclaimer />
    </ScrollView>
  );
}
