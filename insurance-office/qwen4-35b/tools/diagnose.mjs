// Prints everything diagnose(seed) found about the export, the same list the
// build prints and the portal's Data problems page shows, with the reasoning.

import { loadSeed } from '../server/seed.mjs';
import { diagnose } from '../server/diagnose.mjs';

const seed = loadSeed();
const findings = diagnose(seed);

console.log(`${findings.length} things found wrong with the old export\n`);
for (const f of findings) {
  console.log(`[${f.severity}] ${f.title}`);
  console.log(`  ${f.detail}\n`);
}