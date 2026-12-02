import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  afterAll,
  beforeAll,
  expect,
  test,
} from 'vitest';

import { createReaderPreview } from './readerPreview';

let root: string;
let preview: ReturnType<typeof createReaderPreview>;

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(tmpdir(), 'active-book-reader-'));
  await fs.writeFile(path.join(root, 'index.html'), '<script src="./test.js"></script>');
  await fs.writeFile(path.join(root, 'test.js'), 'window.activeBook = true;');
  await fs.writeFile(path.join(root, 'track.wav'), '0123456789');

  preview = createReaderPreview(root);
});

afterAll(async () => {
  await preview.close();

  await fs.rm(root, { recursive: true, force: true });
});

test('Vite serves the current output, reuses its port and disables incomplete builds', async () => {
  const url = await preview.open();
  const entry = await fetch(url);

  expect(new URL(url).hostname).toBe('127.0.0.1');
  expect(entry.status).toBe(200);
  expect(entry.headers.get('cache-control')).toBe('no-store');
  expect(await entry.text()).toContain('src="./test.js"');

  const sound = new URL('track.wav', url);
  const range = await fetch(sound, { headers: { Range: 'bytes=0-1' } });

  expect(range.status).toBe(206);
  expect(await range.text()).toBe('01');
  expect((await fetch(new URL('missing.js', url))).status).toBe(404);

  preview.setAvailable(false);
  expect((await fetch(url)).status).toBe(503);

  await fs.writeFile(path.join(root, 'index.html'), 'rebuilt');
  await preview.restore();
  expect(await preview.open()).toBe(url);
  expect(await (await fetch(url)).text()).toBe('rebuilt');
});

test('does not publish an output with symlinks', async () => {
  preview.setAvailable(false);

  const link = path.join(root, 'linked');
  await fs.symlink(tmpdir(), link, 'junction');

  try {
    await expect(preview.open()).rejects.toThrow('символические ссылки');
  } finally {
    await fs.rm(link, { force: true });
  }
});
