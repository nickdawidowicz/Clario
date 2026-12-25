// Główny układ: baza danych dla wszystkich ekranów + nawigacja (stos ekranów).

import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { DB_NAME, Db, migrate } from '../db';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={(db) => migrate(db as unknown as Db)}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: '#2e7d32', headerBackTitle: 'Wróć' }}>
        <Stack.Screen name="index" options={{ title: 'Clario' }} />
        <Stack.Screen name="text" options={{ title: 'Skład produktu' }} />
        <Stack.Screen name="result" options={{ title: 'Wynik' }} />
        <Stack.Screen name="history" options={{ title: 'Historia' }} />
        <Stack.Screen name="settings" options={{ title: 'Ustawienia i dane' }} />
      </Stack>
    </SQLiteProvider>
  );
}
