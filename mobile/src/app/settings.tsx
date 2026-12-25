// Ustawienia i dane: eksport/import, informacje o źródłach danych, licencji i prywatności.

import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Linking, ScrollView, Text } from 'react-native';
import { exportData, importData, ImportMode, validateImport } from '../backup';
import { Button, COLORS, Disclaimer, styles, useDb } from '../components/ui';
import { APP_VERSION } from '../config';

export default function SettingsScreen() {
  const db = useDb();
  const [status, setStatus] = useState<string | null>(null);

  // Zapisuje wszystkie dane do pliku JSON i otwiera okno „Udostępnij / Zapisz”.
  async function doExport() {
    try {
      const data = await exportData(db);
      const date = new Date().toISOString().slice(0, 10);
      const file = new File(Paths.cache, `clario-dane-${date}.json`);
      if (file.exists) file.delete();
      file.create();
      await file.write(JSON.stringify(data, null, 2));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Zapisz kopię danych' });
      }
      setStatus(`Wyeksportowano ${data.scans.length} wpisów historii. Zapisz plik w bezpiecznym miejscu.`);
    } catch (e) {
      setStatus('Nie udało się wyeksportować danych: ' + (e instanceof Error ? e.message : String(e)));
    }
  }

  // Wczytuje plik: najpierw sprawdza, potem pyta „połączyć czy zastąpić”.
  async function doImport() {
    const picked = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
    if (picked.canceled || !picked.assets?.[0]) return;

    let text: string;
    try {
      text = await new File(picked.assets[0].uri).text();
    } catch {
      setStatus('Nie udało się odczytać pliku.');
      return;
    }
    const check = validateImport(text);
    if (!check.ok) {
      setStatus('Nie zaimportowano: ' + check.error + ' Twoje dane są bez zmian.');
      return;
    }

    const run = async (mode: ImportMode) => {
      try {
        const summary = await importData(db, check.data, mode);
        setStatus(`Gotowe. Dodano ${summary.scansAdded} wpisów historii.`);
      } catch (e) {
        setStatus('Import przerwany, Twoje dane są bez zmian. ' + (e instanceof Error ? e.message : ''));
      }
    };

    Alert.alert(
      'Połączyć czy zastąpić?',
      `Plik zawiera ${check.data.scans.length} wpisów historii.\n\n` +
        'Połącz – dodaje brakujące wpisy (bez duplikatów).\nZastąp – usuwa obecne dane z telefonu i wczytuje plik.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Zastąp', style: 'destructive', onPress: () => run('replace') },
        { text: 'Połącz', onPress: () => run('merge') },
      ],
    );
  }

  const link = (url: string, label: string) => (
    <Text style={{ color: COLORS.link }} onPress={() => Linking.openURL(url)}>
      {label}
    </Text>
  );

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.h2}>Twoje dane</Text>
      <Text>
        Historia, poprawione składy i ustawienia są zapisane tylko na tym telefonie. Nie ma kont ani chmury, a kopia
        zapasowa Androida w chmurze jest wyłączona.
      </Text>
      <Button title="Eksportuj dane" onPress={doExport} />
      <Button title="Importuj dane" kind="secondary" onPress={doImport} />
      {status && <Text style={[styles.card, { color: COLORS.text }]}>{status}</Text>}
      <Text style={[styles.muted, { marginTop: 8 }]}>
        Przed odinstalowaniem aplikacji albo zmianą wersji (np. z pliku APK na wersję ze sklepu Google Play) zrób
        eksport – inaczej historia zniknie.
      </Text>

      <Text style={styles.h2}>Prywatność</Text>
      <Text>
        Do internetu wysyłamy tylko numer kodu kreskowego – do Open Food Facts i Open Beauty Facts. Zdjęcia składu są
        rozpoznawane na telefonie i nigdzie nie są wysyłane. Bez reklam, bez analityki.
      </Text>

      <Text style={styles.h2}>Źródła danych</Text>
      <Text>
        Dane produktów: {link('https://world.openfoodfacts.org', 'Open Food Facts')} i{' '}
        {link('https://world.openbeautyfacts.org', 'Open Beauty Facts')} (współtwórcy), licencja{' '}
        {link('https://opendatacommons.org/licenses/odbl/1-0/', 'Open Database License (ODbL)')}.
      </Text>
      <Text style={{ marginTop: 8 }}>
        Oceny składników: EFSA, WHO, JECFA (FAO/WHO), przepisy UE, CosIng i opinie SCCS – źródło jest przy każdym
        składniku. Progi cukru, soli i tłuszczów: wytyczne FSA (Wielka Brytania); błonnik i białko: rozporządzenie UE
        1924/2006.
      </Text>

      <Text style={[styles.muted, { marginTop: 20 }]}>Clario {APP_VERSION}</Text>
      <Disclaimer />
    </ScrollView>
  );
}
