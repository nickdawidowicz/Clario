// Wspólne elementy wyglądu używane na wielu ekranach.

import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Db } from '../db';
import type { IngredientEntry, Level } from '../ingredients';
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
  note: '#b8860b',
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

// Jedna pozycja uzasadnienia: „Cukry: dużo …  −20”. Dotknięcie pokazuje wyjaśnienie i źródło.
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
      {open && (
        <View style={styles.why}>
          {item.why && <Text>{item.why}</Text>}
          {item.sourceUrl && <SourceLink url={item.sourceUrl} />}
        </View>
      )}
    </Pressable>
  );
}

export const LEVEL_TEXT: Record<Level, string> = {
  ok: 'bez zastrzeżeń',
  note: 'uwaga',
  limit: 'ograniczać',
  avoid: 'lepiej unikać',
};

function levelColor(e: IngredientEntry | null): string {
  return e && e.level ? COLORS[e.level] : COLORS.unknown;
}

function levelLabel(e: IngredientEntry | null): string {
  if (!e) return 'nieznany';
  return e.level ? LEVEL_TEXT[e.level] : 'brak oceny';
}

// Pełne wyjaśnienie składnika: dlaczego, źródła, data sprawdzenia.
function EntryDetails({ entry }: { entry: IngredientEntry }) {
  return (
    <>
      <Text style={styles.whyTitle}>{entry.name}</Text>
      {entry.function && <Text style={styles.muted}>Funkcja: {entry.function}</Text>}
      <Text>{entry.reason}</Text>
      {entry.source_url ? (
        <SourceLink url={entry.source_url} label={entry.source_name ?? 'Źródło'} />
      ) : (
        entry.source_name && <Text style={styles.muted}>Dane: {entry.source_name}</Text>
      )}
      {entry.extra?.map((x, i) => (
        <View key={i} style={{ marginTop: 6 }}>
          <Text>{x.reason}</Text>
          {x.source_url && <SourceLink url={x.source_url} label={x.source_name ?? 'Źródło'} />}
        </View>
      ))}
      {entry.checked_date && <Text style={styles.muted}>Sprawdzono: {entry.checked_date}</Text>}
    </>
  );
}

// Jeden składnik. Od razu widać, czym jest; przy „uwaga/ograniczać/unikać” także dlaczego.
// Dotknięcie pokazuje pełne wyjaśnienie i źródło.
export function IngredientRow({ ingredient }: { ingredient: ParsedIngredient }) {
  const [open, setOpen] = useState(false);
  const e = ingredient.entry;
  const color = levelColor(e);
  const warn = !!e && (e.level === 'note' || e.level === 'limit' || e.level === 'avoid');
  return (
    <Pressable onPress={() => setOpen(!open)} style={styles.row} accessibilityHint="Dotknij, aby zobaczyć wyjaśnienie i źródło">
      <View style={styles.rowTop}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.ingredientName}>{ingredient.text}</Text>
        <Text style={[styles.level, { color }]}>{levelLabel(e)}</Text>
      </View>
      <View style={{ marginLeft: 20 }}>
        {e && e.name.toLowerCase() !== ingredient.text.toLowerCase() && (
          <Text style={styles.muted}>
            {ingredient.fuzzy ? 'Rozpoznano (mimo literówki) jako: ' : '= '}
            {e.name}
          </Text>
        )}
        {e?.function && e.function.toLowerCase() !== e.name.toLowerCase() && (
          <Text style={styles.muted} numberOfLines={open ? undefined : 1}>
            {e.function}
          </Text>
        )}
        {ingredient.fromDatabase && <Text style={styles.muted}>wykryte przez Open Food Facts</Text>}
        {warn && !open && (
          <Text style={{ color: COLORS.text, marginTop: 2 }} numberOfLines={3}>
            {e!.reason}
          </Text>
        )}
      </View>
      {open && (
        <View style={styles.why}>
          {e ? (
            <EntryDetails entry={e} />
          ) : (
            <Text>
              Nie znaleźliśmy tego składnika w naszym słowniku ani w bazach (CosIng, Open Food Facts). To nie znaczy,
              że jest bezpieczny ani że jest szkodliwy – po prostu go nie oceniamy. Jeśli to błąd odczytu, popraw skład.
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

// Karta „Na co uważać”: składniki z poziomem „lepiej unikać”, „ograniczać” i „uwaga” – od najpoważniejszych.
export function WarningsCard({ ingredients }: { ingredients: ParsedIngredient[] }) {
  const order: Record<string, number> = { avoid: 0, limit: 1, note: 2 };
  const seen = new Set<IngredientEntry>();
  const list: IngredientEntry[] = [];
  for (const { entry } of ingredients) {
    if (entry && entry.level && entry.level in order && !seen.has(entry)) {
      seen.add(entry);
      list.push(entry);
    }
  }
  list.sort((a, b) => order[a.level!] - order[b.level!]);
  if (list.length === 0) return null;
  return (
    <View style={[styles.card, { borderLeftWidth: 5, borderLeftColor: levelColor(list[0]) }]}>
      <Text style={{ fontWeight: 'bold', fontSize: 17, color: COLORS.text }}>Na co uważać ({list.length})</Text>
      {list.map((e) => (
        <WarningItem key={e.name} entry={e} />
      ))}
    </View>
  );
}

function WarningItem({ entry }: { entry: IngredientEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen(!open)} style={{ marginTop: 10 }}>
      <Text style={{ fontWeight: 'bold', color: levelColor(entry) }}>
        {LEVEL_TEXT[entry.level!]}: <Text style={{ color: COLORS.text }}>{entry.name}</Text>
      </Text>
      {open ? <EntryDetails entry={entry} /> : <Text numberOfLines={4}>{entry.reason}</Text>}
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
