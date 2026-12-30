// Reads every sample statement and compares the result with the one saved the
// first time, in the expected/ folder next to it:
//
// - csv-samples/        anonymized statements only, committed
// - csv-samples/prive/  real statements, ignored by git (their results too)
//
//   npm run test:csv              fails if a statement is no longer read the same way
//   npm run test:csv -- --update  saves the current results as the expected ones

import fs from 'node:fs';
import path from 'node:path';
import { parseTransactionsCsv } from '../src/lib/parseTransactionsCsv.js';

const SAMPLES = path.resolve(import.meta.dirname, '../../csv-samples');
const FOLDERS = ['', 'prive'];
const MAX_SHOWN = 5;
const update = process.argv.includes('--update');

// Paths from csv-samples/
const files = FOLDERS.flatMap((folder) => {
  fs.mkdirSync(path.join(SAMPLES, folder, 'expected'), { recursive: true });
  return fs
    .readdirSync(path.join(SAMPLES, folder))
    .filter((name) => name.toLowerCase().endsWith('.csv'))
    .map((name) => path.join(folder, name));
});
if (files.length === 0) console.log("Aucun fichier CSV dans csv-samples/ : rien n'a été vérifié.");

const summary = ({ transactions, errors }) => {
  const total = transactions.reduce((sum, t) => sum + t.amountCents, 0) / 100;
  return `${transactions.length} transaction(s), total ${total.toFixed(2)} $, ${errors.length} ligne(s) en erreur`;
};

// The rows that differ, position by position
function showDifferences(before, after) {
  const differences = [];
  for (const key of ['transactions', 'errors']) {
    for (let i = 0; i < Math.max(before[key].length, after[key].length); i++) {
      const [a, b] = [JSON.stringify(before[key][i]), JSON.stringify(after[key][i])];
      if (a !== b) differences.push(`    avant : ${a ?? '(rien)'}\n    après : ${b ?? '(rien)'}`);
    }
  }
  console.log(differences.slice(0, MAX_SHOWN).join('\n'));
  if (differences.length > MAX_SHOWN) console.log(`    … et ${differences.length - MAX_SHOWN} autre(s) différence(s)`);
}

let failed = 0;
for (const name of files) {
  const result = parseTransactionsCsv(fs.readFileSync(path.join(SAMPLES, name), 'utf8'));
  const expectedFile = path.join(SAMPLES, path.dirname(name), 'expected', `${path.basename(name)}.json`);
  const json = `${JSON.stringify(result, null, 2)}\n`;
  const known = fs.existsSync(expectedFile);

  if (known && fs.readFileSync(expectedFile, 'utf8') === json) {
    console.log(`✓ ${name} : ${summary(result)}`);
  } else if (!known || update) {
    fs.writeFileSync(expectedFile, json);
    console.log(`+ ${name} : résultat enregistré, à vérifier — ${summary(result)}`);
    for (const e of result.errors.slice(0, MAX_SHOWN)) console.log(`    ligne ${e.line} : ${e.error}`);
  } else {
    failed++;
    const before = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
    console.log(`✗ ${name} : résultat différent\n    avant : ${summary(before)}\n    après : ${summary(result)}`);
    showDifferences(before, result);
  }
}

if (failed > 0) {
  console.log(`\n${failed} fichier(s) lus différemment. Si c'est voulu : npm run test:csv -- --update`);
  process.exitCode = 1;
}
