// Główny układ: baza danych dla wszystkich ekranów + nawigacja (stos ekranów).

import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { DB_NAME, Db, migrate } from '../db';
import { getDictionary } from '../ingredients';

export default function RootLayout() {
  // Słowniki (24 tys. nazw) budujemy chwilę po starcie, a nie dopiero przy pierwszym wyniku –
  // wtedy pierwszy skan nie „zamraża” ekranu na czas budowania.
  useEffect(() => {
    const timer = setTimeout(() => {
      getDictionary('food');
      getDictionary('cosmetic');
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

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
