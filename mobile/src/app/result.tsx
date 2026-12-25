// Ekran 3: wynik. Ocena, kolor, za co punkty, składniki (dotknij -> „dlaczego” i źródło).
// Wejście: ?code=... (produkt z bazy) albo ?uid=... (wpis z historii).

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, Text, View } from 'react-native';
import { analyzeProduct, analyzeText, Analysis } from '../analyze';
import {
  Button,
  COLORS,
  Disclaimer,
  IngredientRow,
  ScoreBadge,
  ScoreItemRow,
  styles,
  useDb,
  WarningsCard,
} from '../components/ui';
import { AllergenId, ALLERGENS_SETTING, detectAllergens, parseMyAllergens } from '../allergens';
import {
  addScan,
  cacheProduct,
  getCachedProduct,
  getCorrection,
  getScan,
  getSetting,
  getUserNutriments,
  updateScan,
} from '../storage';
import { lookupProduct, Nutriments, Product, ProductType } from '../sources';

// Co pokazujemy na ekranie.
type View_ =
  | { kind: 'loading' }
  | {
      kind: 'result';
      product: Product | null;
      analysis: Analysis;
      name: string | null;
      offlineDate?: string;
      nutriments: Nutriments | null; // wpisane przez użytkownika
      uid?: string;
      code?: string | null; // kod z wpisu historii
    }
  | { kind: 'not_found'; code: string }
  | { kind: 'error'; code: string; message: string }
  | { kind: 'message'; text: string };

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

export default function ResultScreen() {
  const params = useLocalSearchParams<{ code?: string; uid?: string }>();
  const db = useDb();
  const [view, setView] = useState<View_>({ kind: 'loading' });
  const savedUid = useRef<string | null>(null); // wpis w historii z tego ekranu (jeden)
  const editing = useRef(false); // po powrocie z edycji składu trzeba przeliczyć wynik
  const [myAllergens, setMyAllergens] = useState<AllergenId[]>([]);

  // Alergeny wybrane w ustawieniach.
  useEffect(() => {
    getSetting(db, ALLERGENS_SETTING).then((v) => setMyAllergens(parseMyAllergens(v)));
  }, [db]);

  // Zapisuje wynik w historii (tylko dla wejścia przez kod).
  const remember = useCallback(
    async (code: string, product: Product | null, analysis: Analysis, name: string | null) => {
      const fields = {
        name,
        type: analysis.type,
        score: analysis.score.status === 'scored' ? analysis.score.score : null,
        product_json: product ? JSON.stringify(product) : null,
        ingredients_text: analysis.ingredientsText,
      };
      // Po poprawce składu aktualizujemy ten sam wpis zamiast dodawać kolejny.
      if (savedUid.current) return updateScan(db, savedUid.current, fields);
      savedUid.current = (await addScan(db, { code, ...fields })).uid;
    },
    [db],
  );

  const load = useCallback(async () => {
    // --- Wpis z historii: działa bez internetu ---
    if (params.uid) {
      const scan = await getScan(db, params.uid);
      if (!scan) return setView({ kind: 'message', text: 'Nie znaleziono tego wpisu w historii.' });
      const product: Product | null = scan.product_json ? JSON.parse(scan.product_json) : null;
      const nutriments = await getUserNutriments(db, { code: scan.code, uid: scan.uid });
      const analysis = product
        ? analyzeProduct(product, scan.ingredients_text !== product.ingredientsText ? scan.ingredients_text : null, nutriments)
        : analyzeText(scan.ingredients_text ?? '', scan.type, nutriments);
      const score = analysis.score.status === 'scored' ? analysis.score.score : null;
      if (score !== scan.score) await updateScan(db, scan.uid, { score }); // np. po wpisaniu wartości odżywczych
      return setView({ kind: 'result', product, analysis, name: scan.name, nutriments, uid: scan.uid, code: scan.code });
    }

    // --- Kod kreskowy ---
    const code = params.code ?? '';
    const correction = await getCorrection(db, code);
    const nutriments = await getUserNutriments(db, { code });
    const result = await lookupProduct(code);

    if (result.status === 'found') {
      await cacheProduct(db, result.product);
      const analysis = analyzeProduct(result.product, correction?.text, nutriments);
      setView({ kind: 'result', product: result.product, analysis, name: result.product.name, nutriments });
      await remember(code, result.product, analysis, result.product.name);
      return;
    }

    if (result.status === 'invalid_code') {
      return setView({ kind: 'message', text: 'To nie wygląda na kod kreskowy (8–14 cyfr).' });
    }

    if (result.status === 'error') {
      // Brak internetu: spróbuj pamięci podręcznej.
      const cached = await getCachedProduct(db, code);
      if (cached) {
        const analysis = analyzeProduct(cached.product, correction?.text, nutriments);
        setView({
          kind: 'result',
          product: cached.product,
          analysis,
          name: cached.product.name,
          offlineDate: cached.fetchedAt,
          nutriments,
        });
        await remember(code, cached.product, analysis, cached.product.name);
        return;
      }
      if (correction) {
        const analysis = analyzeText(correction.text, correction.type, nutriments);
        setView({ kind: 'result', product: null, analysis, name: null, nutriments });
        return;
      }
      return setView({ kind: 'error', code, message: result.message });
    }

    // Nie ma w bazach – ale może użytkownik wpisał już skład dla tego kodu.
    if (correction) {
      const analysis = analyzeText(correction.text, correction.type, nutriments);
      setView({ kind: 'result', product: null, analysis, name: null, nutriments });
      await remember(code, null, analysis, null);
      return;
    }
    setView({ kind: 'not_found', code });
  }, [db, params.code, params.uid, remember]);

  useEffect(() => {
    // load() jest asynchroniczne: stan zmienia się dopiero po odczycie z bazy/internetu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Powrót z ekranu edycji (dismissTo wraca do tego samego ekranu) – przelicz wynik.
  useFocusEffect(
    useCallback(() => {
      if (!editing.current) return;
      editing.current = false;
      load();
    }, [load]),
  );

  // „Spróbuj ponownie”: pokaż kółko ładowania i szukaj jeszcze raz.
  function retry() {
    setView({ kind: 'loading' });
    load();
  }

  // Przejście do ekranu poprawiania / wpisywania składu.
  function editText(opts: {
    code?: string | null;
    uid?: string;
    type?: ProductType;
    text?: string | null;
    photo?: boolean;
    nutriments?: Nutriments | null;
  }) {
    editing.current = true;
    router.push({
      pathname: '/text',
      params: {
        ...(opts.code ? { code: opts.code } : {}),
        ...(opts.uid ? { uid: opts.uid } : {}),
        ...(opts.nutriments ? { n: JSON.stringify(opts.nutriments) } : {}),
        ...(opts.type ? { type: opts.type } : {}),
        ...(opts.text ? { text: opts.text } : {}),
        ...(opts.photo ? { photo: '1' } : {}),
      },
    });
  }

  if (view.kind === 'loading') {
    return (
      <View style={[styles.screen, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.green} />
        <Text style={[styles.muted, { textAlign: 'center', marginTop: 12 }]}>Szukam w Open Food Facts i Open Beauty Facts…</Text>
      </View>
    );
  }

  if (view.kind === 'message') {
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        <Text style={{ fontSize: 17 }}>{view.text}</Text>
        <Button title="Wróć do skanera" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  if (view.kind === 'not_found') {
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        <Text style={styles.title}>Nie znamy tego produktu</Text>
        <Text style={{ marginTop: 8, fontSize: 16 }}>
          Kodu {view.code} nie ma w Open Food Facts ani w Open Beauty Facts. Zrób zdjęcie składu z opakowania albo
          wpisz go – ocenimy go na telefonie.
        </Text>
        <Button title="📷  Zrób zdjęcie składu" onPress={() => editText({ code: view.code, photo: true })} />
        <Button title="✏️  Wpisz skład" kind="secondary" onPress={() => editText({ code: view.code })} />
        <Disclaimer />
      </ScrollView>
    );
  }

  if (view.kind === 'error') {
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        <Text style={styles.title}>Nie udało się sprawdzić produktu</Text>
        <Text style={styles.error}>{view.message}</Text>
        <Text style={{ marginTop: 8 }}>
          Sprawdź internet i spróbuj ponownie. Skład ze zdjęcia albo wpisany ręcznie ocenimy też bez internetu.
        </Text>
        <Button title="Spróbuj ponownie" onPress={retry} />
        <Button title="📷  Zrób zdjęcie składu" kind="secondary" onPress={() => editText({ code: view.code, photo: true })} />
        <Button title="✏️  Wpisz skład" kind="secondary" onPress={() => editText({ code: view.code })} />
      </ScrollView>
    );
  }

  // --- Wynik ---
  const { product, analysis, name, offlineDate, nutriments, uid } = view;
  const score = analysis.score;
  const noNutrition =
    analysis.type === 'food' && (score.status === 'insufficient' || (score.status === 'scored' && score.partial));
  const typeLabel = analysis.type === 'food' ? 'jedzenie' : 'kosmetyk';
  const code = product?.code ?? params.code ?? view.code ?? undefined;
  const allergenHits = detectAllergens(analysis.ingredientsText);
  const myHits = allergenHits.filter((h) => myAllergens.includes(h.id));
  const otherHits = allergenHits.filter((h) => !myAllergens.includes(h.id));

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {offlineDate && (
        <Text style={[styles.card, { marginTop: 0, color: COLORS.note }]}>
          Brak internetu – pokazuję dane zapisane {formatDate(offlineDate)}.
        </Text>
      )}

      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center', marginTop: 8 }}>
        <ScoreBadge score={score} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{name ?? 'Skład produktu'}</Text>
          {product?.brand && <Text style={styles.muted}>{product.brand}</Text>}
          <Text style={styles.muted}>
            {typeLabel}
            {code ? ` · ${code}` : ''}
          </Text>
        </View>
      </View>

      {myHits.length > 0 && (
        <View style={[styles.card, { backgroundColor: '#ffebee', borderWidth: 2, borderColor: COLORS.avoid }]}>
          <Text style={{ fontWeight: 'bold', color: COLORS.avoid, fontSize: 17 }}>⚠️ Twoje alergeny w składzie</Text>
          {myHits.map((h) => (
            <Text key={h.id} style={{ marginTop: 4 }}>
              • {h.name}
              {h.tracesOnly ? ' – może zawierać (śladowe ilości)' : ''}: {h.words.join(', ')}
            </Text>
          ))}
          <Text style={[styles.muted, { marginTop: 6 }]}>Wykrywamy po słowach w składzie – zawsze sprawdź etykietę.</Text>
        </View>
      )}

      <WarningsCard ingredients={analysis.ingredients} />

      {score.status === 'scored' && score.partial && (
        <Text style={[styles.card, { color: COLORS.text }]}>
          Ocena częściowa – tylko na podstawie składników
          {analysis.type === 'food' ? ' (brak wartości odżywczych)' : ''}. Ocenę ma {score.knownCount} z{' '}
          {score.totalCount} składników.
        </Text>
      )}
      {score.status === 'insufficient' && <Text style={[styles.card, { color: COLORS.text }]}>{score.reason}</Text>}
      {noNutrition && (
        <Button
          title="🧮  Wpisz wartości odżywcze"
          onPress={() => editText({ code, uid, type: analysis.type, text: analysis.ingredientsText, nutriments })}
        />
      )}
      {analysis.ingredients.length > 0 && (
        <Text style={[styles.muted, { marginTop: 8 }]}>
          Rozpoznano {score.recognizedCount} z {score.totalCount} składników.
        </Text>
      )}
      {analysis.usedCorrection && <Text style={[styles.muted, { marginTop: 8 }]}>Użyto składu poprawionego przez Ciebie.</Text>}
      {analysis.userNutriments && (
        <Text style={[styles.muted, { marginTop: 4 }]}>Użyto wartości odżywczych wpisanych przez Ciebie.</Text>
      )}

      {score.status === 'scored' && (
        <>
          <Text style={styles.h2}>Za co punkty (start: 100)</Text>
          {score.items.length === 0 ? (
            <Text>Nic nie odjęto.</Text>
          ) : (
            score.items.map((item, i) => <ScoreItemRow key={i} item={item} />)
          )}
          <Text style={[styles.muted, { marginTop: 4 }]}>Dotknij pozycji, aby zobaczyć wyjaśnienie i źródło.</Text>
        </>
      )}

      <Text style={styles.h2}>Składniki</Text>
      {analysis.ingredients.length === 0 ? (
        <>
          <Text>Brak składu w bazie.</Text>
          <Button title="📷  Zrób zdjęcie składu" onPress={() => editText({ code, uid, type: analysis.type, photo: true })} />
        </>
      ) : (
        <>
          <Text style={styles.muted}>Dotknij składnika, aby zobaczyć pełne wyjaśnienie i źródło.</Text>
          {analysis.ingredients.map((ing, i) => (
            <IngredientRow key={i} ingredient={ing} />
          ))}
        </>
      )}

      {otherHits.length > 0 && (
        <>
          <Text style={styles.h2}>Alergeny w składzie</Text>
          <Text>
            {otherHits.map((h) => (h.tracesOnly ? `${h.name} (może zawierać)` : h.name)).join(' · ')}
          </Text>
          <Text style={styles.muted}>
            Wybierz swoje alergeny w Ustawieniach, aby dostawać wyraźne ostrzeżenie. Lista alergenów: rozporządzenie UE
            1169/2011, zał. II.
          </Text>
        </>
      )}

      <Button
        title="✏️  Popraw skład"
        kind="secondary"
        onPress={() => editText({ code, uid, type: analysis.type, text: analysis.ingredientsText, nutriments })}
      />

      {product && (
        <Text style={[styles.muted, { marginTop: 20 }]}>
          Dane produktu: {product.source.name} (współtwórcy), licencja {product.source.license}.{' '}
          <Text style={{ color: COLORS.link }} onPress={() => Linking.openURL(product.source.productUrl)}>
            Zobacz produkt
          </Text>
          {' · '}
          <Text style={{ color: COLORS.link }} onPress={() => Linking.openURL(product.source.licenseUrl)}>
            Licencja
          </Text>
        </Text>
      )}
      <Disclaimer />
    </ScrollView>
  );
}
