import fs from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  afterAll,
  beforeAll,
  expect,
  test,
  vi,
} from 'vitest';

import { createReaderPreview } from './readerPreview';

let repoRoot: string;
let output: string;
let port: number;
let preview: ReturnType<typeof createReaderPreview>;
let server: ReturnType<typeof createServer>;
const onInvalidated = vi.fn();

const getRawStatus = (url: string): Promise<number | undefined> => {
  return new Promise((resolve, reject) => {
    const req = request({
      host: '127.0.0.1',
      port,
      path: url,
    }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });

    req.on('error', reject);
    req.end();
  });
};

beforeAll(async () => {
  const tmp = await fs.realpath(tmpdir());
  repoRoot = await fs.mkdtemp(path.join(tmp, 'active-book-reader-'));
  output = path.join(repoRoot, 'dist-book');

  await fs.mkdir(output);
  await fs.writeFile(path.join(repoRoot, 'source.txt'), 'outside');
  await fs.writeFile(path.join(output, 'index.html'), '<script src="./test.js"></script>');
  await fs.writeFile(path.join(output, 'test.js'), 'window.activeBook = true;');
  await fs.writeFile(path.join(output, 'track #%.wav'), '0123456789');

  preview = createReaderPreview(output, onInvalidated);
  server = createServer((req, res) => {
    void preview.serve(req, res).catch(() => res.writeHead(500).end());
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  const address = server.address();

  if (!address || typeof address === 'string') {
    throw new Error('Expected HTTP server port');
  }

  port = address.port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await fs.rm(repoRoot, { recursive: true, force: true });
});

test('only the current successful build can serve HTML and resources, including exact byte ranges', async () => {
  const origin = `http://127.0.0.1:${port}`;

  expect(await getRawStatus('/first/')).toBe(404);
  expect(await preview.publish('first')).toBe('/__active-book/reader/first/');

  const html = await fetch(`${origin}/first/?page=example`);

  expect(html.status).toBe(200);
  expect(html.headers.get('cache-control')).toBe('no-store');
  expect(await html.text()).toContain('src="./test.js"');

  const script = await fetch(`${origin}/first/test.js`, { method: 'HEAD' });

  expect(script.headers.get('content-type')).toContain('javascript');
  expect(await script.text()).toBe('');

  const sound = `${origin}/first/track%20%23%25.wav`;
  const start = await fetch(sound, { headers: { Range: 'bytes=0-0' } });

  expect(start.status).toBe(206);
  expect(start.headers.get('content-range')).toBe('bytes 0-0/10');
  expect(await start.text()).toBe('0');

  const end = await fetch(sound, { headers: { Range: 'bytes=-2' } });

  expect(end.status).toBe(206);
  expect(await end.text()).toBe('89');

  const impossible = await fetch(sound, { headers: { Range: 'bytes=20-' } });

  expect(impossible.status).toBe(416);
  expect(impossible.headers.get('content-range')).toBe('bytes */10');

  preview.invalidate();

  expect(onInvalidated).toHaveBeenCalledWith('first');
  expect(await getRawStatus('/first/test.js')).toBe(404);
  await fs.writeFile(path.join(output, 'index.html'), 'rebuilt');
  await preview.publish('second');

  expect(await getRawStatus('/first/')).toBe(404);
  expect(await (await fetch(`${origin}/second/`)).text()).toBe('rebuilt');

  await fs.writeFile(path.join(output, 'index.html'), 'replaced outside dev server');

  expect(await getRawStatus('/second/test.js')).toBe(404);
  expect(onInvalidated).toHaveBeenCalledWith('second');
});

test('blocks missing files, traversal, and symlinks out of the build output', async () => {
  await fs.symlink(repoRoot, path.join(output, 'linked'), 'junction');

  if (process.platform !== 'win32') {
    await fs.symlink(path.join(repoRoot, 'source.txt'), path.join(output, 'linked.txt'));
  }

  await preview.publish('confined');

  const rejected = [
    'missing.js',
    '../source.txt',
    '%2e%2e/source.txt',
    '%2e%2e%2fsource.txt',
    '..%5csource.txt',
    '%252e%252e/source.txt',
    '%2fsource.txt',
    '%00source.txt',
    'bad%escape',
    'linked/source.txt',
    'linked.txt',
  ];

  for (const filename of rejected) {
    expect(await getRawStatus(`/confined/${filename}`), filename).toBe(404);
  }

  const post = await fetch(`http://127.0.0.1:${port}/confined/test.js`, { method: 'POST' });

  expect(post.status).toBe(405);
});
