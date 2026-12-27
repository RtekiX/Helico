import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_SIZES = new Set([64, 52, 28, 20, 17, 14, 12, 11]);
const ROOT = process.cwd();

function collectFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...collectFiles(full));
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(full);
  }
  return out;
}

const files = [
  path.join(ROOT, 'App.tsx'),
  ...collectFiles(path.join(ROOT, 'src')),
].filter((f) => fs.existsSync(f));

const violations = {
  legacyTokens: [],
  cedarMist: [],
  weight500: [],
  weight700: [],
  offScaleSizes: [],
  hardcodedTokyoUI: [],
  lotteryCopyUI: [],
};

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const text = fs.readFileSync(file, 'utf8');
  const isUI =
    rel === 'App.tsx' ||
    rel.startsWith('src/screens/') ||
    rel.startsWith('src/components/') ||
    rel.startsWith('src/ui/');

  const matchAllCount = (re) => (text.match(re) || []).length;

  const leg = matchAllCount(
    /\b(mineralCanvas|mineralInk|mineralGlaze|opticalCanvas|opticalInk|spectral|typeScale\.|soraCanvas|soraInk|soraAccent|soraTwilight|soraSemantics|soraShadows|soraRadii)\b/g
  );
  if (leg > 0) violations.legacyTokens.push(`${rel} (${leg})`);

  const mist = matchAllCount(/\bcedarMist\b/g);
  if (mist > 0) violations.cedarMist.push(`${rel} (${mist})`);

  const w5 = matchAllCount(
    /\b(uiMedium|monoMedium|displayMedium)\b|fontWeight:\s*['"]500['"]/g
  );
  if (w5 > 0) violations.weight500.push(`${rel} (${w5})`);

  const w7 = matchAllCount(/fontWeight:\s*['"][789]00['"]|fontWeight="[789]00"/g);
  if (w7 > 0) violations.weight700.push(`${rel} (${w7})`);

  const sizeRegex = /fontSize:\s*([0-9]+(?:\.[0-9]+)?)/g;
  let m;
  while ((m = sizeRegex.exec(text)) !== null) {
    const val = Number(m[1]);
    if (!ALLOWED_SIZES.has(val)) {
      violations.offScaleSizes.push(`${rel}: ${val}`);
    }
  }

  if (isUI && rel !== 'src/components/DesignSpecimenSheet.tsx') {
    const tokyo = matchAllCount(/['"]东京['"]/g);
    if (tokyo > 0) violations.hardcodedTokyoUI.push(`${rel} (${tokyo})`);

    const lottery = matchAllCount(/待抽|中选|出票|免票/g);
    if (lottery > 0) violations.lotteryCopyUI.push(`${rel} (${lottery})`);
  }
}

let failed = false;
console.log('=== Soraori v8.1.0 Token Audit ===');
console.log(`Scanned ${files.length} files.`);
for (const [key, list] of Object.entries(violations)) {
  const status = list.length === 0 ? 'PASS' : 'FAIL';
  if (list.length > 0) failed = true;
  console.log(`[${status}] ${key}: ${list.length}`);
  if (list.length > 0) {
    for (const item of list.slice(0, 20)) console.log(`  - ${item}`);
    if (list.length > 20) console.log(`  ... +${list.length - 20} more`);
  }
}

if (failed) {
  process.exit(1);
}
console.log('All Soraori v8.1.0 token invariants passed.');
