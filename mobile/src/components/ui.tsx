// Wspólne elementy wyglądu używane na wielu ekranach.

import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Db } from '../db';
import type { ParsedIngredient } from '../parser';
import type { ScoreItem, ScoreResult } from '../scoring';

export const COLORS = {
  green: '#2e7d32',
  text: '#1b1b1b',
  muted: '#666',
  border: '#ddd',
  card: '#f5f5f5',
  link: '#1565c0',
  error: '#b00020',
  ok: '#2e7d32',
  limit: '#ef6c00',
  avoid: '#c62828',
  unknown: '#9e9e9e',
};

// Baza z expo-sqlite pasuje do naszego typu Db.
export function useDb(): Db {
  return useSQLiteContext() as unknown as Db;
}

// Przycisk.
export function Button(props: { title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean }) {
  const kind = props.kind ?? 'primary';
  const bg = kind === 'primary' ? COLORS.green : kind === 'danger' ? COLORS.error : '#e8e8e8';
  const fg = kind === 'secondary' ? COLORS.text : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: props.disabled ? 0.5 : pressed ? 0.8 : 1 }]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{props.title}</Text>
    </Pressable>
  );
}

// Link otwierający stronę w przeglądarce.
export function SourceLink({ url, label }: { url: string; label?: string }) {
  return (
    <Text style={styles.link} onPress={() => Linking.openURL(url)} accessibilityRole="link">
      {label ?? 'Źródło'}: {url.replace(/^https:\/\//, '').slice(0, 60)}
      {url.length > 68 ? '…' : ''}
    </Text>
  );
}

// Duże kółko z oceną albo „za mało danych”.
export function ScoreBadge({ score }: { score: ScoreResult }) {
  if (score.status === 'insufficient') {
    return (
      <View style={[styles.badge, { backgroundColor: COLORS.unknown }]}>
        <Text style={styles.badgeSmall}>za mało{'\n'}danych</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, { backgroundColor: score.color }]} accessibilityLabel={`Ocena ${score.score} na 100, ${score.colorLabel}`}>
      <Text style={styles.badgeNumber}>{score.score}</Text>
      <Text style={styles.badgeLabel}>{score.colorLabel}</Text>
    </View>
  );
}

// Jedna pozycja uzasadnienia: „Cukry: dużo …  −20”.
export function ScoreItemRow({ item }: { item: ScoreItem }) {
  const [open, setOpen] = useState(false);
  const positive = item.points > 0;
  return (
    <Pressable onPress={() => setOpen(!open)} style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={styles.rowTitle}>
          {item.label}: <Text style={styles.rowDetail}>{item.detail}</Text>
        </Text>
        <Text style={[styles.points, { color: positive ? COLORS.ok : COLORS.avoid }]}>
          {positive ? '+' : '−'}
          {Math.abs(item.points)}
        </Text>
      </View>
      {open && item.sourceUrl && <SourceLink url={item.sourceUrl} label="Źródło progu" />}
    </Pressable>
  );
}

const LEVEL_TEXT = { ok: 'bez zastrzeżeń', limit: 'ograniczać', avoid: 'lepiej unikać' } as const;

// Jeden składnik. Dotknięcie pokazuje „dlaczego” i źródło.
export function IngredientRow({ ingredient }: { ingredient: ParsedIngredient }) {
  const [open, setOpen] = useState(false);
  const e = ingredient.entry;
  const color = e ? COLORS[e.level] : COLORS.unknown;
  return (
    <Pressable onPress={() => setOpen(!open)} style={styles.row} accessibilityHint="Dotknij, aby zobaczyć wyjaśnienie">
      <View style={styles.rowTop}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.ingredientName}>{ingredient.text}</Text>
        <Text style={[styles.level, { color }]}>{e ? LEVEL_TEXT[e.level] : 'brak oceny'}</Text>
      </View>
      {open && (
        <View style={styles.why}>
          {e ? (
            <>
              <Text style={styles.whyTitle}>{e.name}</Text>
              <Text>{e.reason}</Text>
              <SourceLink url={e.source_url} />
              <Text style={styles.muted}>Sprawdzono: {e.checked_date}</Text>
            </>
          ) : (
            <Text>
              Tego składnika nie ma jeszcze w naszym słowniku. To nie znaczy, że jest bezpieczny ani że jest
              szkodliwy – po prostu go nie oceniamy.
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

export function Disclaimer() {
  return (
    <Text style={styles.disclaimer}>
      Aplikacja nie zastępuje porady lekarza ani dietetyka. Przy alergii zawsze czytaj etykietę na opakowaniu.
    </Text>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, backgroundColor: '#fff', flexGrow: 1 },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.text },
  h2: { fontSize: 18, fontWeight: 'bold', marginTop: 20, marginBottom: 6, color: COLORS.text },
  muted: { color: COLORS.muted, fontSize: 13 },
  card: { backgroundColor: COLORS.card, borderRadius: 10, padding: 14, marginTop: 12 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 12, fontSize: 17, backgroundColor: '#fff' },
  button: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 10, marginTop: 10 },
  buttonText: { textAlign: 'center', fontSize: 16, fontWeight: 'bold' },
  link: { color: COLORS.link, textDecorationLine: 'underline', marginTop: 6 },
  badge: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
  badgeNumber: { color: '#fff', fontSize: 40, fontWeight: 'bold' },
  badgeLabel: { color: '#fff', fontSize: 14 },
  badgeSmall: { color: '#fff', fontSize: 16, textAlign: 'center', fontWeight: 'bold' },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowTitle: { flex: 1, fontWeight: 'bold', color: COLORS.text },
  rowDetail: { fontWeight: 'normal' },
  points: { fontWeight: 'bold', fontSize: 16, minWidth: 40, textAlign: 'right' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  ingredientName: { flex: 1, fontSize: 16, color: COLORS.text },
  level: { fontSize: 13, fontWeight: 'bold' },
  why: { marginTop: 8, marginLeft: 20, gap: 4 },
  whyTitle: { fontWeight: 'bold' },
  disclaimer: { marginTop: 24, fontSize: 12, color: COLORS.muted, textAlign: 'center' },
  error: { color: COLORS.error, fontSize: 16, marginTop: 12 },
});
