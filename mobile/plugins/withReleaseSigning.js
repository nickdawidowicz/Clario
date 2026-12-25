// Config plugin Expo: podpisywanie wersji release (APK i AAB) Twoim kluczem.
//
// Klucz i hasła NIE są w repozytorium. Gradle czyta je z pliku ~/.gradle/gradle.properties
// (w Twoim katalogu domowym) albo ze zmiennych środowiskowych:
//   CLARIO_UPLOAD_STORE_FILE=/pełna/ścieżka/clario-upload.keystore
//   CLARIO_UPLOAD_STORE_PASSWORD=...
//   CLARIO_UPLOAD_KEY_ALIAS=clario
//   CLARIO_UPLOAD_KEY_PASSWORD=...
// Gdy ich brak, release jest podpisywany kluczem debug (do testów, nie do Google Play).

const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// clario-release-signing';

const SIGNING_CONFIG = `
        release { ${MARKER}
            def storeFilePath = findProperty('CLARIO_UPLOAD_STORE_FILE') ?: System.getenv('CLARIO_UPLOAD_STORE_FILE')
            if (storeFilePath) {
                storeFile file(storeFilePath)
                storePassword findProperty('CLARIO_UPLOAD_STORE_PASSWORD') ?: System.getenv('CLARIO_UPLOAD_STORE_PASSWORD')
                keyAlias findProperty('CLARIO_UPLOAD_KEY_ALIAS') ?: System.getenv('CLARIO_UPLOAD_KEY_ALIAS')
                keyPassword findProperty('CLARIO_UPLOAD_KEY_PASSWORD') ?: System.getenv('CLARIO_UPLOAD_KEY_PASSWORD')
            }
        }`;

function addSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  // 1. Dodaj konfigurację „release” obok „debug” w signingConfigs { ... }.
  gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING_CONFIG}`);

  // 2. W buildTypes.release użyj klucza release, jeśli jest ustawiony (inaczej debug).
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    `$1signingConfig signingConfigs.release.storeFile ? signingConfigs.release : signingConfigs.debug`,
  );
  return gradle;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addSigning(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.addSigning = addSigning; // dla testów
