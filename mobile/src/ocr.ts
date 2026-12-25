// Rozpoznawanie tekstu ze zdjęcia NA TELEFONIE (Google ML Kit, model wbudowany w aplikację).
// Zdjęcie nigdzie nie jest wysyłane.
//
// W Expo Go tego modułu nie ma (Expo Go ma tylko wbudowane moduły) – wtedy isOcrAvailable() = false
// i aplikacja proponuje wpisanie składu ręcznie. Działa w zbudowanym APK.

import { requireOptionalNativeModule } from 'expo';

type OcrModule = {
  recognizeText(uri: string): Promise<{ text: string }>;
};

// null, gdy modułu natywnego nie ma (Expo Go).
const native = requireOptionalNativeModule<OcrModule>('ExpoMlkitOcr');

export function isOcrAvailable(): boolean {
  return native !== null;
}

// Zwraca rozpoznany tekst ze zdjęcia (plik na telefonie).
export async function recognizeText(imageUri: string): Promise<string> {
  if (!native) {
    throw new Error('Rozpoznawanie tekstu nie działa w Expo Go. Wpisz skład ręcznie.');
  }
  const result = await native.recognizeText(imageUri);
  return cleanOcrText(result.text);
}

// Porządkuje tekst z OCR: łączy linie w jeden ciąg, zostawia przecinki.
export function cleanOcrText(text: string): string {
  return text
    .replace(/-\s*\n\s*/g, '') // wyraz przeniesiony do nowej linii
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
