import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildBook } from './build/build';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const repoRoot = path.resolve(__dirname, '../../..');

const projectArgument = process.argv[2];
let projectRoot;

if (projectArgument) {
  projectRoot = path.resolve(process.cwd(), projectArgument);
} else {
  projectRoot = path.join(repoRoot, 'example-book');
}

const { outDir, warnings } = await buildBook({ projectRoot, repoRoot });

for (const warningCur of warnings) {
  console.warn(warningCur.message);
}

console.log(`Active Book built to ${outDir}`);
