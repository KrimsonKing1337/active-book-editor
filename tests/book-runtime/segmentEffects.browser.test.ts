import assert from 'node:assert/strict';
import {
  copyFile,
  mkdir,
  mkdtemp,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { Page } from 'playwright';

import { buildBook } from '../../packages/book-builder/src/build/build';

import {
  openMediaReader,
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
  await reader.waitForFunction(() => window.segmentTrace.voices.length === 2);
  await reader.waitForFunction(() => window.segmentTrace.motors.includes(18002));
  assert.equal(await button('Поляна').getAttribute('aria-pressed'), 'true');
  assert.equal(await visual(groveVisualId).isVisible(), false);
  assert.equal(await visual(independentVisualId).isVisible(), true);
  assert.deepEqual(await reader.evaluate(() => window.segmentTrace.motors), [18001, 18002]);

  await button('Поляна').click();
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

  await button('Ручей').press('Enter');
  await reader.waitForFunction(() => window.segmentTrace.torch.includes(true));
  await button('Тишина').click();
  await reader.waitForFunction(() => window.segmentTrace.torch.includes(false));
  await reader.waitForFunction(() => window.segmentTrace.voices.every(({ stopped }) => stopped));
  assert.equal(await visual(independentVisualId).isVisible(), true);

  await narrative.focus();
  await reader.keyboard.press('ArrowRight');
  await button('Тихий сегмент').waitFor();
  await native.waitFor();
  assert.equal(await native.textContent(), '0');
  assert.equal(await button('Тихий сегмент').getAttribute('aria-pressed'), 'false');
  assert.equal(await visual(independentVisualId).isVisible(), true);

  await reader.keyboard.press('ArrowLeft');
  await button('Поляна').waitFor();
  await customStarted.waitFor();
  await visual(clearingVisualId).waitFor();
  await reader.waitForFunction(() => window.segmentTrace.voices.slice(-2).every(({ stopped }) => !stopped));
  assert.equal(await button('Поляна').getAttribute('aria-pressed'), 'true');
});
