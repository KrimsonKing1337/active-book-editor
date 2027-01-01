import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const testFiles = [
  'tests/book-runtime/bookRuntime.browser.test.ts',
  'tests/book-runtime/bookAudio.browser.test.ts',
  'tests/book-runtime/textAudioActions.browser.test.ts',
  'tests/book-runtime/readerPreview.browser.test.ts',
  'tests/book-runtime/bookAppearance.browser.test.ts',
  'tests/book-runtime/textFormatting.browser.test.ts',
  'tests/book-runtime/blockFormatting.browser.test.ts',
  'tests/book-runtime/textPresets.browser.test.ts',
  'tests/book-runtime/storyWindows.browser.test.ts',
  'tests/book-runtime/storyWindowMedia.browser.test.ts',
  'tests/book-runtime/windowMediaAuthoring.browser.test.ts',
  'tests/book-runtime/segments.browser.test.ts',
  'tests/book-runtime/segmentContent.browser.test.ts',
  'tests/book-runtime/segmentAuthoring.browser.test.ts',
  'tests/book-runtime/segmentEffects.browser.test.ts',
];

const args = [
  '--import',
  'tsx',
  '--test',
  '--test-concurrency=1',
  ...testFiles,
  ...process.argv.slice(2),
];

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

const result = spawnSync(process.execPath, args, {
  cwd: repoRoot,
  stdio: 'inherit',
});

if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;
