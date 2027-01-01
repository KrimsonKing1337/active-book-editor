import assert from 'node:assert/strict';
import {
  copyFile,
  mkdtemp,
  mkdir,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import type { Page } from 'playwright';

import { buildBook } from '../../packages/book-builder/src/build/build';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';

type SegmentVoice = {
  loop: boolean;
  offset: number;
  stopped: boolean;
  overlappingLoops: number;
  pagePresented: boolean;
};

declare global {
  interface Window {
    segmentVoices: SegmentVoice[];
  }
}

const traceAudio = async (reader: Page) => {
  await reader.addInitScript(() => {
    const voices: SegmentVoice[] = [];
    const observed = new WeakMap<AudioBufferSourceNode, SegmentVoice>();
    const { start, stop } = AudioBufferSourceNode.prototype;

    AudioBufferSourceNode.prototype.start = function (...args) {
      const [, offset] = args;
      // Ignore the short sound used by the welcome page to unlock audio.
      const segment = document.querySelector('[data-book-segment="clearing"]');

      if (this.loop || segment) {
        const pagePresented = !!segment?.closest('[data-story-content]:not([inert])');
        const overlappingLoops = voices.filter(({ loop, stopped }) => loop && !stopped).length;
        const voice = {
          loop: this.loop,
          offset: offset ?? 0,
          stopped: false,
          overlappingLoops,
          pagePresented,
        };

        voices.push(voice);
        observed.set(this, voice);
        this.addEventListener('ended', () => {
          voice.stopped = true;
        }, { once: true });
      }

      return start.apply(this, args);
    };

    AudioBufferSourceNode.prototype.stop = function (when) {
      stop.call(this, when);
      const voice = observed.get(this);

      if (voice) {
        voice.stopped = true;
      }
    };

    window.segmentVoices = voices;
  });
};

test('builds declarative segments and keeps selection, nested controls and audio in sync', async (context) => {
  const projectRoot = await mkdtemp(path.join(tmpdir(), 'active-book-segments-'));

  context.after(() => rm(projectRoot, { recursive: true, force: true }));
  await mkdir(path.join(projectRoot, 'assets'));
  const source = path.join(repoRoot, 'tests/fixtures/declarative-segments/book.json');

  await copyFile(source, path.join(projectRoot, 'book.json'));
  await copyFile(
    path.join(repoRoot, 'tests/fixtures/multipage-book/assets/tone.wav'),
    path.join(projectRoot, 'assets/tone.wav'),
  );
  const outDir = path.join(projectRoot, 'dist');

  await buildBook({
    projectRoot,
    repoRoot,
    outDir,
  });

  const origin = await serveMediaBook(context, outDir);
  const reader = await openMediaReader(context, {
    origin,
    hasTouch: true,
    configurePage: traceAudio,
  });
  const narrative = reader.locator('#narrative');
  const move = async (key: 'ArrowLeft' | 'ArrowRight') => {
    await narrative.focus();
    await reader.keyboard.press(key);
  };

  await reader.getByText('Начало прогулки.', { exact: true }).waitFor();
  assert.equal(await narrative.locator('[data-book-segment]').count(), 0);
  assert.deepEqual(await reader.evaluate(() => window.segmentVoices), []);

  await move('ArrowRight');
  const clearing = narrative.getByRole('button', { name: 'Выбрать поляну', exact: true });
  const stream = narrative.getByRole('button', { name: 'Выбрать ручей', exact: true });
  const grove = narrative.getByRole('button', { name: 'Выбрать рощу', exact: true });

  await clearing.waitFor();
  await reader.waitForFunction(() => window.segmentVoices.filter(({ loop }) => loop).length === 1);
  assert.equal(await narrative.getByText('Выбрать поляну', { exact: true }).count(), 0);
  assert.equal(await narrative.getByText('Выбрать рощу', { exact: true }).count(), 0);
  assert.equal(await narrative.getByText('Выбрать ручей', { exact: true }).isVisible(), true);
  assert.equal(await clearing.getAttribute('aria-pressed'), 'true');
  assert.equal(await stream.getAttribute('aria-pressed'), 'false');
  assert.equal(await narrative.getByText('Возле ручья слышны птицы.').isVisible(), true);
  assert.equal(await narrative.locator('strong', { hasText: 'тихо' }).textContent(), 'тихо');
  assert.equal(await narrative.getByRole('heading', { name: 'Поляна', exact: true }).count(), 1);
  const link = narrative.getByRole('link', { name: 'Заметка о лесе' });

  assert.equal(await link.getAttribute('href'), 'https://example.org/forest');

  await narrative.getByRole('heading', { name: 'Поляна', exact: true }).click();
  assert.equal(await reader.evaluate(() => window.segmentVoices.length), 1);

  const windowTrigger = narrative.getByRole('button', { name: 'Открыть записку', exact: true });

  assert.equal(await windowTrigger.locator('strong').textContent(), 'Открыть');
  assert.equal(await windowTrigger.locator('em').textContent(), ' записку');

  await windowTrigger.press('Enter');
  const dialog = reader.getByRole('dialog', { name: 'Записка' });

  await dialog.getByText('В книге есть лес и ручей.').waitFor();
  await reader.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await windowTrigger.evaluate((element) => document.activeElement === element), true);
  assert.equal(await clearing.getAttribute('aria-pressed'), 'true');

  await windowTrigger.evaluate((element) => {
    element.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape') {
        event.preventDefault();
      }
    }, { once: true });
  });
  await reader.keyboard.press('Escape');
  assert.equal(await windowTrigger.evaluate((element) => document.activeElement === element), true);

  await reader.keyboard.press('Escape');
  assert.equal(await narrative.evaluate((element) => document.activeElement === element), true);
  assert.equal(await clearing.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await reader.evaluate(() => window.segmentVoices.map(({ stopped }) => stopped)), [false]);

  // Both clicks reach Core in the same turn while the first voice is still fading out.
  const beforeStop = await narrative.evaluate((element) => {
    const streamButton = element.querySelector<HTMLButtonElement>('[data-book-segment="stream"] > button');
    const groveButton = element.querySelector<HTMLButtonElement>('[data-book-segment="grove"] > button');

    if (!streamButton || !groveButton) {
      throw new Error('Expected segment buttons');
    }

    streamButton.click();
    groveButton.click();

    return !window.segmentVoices[0].stopped;
  });

  assert.equal(beforeStop, true);
  assert.equal(await grove.getAttribute('aria-pressed'), 'true');
  await reader.waitForFunction(() => window.segmentVoices.filter(({ loop }) => loop).length === 2);
  assert.equal(await clearing.getAttribute('aria-pressed'), 'false');

  const birdTrigger = narrative.getByRole('button', { name: 'Послушать птицу', exact: true });

  await birdTrigger.tap();
  await reader.waitForFunction(() => window.segmentVoices.filter(({ loop }) => loop).length === 3);
  assert.equal(await reader.evaluate(() => window.segmentVoices.filter(({ loop }) => !loop).length), 0);
  assert.equal(await stream.getAttribute('aria-pressed'), 'true');
  await birdTrigger.click();
  await reader.waitForFunction(() => window.segmentVoices.some(({ loop }) => !loop));

  await birdTrigger.focus();
  await reader.keyboard.press('Escape');
  assert.equal(await narrative.evaluate((element) => document.activeElement === element), true);
  assert.equal(await stream.getAttribute('aria-pressed'), 'true');
  await reader.keyboard.press('ArrowRight');
  await narrative.getByText('Тихая тропа.', { exact: true }).waitFor();
  await reader.waitForFunction(() => window.segmentVoices.every(({ stopped }) => stopped));
  const rock = narrative.getByRole('button', { name: 'Выбрать камень', exact: true });
  const pathButton = narrative.getByRole('button', { name: 'Выбрать дорожку', exact: true });
  const rockText = narrative.getByText('Камень лежит у дороги.', { exact: true });
  const pathSegment = narrative.locator('[data-book-segment="path"]');

  assert.equal(await rock.getAttribute('aria-pressed'), 'false');
  assert.equal(await pathButton.getAttribute('aria-pressed'), 'false');

  const layout = await rockText.evaluate((element) => {
    const segment = element.closest('[data-book-segment]');
    const button = segment?.querySelector('button');

    if (!segment || !button) {
      throw new Error('Expected the segment and its selection button');
    }

    const frameStyle = getComputedStyle(segment);
    const contentInset = parseFloat(frameStyle.paddingTop) + parseFloat(frameStyle.borderTopWidth);
    const textOffset = element.getBoundingClientRect().top - segment.getBoundingClientRect().top;

    return {
      contentInset,
      textOffset,
      borderStyle: frameStyle.borderTopStyle,
      buttonClip: getComputedStyle(button).clipPath,
      iconContent: getComputedStyle(button, '::before').content,
    };
  });

  assert.equal(layout.textOffset, layout.contentInset, 'the hidden button must not reserve space');
  assert.equal(layout.borderStyle, 'solid');
  assert.equal(layout.buttonClip, 'inset(50%)');
  assert(['none', 'normal'].includes(layout.iconContent), 'the hidden button must not generate an icon');

  await narrative.focus();
  await reader.keyboard.press('Tab');
  assert.equal(await rock.evaluate((element) => document.activeElement === element), true);
  await reader.keyboard.press('Tab');
  assert.equal(await pathButton.evaluate((element) => document.activeElement === element), true);
  assert.equal(await pathSegment.evaluate((element) => getComputedStyle(element).outlineStyle), 'solid');
  await reader.keyboard.press('Space');
  assert.equal(await pathButton.getAttribute('aria-pressed'), 'true');

  await rockText.tap();
  assert.equal(await pathButton.getAttribute('aria-pressed'), 'false');
  assert.equal(await rock.getAttribute('aria-pressed'), 'true');
  assert.equal(await rock.evaluate((element) => document.activeElement === element), true);

  await move('ArrowLeft');
  await clearing.waitFor();
  await reader.waitForFunction(() => window.segmentVoices.filter(({ loop }) => loop).length === 4);
  assert.equal(await clearing.getAttribute('aria-pressed'), 'true');
  const loops = await reader.evaluate(() => window.segmentVoices.filter(({ loop }) => loop));

  assert.deepEqual(loops.map(({ stopped }) => stopped), [
    true,
    true,
    true,
    false,
  ]);
  for (const voice of loops) {
    assert.equal(voice.offset, 0);
    assert.equal(voice.overlappingLoops, 0);
    assert.equal(voice.pagePresented, true);
  }
});
