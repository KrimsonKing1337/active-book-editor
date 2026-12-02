import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

import {
  checkRebuiltReader,
  firstPageTitle,
  openReader,
  verifyPreviewResources,
} from './readerPreviewWorkflow';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const fixture = path.join(repoRoot, 'tests/fixtures/multipage-book');
const fixtureFiles = [
  'book.json',
  'package.json',
  'assets/tone.wav',
  'assets/movie.webm',
  'assets/range-pattern.svg',
  'assets/img/poster-default.png',
  'dependencies/fixture-parts.tgz',
];

const seedProject = async (editor: Page) => {
  const files = await Promise.all(fixtureFiles.map(async (filename) => {
    const data = await readFile(path.join(fixture, filename));

    return { filename, bytes: [...data] };
  }));

  await editor.addInitScript(`(() => {
    const files = ${JSON.stringify(files)};
    const prepared = (async () => {
      const storage = await navigator.storage.getDirectory();
      const project = await storage.getDirectoryHandle('built-editor-book', { create: true });
      for (const file of files) {
        const segments = file.filename.split('/');
        let parent = project;
        for (const segment of segments.slice(0, -1)) {
          parent = await parent.getDirectoryHandle(segment, { create: true });
        }
        const handle = await parent.getFileHandle(segments.at(-1), { create: true });
        const writable = await handle.createWritable();
        await writable.write(new Uint8Array(file.bytes));
        await writable.close();
      }
      return project;
    })();
    Object.defineProperty(window, 'showDirectoryPicker', { value: () => prepared });
  })();`);
};

const storedBook = (editor: Page) => editor.evaluate(async () => {
  const storage = await navigator.storage.getDirectory();
  const project = await storage.getDirectoryHandle('built-editor-book');
  const handle = await project.getFileHandle('book.json');
  const file = await handle.getFile();

  return { text: await file.text(), lastModified: file.lastModified };
});

test('opens and rebuilds the real Reader without leaving Editor or saving on open', async (context) => {
  const server = await createServer({
    configFile: path.join(repoRoot, 'apps/editor/vite.config.ts'),
    configLoader: 'runner',
    root: path.join(repoRoot, 'apps/editor'),
    server: { host: '127.0.0.1', port: 0 },
  });
  context.after(() => server.close());
  await server.listen();

  const address = server.httpServer?.address();

  assert(address && typeof address !== 'string');

  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });

  context.after(() => browser.close());

  const editor = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  editor.on('dialog', (dialog) => dialog.accept());
  await editor.context().route('**/favicon.ico', (route) => route.fulfill({ status: 204 }));
  await seedProject(editor);
  await editor.goto(`http://127.0.0.1:${address.port}/`);
  await editor.getByRole('button', { name: 'Открыть проект', exact: true }).click();
  await editor.getByText(firstPageTitle, { exact: true }).waitFor();

  const readerButton = editor.getByRole('button', { name: 'Открыть собранную книгу', exact: true });

  assert(await readerButton.isDisabled());
  await editor.getByText('Сначала соберите книгу.', { exact: true }).waitFor();

  let builds = 0;
  editor.on('request', (request) => {
    if (new URL(request.url()).pathname === '/__active-book/build/complete') {
      builds += 1;
    }
  });
  await editor.getByRole('button', { name: 'Собрать книгу', exact: true }).click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor({ timeout: 60000 });

  const saved = await storedBook(editor);
  const reader = await openReader(editor);
  const firstUrl = reader.url();

  assert.deepEqual(await storedBook(editor), saved);
  await verifyPreviewResources(reader, repoRoot);
  await reader.getByRole('button', { name: 'Начать читать', exact: true }).click();
  await reader.getByText(firstPageTitle, { exact: true }).waitFor();
  await reader.getByTestId('native-visual').waitFor();
  await reader.locator('[data-testid="custom-badge"][data-audio-alpha="true"]').waitFor();
  await reader.getByTestId('custom-badge').click();
  await reader.getByText('Кастомная вставка: 1', { exact: true }).waitFor();
  await reader.close();

  await checkRebuiltReader(editor, firstUrl);
  assert.equal(builds, 3);
});
