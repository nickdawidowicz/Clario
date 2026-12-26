// Ekran 4: historia skanów (zapisana tylko na telefonie).

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { colorFor } from '../scoring';
import { COLORS, styles, useDb } from '../components/ui';
import { rescoreHistory } from '../rescore';
import { clearHistory, deleteScan, listScans, Scan } from '../storage';

function formatDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function HistoryScreen() {
  const db = useDb();
  const [scans, setScans] = useState<Scan[] | null>(null);

  const reload = useCallback(() => {
    listScans(db).then(setScans);
    // Po aktualizacji aplikacji: przelicz stare oceny (raz) i pokaż nowe.
    rescoreHistory(db)
      .then((changed) => (changed ? listScans(db).then(setScans) : undefined))
      .catch(() => undefined);
  }, [db]);

  // Odśwież za każdym razem, gdy ekran się pokazuje.
  useFocusEffect(reload);

  function askDelete(scan: Scan) {
    Alert.alert('Usunąć wpis?', scan.name ?? 'Skład produktu', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Usuń', style: 'destructive', onPress: () => deleteScan(db, scan.uid).then(reload) },
    ]);
  }

  function askClear() {
    Alert.alert('Wyczyścić całą historię?', 'Tego nie da się cofnąć. Możesz najpierw wyeksportować dane w Ustawieniach.', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Wyczyść', style: 'destructive', onPress: () => clearHistory(db).then(reload) },
    ]);
  }

  if (scans === null) return null;

  return (
    <FlatList
      contentContainerStyle={styles.screen}
      data={scans}
      keyExtractor={(s) => s.uid}
      ListEmptyComponent={<Text style={{ fontSize: 16 }}>Historia jest pusta. Zeskanuj pierwszy produkt.</Text>}
      ListHeaderComponent={
        scans.length > 0 ? (
          <Text style={[styles.muted, { marginBottom: 8 }]}>Dotknij, aby otworzyć. Przytrzymaj, aby usunąć.</Text>
        ) : undefined
      }
      ListFooterComponent={
        scans.length > 0 ? (
          <Text style={[styles.link, { color: COLORS.error, textAlign: 'center', marginTop: 20 }]} onPress={askClear}>
            Wyczyść historię
          </Text>
        ) : undefined
      }
      renderItem={({ item }) => {
        const color = item.score === null ? COLORS.unknown : colorFor(item.score).color;
        return (
          <Pressable
            onPress={() => router.push({ pathname: '/result', params: { uid: item.uid } })}
            onLongPress={() => askDelete(item)}
            style={[styles.row, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
          >
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: item.score === null ? 12 : 18 }}>
                {item.score === null ? '?' : item.score}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: 'bold' }} numberOfLines={1}>
                {item.name ?? (item.code ? `Kod ${item.code}` : 'Skład ze zdjęcia / wpisany')}
              </Text>
              <Text style={styles.muted}>
                {item.type === 'food' ? 'jedzenie' : 'kosmetyk'} · {formatDate(item.created_at)}
              </Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
