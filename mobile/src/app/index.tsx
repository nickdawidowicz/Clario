// Ekran 1: skaner. Kod kreskowy z aparatu, wpisany ręcznie albo zdjęcie/wpisanie składu.

import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, COLORS, Disclaimer, styles } from '../components/ui';
import { TAGLINE } from '../config';
import { normalizeBarcode } from '../sources';

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(false); // aparat działa tylko, gdy ekran jest widoczny
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const busy = useRef(false); // chroni przed wielokrotnym odczytem tego samego kodu

  // Po powrocie na ten ekran: włącz aparat i pozwól skanować ponownie.
  useFocusEffect(
    useCallback(() => {
      busy.current = false;
      setActive(true);
      return () => setActive(false);
    }, []),
  );

  function openResult(rawCode: string) {
    const clean = normalizeBarcode(rawCode);
    if (!clean) {
      setCodeError('Kod kreskowy to 8–14 cyfr.');
      return;
    }
    setCodeError(null);
    busy.current = true;
    router.push({ pathname: '/result', params: { code: clean } });
  }

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text style={local.tagline}>{TAGLINE}</Text>
      <View style={local.cameraBox}>
        {!permission ? (
          <Text style={local.cameraText}>Sprawdzam dostęp do aparatu…</Text>
        ) : !permission.granted ? (
          <View style={local.center}>
            <Text style={local.cameraText}>Aby skanować kody, zezwól na użycie aparatu.</Text>
            <Button title="Zezwól na aparat" onPress={requestPermission} />
          </View>
        ) : active ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={({ data }) => {
              if (!busy.current && normalizeBarcode(data)) openResult(data);
            }}
          />
        ) : null}
        {permission?.granted && <View style={local.frame} pointerEvents="none" />}
      </View>
      <Text style={[styles.muted, { textAlign: 'center', marginTop: 6 }]}>Skieruj aparat na kod kreskowy produktu</Text>

      <Text style={styles.h2}>Albo wpisz kod</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="np. 5900017078731"
          keyboardType="number-pad"
          value={code}
          onChangeText={setCode}
          onSubmitEditing={() => openResult(code)}
          returnKeyType="search"
        />
      </View>
      {codeError && <Text style={styles.error}>{codeError}</Text>}
      <Button title="Sprawdź kod" onPress={() => openResult(code)} />

      <Text style={styles.h2}>Nie ma kodu albo produktu w bazie?</Text>
      <Button title="📷  Zrób zdjęcie składu" kind="secondary" onPress={() => router.push({ pathname: '/text', params: { photo: '1' } })} />
      <Button title="✏️  Wpisz skład ręcznie" kind="secondary" onPress={() => router.push('/text')} />

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 20 }}>
        <View style={{ flex: 1 }}>
          <Button title="Historia" kind="secondary" onPress={() => router.push('/history')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Ustawienia" kind="secondary" onPress={() => router.push('/settings')} />
        </View>
      </View>

      <Disclaimer />
    </ScrollView>
  );
}

const local = StyleSheet.create({
  tagline: { fontSize: 17, fontWeight: 'bold', color: COLORS.green, textAlign: 'center', marginBottom: 12 },
  cameraBox: {
    height: 260,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#222',
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: { padding: 16, alignItems: 'stretch', width: '100%' },
  cameraText: { color: '#fff', textAlign: 'center', fontSize: 16 },
  frame: {
    position: 'absolute',
    width: '80%',
    height: 110,
    borderWidth: 3,
    borderColor: COLORS.green,
    borderRadius: 8,
  },
});
