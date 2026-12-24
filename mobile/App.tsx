// Tymczasowy ekran testowy (etap 1): wpisz kod kreskowy i zobacz, co zwracają bazy.
// W etapie 3 zastąpi go prawdziwy skaner z aparatem.

import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { lookupProduct, LookupResult } from './src/sources';

// Przykładowe kody do szybkiego testu.
const EXAMPLES = [
  { label: 'Nutella', code: '3017624010701' },
  { label: 'Dezodorant', code: '5900017078731' },
  { label: 'Szampon', code: '5011321336032' },
];

export default function App() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);

  // Szuka produktu i zapisuje wynik do pokazania.
  async function search(value: string) {
    setCode(value);
    setLoading(true);
    setResult(null);
    setResult(await lookupProduct(value));
    setLoading(false);
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Clario – test pobierania</Text>

      <TextInput
        style={styles.input}
        placeholder="Kod kreskowy (8–14 cyfr)"
        keyboardType="number-pad"
        value={code}
        onChangeText={setCode}
        onSubmitEditing={() => search(code)}
      />
      <Pressable style={styles.button} onPress={() => search(code)}>
        <Text style={styles.buttonText}>Szukaj</Text>
      </Pressable>

      <View style={styles.row}>
        {EXAMPLES.map((e) => (
          <Pressable key={e.code} style={styles.chip} onPress={() => search(e.code)}>
            <Text>{e.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading && <ActivityIndicator size="large" style={{ marginTop: 24 }} />}
      {result && <ResultView result={result} />}

      <Text style={styles.note}>
        Aplikacja nie zastępuje porady lekarza. Przy alergii zawsze czytaj etykietę.
      </Text>
      <StatusBar style="auto" />
    </ScrollView>
  );
}

// Pokazuje wynik wyszukiwania.
function ResultView({ result }: { result: LookupResult }) {
  if (result.status === 'invalid_code') {
    return <Text style={styles.message}>To nie wygląda na kod kreskowy (8–14 cyfr).</Text>;
  }
  if (result.status === 'not_found') {
    return (
      <Text style={styles.message}>
        Nie ma tego produktu w Open Food Facts ani w Open Beauty Facts. Wkrótce: zrób zdjęcie składu.
      </Text>
    );
  }
  if (result.status === 'error') {
    return <Text style={[styles.message, { color: '#b00020' }]}>{result.message}</Text>;
  }

  const p = result.product;
  const n = p.nutriments;
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{p.name ?? 'Bez nazwy'}</Text>
      <Text>{p.brand ?? ''}</Text>
      <Text>Typ: {p.type === 'food' ? 'jedzenie' : 'kosmetyk'}</Text>
      <Text style={styles.label}>Skład:</Text>
      <Text>{p.ingredientsText ?? 'Brak składu w bazie – wkrótce: zrób zdjęcie składu.'}</Text>
      {n && (
        <>
          <Text style={styles.label}>Na 100 g:</Text>
          <Text>
            cukry {n.sugars ?? '?'} g · sól {n.salt ?? '?'} g · tł. nasycone {n.saturatedFat ?? '?'} g
          </Text>
          <Text>
            błonnik {n.fiber ?? '?'} g · białko {n.proteins ?? '?'} g · NOVA {p.novaGroup ?? '?'}
          </Text>
        </>
      )}
      <Text style={styles.source} onPress={() => Linking.openURL(p.source.productUrl)}>
        Źródło: {p.source.name}, licencja {p.source.license} (dotknij, aby otworzyć)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 60, backgroundColor: '#fff', flexGrow: 1 },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 18 },
  button: { backgroundColor: '#2e7d32', padding: 14, borderRadius: 8, marginTop: 10 },
  buttonText: { color: '#fff', textAlign: 'center', fontSize: 16, fontWeight: 'bold' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { backgroundColor: '#eee', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16 },
  message: { marginTop: 24, fontSize: 16 },
  card: { marginTop: 24, padding: 16, borderRadius: 8, backgroundColor: '#f5f5f5', gap: 4 },
  name: { fontSize: 20, fontWeight: 'bold' },
  label: { fontWeight: 'bold', marginTop: 8 },
  source: { marginTop: 12, color: '#1565c0', textDecorationLine: 'underline' },
  note: { marginTop: 32, fontSize: 12, color: '#666' },
});
