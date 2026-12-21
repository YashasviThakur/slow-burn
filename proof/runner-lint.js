import { ESLint } from 'eslint';
import { readFile, writeFile } from 'node:fs/promises';

// Include runner imports in the existing Scout report. Keep the paths repo-relative.
const path = 'proof/run.js';
const lint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: {rules: {'no-unused-vars': ['warn', {args:'none', caughtErrors:'none'}]}}
});
const [{messages}] = await lint.lintFiles([path]);
if (messages.some(m => m.fatal)) throw Error('Cannot parse runner');
const file = 'runs/sonar-ci/sonar-eslint.json';
const report = JSON.parse(await readFile(file, 'utf8'));
if (messages.length) report.push({filePath:path, messages});
console.log(JSON.stringify({filePath:path, messages}));
await writeFile(file, JSON.stringify(report));
