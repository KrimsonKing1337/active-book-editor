import assert from 'node:assert/strict';
import {
  copyFile,
  mkdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { readBookDocument } from '../../packages/book-builder/src/book';
import { buildBook } from '../../packages/book-builder/src/build/build';
import { assertContentDocument } from '../../packages/book-builder/src/content';

import {
  holdResource,
  openMediaReader,
  prepareMediaProject,
  readVideo,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';

test('preserves nested controls and prepares inactive segment and slide media', async (context) => {
  const projectRoot = await prepareMediaProject(context);
  const outDir = path.join(projectRoot, 'dist');
  const bookPath = path.join(projectRoot, 'book.json');
  const book = readBookDocument(JSON.parse(await readFile(bookPath, 'utf8')));
  const { document: authoredDocument } = book.pages[0];

  assertContentDocument(authoredDocument);
  const component = { type: 'coreComponent', attrs: { name: 'Badge', package: 'fixture-parts' } };
  const link = {
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: 'Перейти к заголовку',
        marks: [{ type: 'link', attrs: { href: '#story-shell' } }],
      },
    ],
  };
  const content = [
    {
      type: 'segment',
      attrs: {
        id: 'media',
        label: 'Медиа',
      },
      content: [
        ...authoredDocument.content,
        component,
        link,
      ],
    },
    {
      type: 'segment',
      attrs: {
        id: 'quiet',
        label: 'Текст',
        isInitial: true,
      },
      content: [{ type: 'paragraph' }],
    },
  ];
  const segmentDocument = { type: 'doc', content };

  assertContentDocument(segmentDocument);
  book.pages[0].document = segmentDocument;

  const fixture = path.join(repoRoot, 'tests/fixtures/multipage-book');
  const archive = 'dependencies/fixture-parts.tgz';

  await mkdir(path.join(projectRoot, 'dependencies'));
  await copyFile(path.join(fixture, archive), path.join(projectRoot, archive));
  await copyFile(path.join(fixture, 'package.json'), path.join(projectRoot, 'package.json'));
  await writeFile(bookPath, JSON.stringify(book));
  await buildBook({
    projectRoot,
    repoRoot,
    outDir,
  });

  const origin = await serveMediaBook(context, outDir);
  let hiddenVideo: Awaited<ReturnType<typeof holdResource>> | undefined;

  const reader = await openMediaReader(context, {
    origin,
    configurePage: async (page) => {
      hiddenVideo = await holdResource(page, '**/assets/portrait.webm');
    },
  });

  assert(hiddenVideo);
  const story = reader.locator('[data-story-content]');
  const videoSelector = '[data-book-segment="media"] [data-book-carousel] video';
  const video = reader.locator(videoSelector);

  try {
    await hiddenVideo.requested;
    const image = reader.locator('img[alt="Portrait"]');

    await image.evaluate((element) => (element instanceof HTMLImageElement ? element.decode() : undefined));
    assert.equal(await story.getAttribute('aria-busy'), 'true');
    assert.equal((await readVideo(reader, videoSelector)).paused, true);
  } finally {
    hiddenVideo.release();
  }

  await reader.locator('[data-story-content][aria-busy="false"]').waitFor();
  const narrative = reader.locator('#narrative');
  const media = narrative.getByRole('button', { name: 'Выбрать сегмент 1', exact: true });
  const quiet = narrative.getByRole('button', { name: 'Выбрать сегмент 2', exact: true });
  const carousel = reader.getByRole('region', { name: 'Карусель' });
  const badge = reader.getByTestId('custom-badge');
  const linkControl = reader.getByRole('link', { name: 'Перейти к заголовку', exact: true });

  await reader.locator('[data-book-segment="quiet"] [aria-pressed="true"]').waitFor();
  assert.equal((await readVideo(reader, videoSelector)).paused, true);
  await badge.click();
  await badge.getByText('Кастомная вставка: 1', { exact: true }).waitFor();
  assert.equal(await media.getAttribute('aria-pressed'), 'false');
  await linkControl.click();
  await reader.waitForURL(/#story-shell$/u);
  assert.equal(await media.getAttribute('aria-pressed'), 'false');

  await carousel.getByRole('button', { name: 'Следующий слайд' }).click();
  await carousel.getByText('2 из 3', { exact: true }).waitFor();
  await reader.waitForFunction((selector) => {
    const element = document.querySelector(selector);

    return element instanceof HTMLVideoElement && element.currentTime > 0.3;
  }, videoSelector);
  await video.focus();
  await reader.keyboard.press('Space');
  await reader.waitForFunction((selector) => {
    const element = document.querySelector(selector);

    return element instanceof HTMLVideoElement && element.paused;
  }, videoSelector);

  const paused = await readVideo(reader, videoSelector);
  const element = await video.elementHandle();

  assert.equal(await quiet.getAttribute('aria-pressed'), 'true');
  await media.press('Enter');
  assert.equal(await media.getAttribute('aria-pressed'), 'true');
  await quiet.press('Space');
  assert.equal(await quiet.getAttribute('aria-pressed'), 'true');
  const isSameVideo = await element.evaluate((node, selector) => {
    return node === document.querySelector(selector);
  }, videoSelector);

  assert.equal(isSameVideo, true);
  assert.deepEqual(await readVideo(reader, videoSelector), paused);
  await badge.getByText('Кастомная вставка: 1', { exact: true }).waitFor();
  await carousel.getByText('2 из 3', { exact: true }).waitFor();

  await rm(path.join(projectRoot, 'assets/portrait.webm'));
  await assert.rejects(buildBook({
    projectRoot,
    repoRoot,
    outDir,
  }), /portrait\.webm/u);
});
