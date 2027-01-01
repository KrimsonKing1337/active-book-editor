import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  copyFile,
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { Page } from 'playwright';

import type { AuthoredEffect, BookContentDocument } from '@active-book/types';

import { buildBook } from '../../packages/book-builder/src/build/build';

import {
  holdResource,
  openMediaReader,
  prepareMediaProject,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';

type Voice = {
  stopped: boolean;
  offset: number;
};

type SegmentTrace = {
  voices: Voice[];
  motors: number[];
  torch: boolean[];
  cameras: number;
  releasedTracks: number;
  grantCamera: () => void;
};

declare global {
  interface Window {
    segmentTrace: SegmentTrace;
  }
}

const mockEffects = async (page: Page) => {
  const script = fileURLToPath(new URL('./segmentEffects.browserSetup.js', import.meta.url));

  await page.addInitScript({ path: script });
};

const prepareBook = async (directory: string) => {
  await mkdir(path.join(directory, 'assets'));
  await mkdir(path.join(directory, 'dependencies'));
  const fixtures = path.join(repoRoot, 'tests/fixtures');
  const shared = path.join(fixtures, 'multipage-book');

  await copyFile(path.join(fixtures, 'segment-effects/book.json'), path.join(directory, 'book.json'));
  await copyFile(path.join(shared, 'assets/tone.wav'), path.join(directory, 'assets/tone.wav'));
  await copyFile(path.join(shared, 'package.json'), path.join(directory, 'package.json'));
  await copyFile(
    path.join(shared, 'dependencies/fixture-parts.tgz'),
    path.join(directory, 'dependencies/fixture-parts.tgz'),
  );

  const outDir = path.join(directory, 'dist');

  await buildBook({
    projectRoot: directory,
    repoRoot,
    outDir,
  });

  return outDir;
};

const clearingVisualId = '62d45b74-09cf-4ba7-8bee-c9b4cbe6bb50';
const groveVisualId = 'ac2d6c6d-2344-45ee-a94c-8fd2ba2b6ab1';
const independentVisualId = 'c99bdf61-5074-4c28-9a7a-f542fd1a700c';

const description = 'plays mixed segment effects with scoped ownership and independent transitions';

test(description, { timeout: 90_000 }, async (context) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'active-book-segment-effects-'));

  context.after(() => rm(directory, { force: true, recursive: true }));

  const output = await prepareBook(directory);
  const origin = await serveMediaBook(context, output);
  const reader = await openMediaReader(context, { origin, configurePage: mockEffects });
  const narrative = reader.locator('#narrative');
  const button = (name: string) => narrative.getByRole('button', { name, exact: true });
  const visual = (id: string) => reader.locator(`[data-visual-surface="${id}"]`);
  const native = reader.getByTestId('native-visual');
  const customStarted = native.filter({ hasText: /^1$/u });

  await visual(clearingVisualId).waitFor();
  await customStarted.waitFor();
  const nativeInstance = await native.getAttribute('data-instance');

  assert(nativeInstance);
  await reader.waitForFunction(() => window.segmentTrace.voices.length === 2);
  await reader.waitForFunction(() => window.segmentTrace.motors.includes(18002));
  assert.equal(await button('Выбрать сегмент 1').getAttribute('aria-pressed'), 'true');
  assert.equal(await visual(groveVisualId).isVisible(), false);
  assert.equal(await visual(independentVisualId).isVisible(), true);
  assert.deepEqual(await reader.evaluate(() => window.segmentTrace.motors), [18001, 18002]);

  await button('Выбрать сегмент 1').click();
  assert.equal(await customStarted.count(), 1);
  assert.equal(await reader.evaluate(() => window.segmentTrace.voices.length), 2);

  const observed = await narrative.evaluate(async (element, id) => {
    const stream = element.querySelector<HTMLButtonElement>('[data-book-segment="stream"] > button');
    const grove = element.querySelector<HTMLButtonElement>('[data-book-segment="grove"] > button');
    const visual = document.querySelector<HTMLElement>(`[data-visual-surface="${id}"]`);

    if (!stream || !grove || !visual) {
      throw new Error('Missing segment controls or visual surface');
    }

    return new Promise<boolean>((resolve) => {
      const observer = new MutationObserver(() => {
        if (visual.style.visibility !== 'hidden') {
          observer.disconnect();
          const outgoingAudio = window.segmentTrace.voices.some(({ stopped }) => !stopped);

          resolve(outgoingAudio);
        }
      });

      observer.observe(visual, { attributes: true, attributeFilter: ['style'] });
      stream.click();
      grove.click();
    });
  }, groveVisualId);

  assert.equal(observed, true);
  await visual(groveVisualId).waitFor();
  await native.waitFor({ state: 'hidden' });
  assert.equal(await native.textContent(), '0');
  assert.equal(await native.getAttribute('data-instance'), nativeInstance);
  await reader.waitForFunction(() => window.segmentTrace.voices.length === 3);
  assert.deepEqual(await reader.evaluate(() => window.segmentTrace.voices), [
    { stopped: true, offset: 0 },
    { stopped: true, offset: 0 },
    { stopped: false, offset: 0 },
  ]);
  assert.deepEqual(await reader.evaluate(() => window.segmentTrace.motors), [
    18001,
    18002,
    0,
  ]);

  await reader.waitForFunction(() => window.segmentTrace.cameras === 1);
  await reader.evaluate(() => window.segmentTrace.grantCamera());
  await reader.waitForFunction(() => window.segmentTrace.releasedTracks === 1);
  assert.deepEqual(await reader.evaluate(() => window.segmentTrace.torch), []);

  await button('Выбрать сегмент 2').press('Enter');
  await reader.waitForFunction(() => window.segmentTrace.torch.includes(true));
  await button('Выбрать сегмент 4').click();
  await reader.waitForFunction(() => window.segmentTrace.torch.includes(false));
  await reader.waitForFunction(() => window.segmentTrace.voices.every(({ stopped }) => stopped));
  assert.equal(await visual(independentVisualId).isVisible(), true);

  await button('Выбрать сегмент 1').click();
  await customStarted.waitFor();
  assert.equal(await native.getAttribute('data-instance'), nativeInstance);

  await narrative.focus();
  await reader.keyboard.press('ArrowRight');
  await button('Выбрать сегмент 1').waitFor();
  await native.waitFor();
  assert.equal(await native.textContent(), '0');
  assert.equal(await button('Выбрать сегмент 1').getAttribute('aria-pressed'), 'false');
  assert.equal(await visual(independentVisualId).isVisible(), true);

  await reader.keyboard.press('ArrowLeft');
  await button('Выбрать сегмент 1').waitFor();
  await customStarted.waitFor();
  await visual(clearingVisualId).waitFor();
  await reader.waitForFunction(() => window.segmentTrace.voices.slice(-2).every(({ stopped }) => !stopped));
  assert.equal(await button('Выбрать сегмент 1').getAttribute('aria-pressed'), 'true');
});

test('prepares every segment background and switches without an empty frame or a new request', async (context) => {
  const projectRoot = await prepareMediaProject(context);
  const outDir = path.join(projectRoot, 'dist');
  const sources = [
    'wide.svg',
    'small.svg',
    'last.svg',
  ];
  await copyFile(path.join(projectRoot, 'assets/wide.svg'), path.join(projectRoot, 'assets/last.svg'));

  const effects: AuthoredEffect[] = [];
  const content: BookContentDocument['content'] = [];

  for (const [index, filename] of sources.entries()) {
    const id = randomUUID();
    const label = `Фон ${index + 1}`;

    effects.push({
      id,
      name: label,
      kind: 'visual',
      pageIds: ['backgrounds'],
      options: {
        definitionId: 'builtin.background',
        params: {
          kind: 'image',
          image: {
            id,
            src: `assets/${filename}`,
            style: { objectFit: 'cover' },
          },
        },
        placement: { region: 'storyViewport' },
        depth: { plane: 'background', order: 0 },
      },
    });
    content.push({
      type: 'segment',
      attrs: {
        id,
        label,
        isInitial: index === 0,
        effectIds: [id],
      },
      content: [{ type: 'paragraph' }],
    });
  }

  const authoredDocument: BookContentDocument = { type: 'doc', content };
  const book = {
    type: 'book',
    pages: [{ id: 'backgrounds', document: authoredDocument }],
    effects,
    effectFolders: [],
    textPresets: [],
  };
  await writeFile(path.join(projectRoot, 'book.json'), JSON.stringify(book));
  await buildBook({
    projectRoot,
    repoRoot,
    outDir,
  });

  const origin = await serveMediaBook(context, outDir);
  const requests: string[] = [];
  let hidden: Awaited<ReturnType<typeof holdResource>> | undefined;

  const reader = await openMediaReader(context, {
    origin,
    configurePage: async (page) => {
      page.on('request', (request) => {
        const name = new URL(request.url()).pathname.split('/').pop();

        if (name && sources.includes(name)) {
          requests.push(name);
        }
      });
      hidden = await holdResource(page, '**/assets/last.svg');
    },
  });
  assert(hidden);
  const story = reader.locator('[data-story-content]');
  const selector = '[data-visual-surface] img';

  try {
    await hidden.requested;
    await reader.waitForFunction((query) => {
      const images = Array.from(document.querySelectorAll<HTMLImageElement>(query));

      return images.filter((image) => image.naturalWidth > 0).length === 2;
    }, selector);
    assert.equal(await story.getAttribute('aria-busy'), 'true');
  } finally {
    hidden.release();
  }

  await reader.locator('[data-story-content][aria-busy="false"]').waitFor();
  await reader.locator('[data-book-segment] [aria-pressed="true"]').waitFor();
  const result = await reader.evaluate(async (query) => {
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(query));
    const controls = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-book-segment] > button'));
    const frames: string[][] = [];

    for (let index = 0; index < 12; index += 1) {
      if (index < 9) {
        controls[index % 3].click();
      } else {
        for (const buttonCur of controls) {
          buttonCur.click();
        }
      }

      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const visible = images.filter((image) => {
        return image.isConnected && getComputedStyle(image).visibility === 'visible';
      });
      const names = visible.map((image) => image.src.split('/').at(-1) ?? '');

      frames.push(names);
    }

    return {
      frames,
      retained: images.every((image) => image.isConnected && image.naturalWidth > 0),
      active: controls.findIndex((button) => button.getAttribute('aria-pressed') === 'true'),
    };
  }, selector);

  assert(result.retained);
  assert.equal(result.active, 2);
  assert.deepEqual(result.frames, Array.from({ length: 12 }, (_, index) => {
    const sourceIndex = index < 9 ? index % 3 : 2;

    return [sources[sourceIndex]];
  }));
  assert.deepEqual(requests.sort(), [...sources].sort());
});
