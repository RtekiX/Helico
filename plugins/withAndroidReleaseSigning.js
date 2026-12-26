'use strict';

const { withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Expo CNG Config Plugin: Android Release Upload Signing
 *
 * Reads signing credentials from Gradle properties (normally ~/.gradle/gradle.properties):
 *   - FLASHGUIDE_UPLOAD_STORE_FILE
 *   - FLASHGUIDE_UPLOAD_STORE_PASSWORD
 *   - FLASHGUIDE_UPLOAD_KEY_ALIAS
 *   - FLASHGUIDE_UPLOAD_KEY_PASSWORD
 *
 * Local signed builds pick up signingConfigs.release automatically.
 * EAS Cloud Builds (which do not set these properties and inject their own signing)
 * remain unaffected. Idempotent across repeated `expo prebuild --clean` runs.
 */
function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== 'groovy') {
      return modConfig;
    }

    let contents = modConfig.modResults.contents;
    if (contents.includes('FLASHGUIDE_UPLOAD_STORE_FILE')) {
      return modConfig;
    }

    // 1. Inject release signingConfig right after debug signingConfig block
    const debugSigningRe = /(signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\})/;
    const releaseSigningBlock = `$1
        release {
            if (project.hasProperty('FLASHGUIDE_UPLOAD_STORE_FILE')) {
                storeFile file(FLASHGUIDE_UPLOAD_STORE_FILE)
                storePassword FLASHGUIDE_UPLOAD_STORE_PASSWORD
                keyAlias FLASHGUIDE_UPLOAD_KEY_ALIAS
                keyPassword FLASHGUIDE_UPLOAD_KEY_PASSWORD
            }
        }`;

    if (debugSigningRe.test(contents)) {
      contents = contents.replace(debugSigningRe, releaseSigningBlock);
    }

    // 2. Point buildTypes.release to signingConfigs.release when configured
    const releaseTypeRe =
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
    if (releaseTypeRe.test(contents)) {
      contents = contents.replace(
        releaseTypeRe,
        "$1signingConfig project.hasProperty('FLASHGUIDE_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug"
      );
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });
}

module.exports = withAndroidReleaseSigning;
