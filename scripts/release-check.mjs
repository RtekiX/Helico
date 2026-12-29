import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const errors = [];
const checks = [];

function pass(label, detail = '') {
  checks.push({ ok: true, label, detail });
  console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ''}`);
}

function fail(label, detail = '') {
  errors.push(`${label}: ${detail}`);
  console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
}

function readJson(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing file: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

function runStep(label, cmd) {
  console.log(`\n==> ${label}: ${cmd}`);
  try {
    execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
    pass(label);
    return true;
  } catch {
    fail(label, `Command failed: ${cmd}`);
    return false;
  }
}

// 1. Metadata & version sync
const appJson = readJson('app.json');
const pkgJson = readJson('package.json');
const easJson = readJson('eas.json');
const expo = appJson.expo ?? {};

if (expo.version && expo.version === pkgJson.version) {
  pass('Version sync', `app.json & package.json == ${expo.version}`);
} else {
  fail('Version sync', `app.json=${expo.version} vs package.json=${pkgJson.version}`);
}

// 2. Native identifiers
const androidPkg = expo.android?.package;
const versionCode = expo.android?.versionCode;
const iosBundle = expo.ios?.bundleIdentifier;

if (typeof androidPkg === 'string' && /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(androidPkg)) {
  pass('android.package', androidPkg);
} else {
  fail('android.package', `Invalid or missing: ${String(androidPkg)}`);
}

if (Number.isInteger(versionCode) && versionCode >= 1) {
  pass('android.versionCode', String(versionCode));
} else {
  fail('android.versionCode', `Must be integer >= 1, got: ${String(versionCode)}`);
}

if (typeof iosBundle === 'string' && /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/i.test(iosBundle)) {
  pass('ios.bundleIdentifier', iosBundle);
} else {
  fail('ios.bundleIdentifier', `Invalid or missing: ${String(iosBundle)}`);
}

// 3. Minimal-permission policy (expo-image-picker must block CAMERA & RECORD_AUDIO)
const plugins = Array.isArray(expo.plugins) ? expo.plugins : [];
const pickerPlugin = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-image-picker');
if (
  pickerPlugin &&
  pickerPlugin[1]?.cameraPermission === false &&
  pickerPlugin[1]?.microphonePermission === false
) {
  pass('Android minimal permissions', 'CAMERA=false, RECORD_AUDIO=false');
} else {
  fail(
    'Android minimal permissions',
    'expo-image-picker plugin must set cameraPermission: false and microphonePermission: false'
  );
}

// 4. Signing config plugin registered
const hasSigningPlugin = plugins.some(
  (p) =>
    p === './plugins/withAndroidReleaseSigning' ||
    (Array.isArray(p) && p[0] === './plugins/withAndroidReleaseSigning')
);
if (hasSigningPlugin && fs.existsSync(path.join(ROOT, 'plugins/withAndroidReleaseSigning.js'))) {
  pass('Signing config plugin', 'plugins/withAndroidReleaseSigning.js');
} else {
  fail('Signing config plugin', 'Missing ./plugins/withAndroidReleaseSigning in app.json or disk');
}

// 5. Required brand icon & splash assets
const requiredAssets = [
  'assets/icon.png',
  'assets/android-icon-foreground.png',
  'assets/android-icon-background.png',
  'assets/android-icon-monochrome.png',
  'assets/splash-icon.png',
  'assets/favicon.png',
];
const missingAssets = requiredAssets.filter(
  (rel) => !fs.existsSync(path.join(ROOT, rel)) || fs.statSync(path.join(ROOT, rel)).size < 100
);
if (missingAssets.length === 0) {
  pass('Brand icon & splash assets', `${requiredAssets.length}/${requiredAssets.length} present`);
} else {
  fail('Brand icon & splash assets', `Missing or empty: ${missingAssets.join(', ')}`);
}

// 6. Valid eas.json build profiles
const buildProfiles = easJson.build ?? {};
if (buildProfiles.preview && buildProfiles['release-apk'] && buildProfiles.production) {
  pass('eas.json profiles', Object.keys(buildProfiles).join(', '));
} else {
  fail('eas.json profiles', 'Expected preview, release-apk, and production profiles');
}

// 7. Secret & binary protection in .gitignore
const gitignorePath = path.join(ROOT, '.gitignore');
const gitignore = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
const requiredIgnoreRules = ['*.keystore', 'credentials.json', 'releases/*.apk', '/android'];
const missingRules = requiredIgnoreRules.filter((rule) => !gitignore.includes(rule));
if (missingRules.length === 0) {
  pass('.gitignore protections', requiredIgnoreRules.join(', '));
} else {
  fail('.gitignore protections', `Missing rules: ${missingRules.join(', ')}`);
}

// 8. Design token audit + static checks + Android JS bundle export
runStep('Soraori v8.1.0 token audit', 'npm run audit:tokens');
runStep('TypeScript typecheck', 'npx tsc --noEmit');
runStep('ESLint (no cache)', 'npx eslint . --no-cache');

const outDir = path.join(ROOT, '.release-bundle-check');
try {
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  runStep(
    'Android JS bundle export',
    'npx expo export --platform android --output-dir .release-bundle-check'
  );
} finally {
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

console.log('\n========================================');
console.log(`Release Check Summary: ${checks.length} passed, ${errors.length} failed`);
if (errors.length > 0) {
  console.error('Errors:\n - ' + errors.join('\n - '));
  process.exit(1);
}
console.log('ALL RELEASE PREFLIGHT CHECKS PASSED.');
