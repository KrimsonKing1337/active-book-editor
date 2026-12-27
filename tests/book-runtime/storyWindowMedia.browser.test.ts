import assert from 'node:assert/strict';
import {
  copyFile,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { type TestContext, test } from 'node:test';

import type { Page } from 'playwright';

import { buildBook } from '../../packages/book-builder/src/build/build';

import {
  holdResource,
  openMediaReader,
  prepareMediaProject,
  readVideo,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';

declare global {
  interface Window {
    windowMediaPlays: string[];
    windowMediaReleases: number;
  }
}

const extraAssets = [
  ['portrait.svg', 'portrait.svg'],
  ['gallery.svg', 'portrait.svg'],
  ['video-poster.svg', 'small.svg'],
  ['gallery-poster.svg', 'small.svg'],
  ['gallery.webm', 'portrait.webm'],
];

const prepareProject = async (context: TestContext) => {
  const projectRoot = await prepareMediaProject(context);
  const source = await readFile(path.join(repoRoot, 'tests/fixtures/story-window-media.json'));

  await writeFile(path.join(projectRoot, 'book.json'), source);

  const directory = path.join(repoRoot, 'tests/fixtures/media-book/assets');

  for (const [name, fixture] of extraAssets) {
    await copyFile(path.join(directory, fixture), path.join(projectRoot, 'assets', name));
  }

  return projectRoot;
};

const buildReader = async (context: TestContext) => {
  const projectRoot = await prepareProject(context);
  const outDir = path.join(projectRoot, 'dist');

  await buildBook({
    projectRoot,
    repoRoot,
    outDir,
  });

  return serveMediaBook(context, outDir);
};

const trackVideoLifetime = (page: Page) => page.addInitScript(() => {
  window.windowMediaPlays = [];
  window.windowMediaReleases = 0;
  const play = HTMLMediaElement.prototype.play;
  const load = HTMLMediaElement.prototype.load;

  HTMLMediaElement.prototype.play = function () {
    if (this instanceof HTMLVideoElement) {
      window.windowMediaPlays.push(this.src);
    }

    return play.call(this);
  };

  HTMLMediaElement.prototype.load = function () {
    if (this instanceof HTMLVideoElement && !this.isConnected && !this.dataset.videoManaged &&
        !this.hasAttribute('src')) {
      window.windowMediaReleases += 1;
    }

    load.call(this);
  };
});

test('prepares referenced windows before reveal and keeps their playback scoped to the current window and slide',
  async (context) => {
    const origin = await buildReader(context);
    let galleryVideo: Awaited<ReturnType<typeof holdResource>> | undefined;
    let poster: Awaited<ReturnType<typeof holdResource>> | undefined;
    const reader = await openMediaReader(context, {
      origin,
      configurePage: async (page) => {
        await trackVideoLifetime(page);
        galleryVideo = await holdResource(page, '**/assets/gallery.webm');
        poster = await holdResource(page, '**/assets/video-poster.svg');
      },
    });

    assert(galleryVideo && poster);
    const story = reader.locator('[data-story-content]');

    try {
      await Promise.all([galleryVideo.requested, poster.requested]);
      assert.equal(await story.getAttribute('aria-busy'), 'true');
      assert.equal(await reader.locator('video').count(), 0);
      assert.deepEqual(await reader.evaluate(() => window.windowMediaPlays), []);

      const response = reader.waitForResponse('**/assets/gallery.webm');

      galleryVideo.release();
      await response;
      assert.equal(await story.getAttribute('aria-busy'), 'true');
    } finally {
      galleryVideo.release();
      poster.release();
    }

    await reader.locator('[data-story-content][aria-busy="false"]').waitFor();
    await reader.getByRole('img', { name: 'Page image' }).waitFor();
    assert.deepEqual(await reader.evaluate(() => window.windowMediaPlays), []);
    assert.equal(await reader.getByRole('dialog').count(), 0);

    const pictureTrigger = reader.getByRole('button', { name: 'Open picture' });

    await pictureTrigger.press('Enter');
    const picture = reader.getByRole('dialog', { name: 'Picture' });
    const image = picture.getByRole('img', { name: 'Window image' });

    await image.waitFor();
    assert.equal(await picture.getAttribute('data-mode'), 'media');
    assert.equal(await image.evaluate((element) => getComputedStyle(element).objectFit), 'contain');
    assert.equal(await image.evaluate((element) => element.clientWidth === element.parentElement?.clientWidth), true);

    const fit = picture.getByRole('button', { name: 'Заполнить область' });

    assert.equal(await fit.getAttribute('title'), 'Режим заполнения окна');
    await fit.click();
    assert.equal(await image.evaluate((element) => getComputedStyle(element).objectFit), 'cover');
    await reader.keyboard.press('Escape');
    await picture.waitFor({ state: 'detached' });
    await reader.waitForFunction((element) => document.activeElement === element, await pictureTrigger.elementHandle());

    await reader.getByRole('button', { name: 'Open movie' }).press('Space');
    const movie = reader.getByRole('dialog', { name: 'Movie' });
    const video = await movie.locator('video').elementHandle();

    assert.equal(await movie.getAttribute('data-mode'), 'media');
    await reader.waitForFunction((element) => element instanceof HTMLVideoElement && element.currentTime > 0, video);
    await reader.keyboard.press('Escape');
    await movie.waitFor({ state: 'detached' });
    await reader.waitForFunction((element) => element instanceof HTMLVideoElement && element.paused &&
      !element.hasAttribute('src'), video);

    await reader.getByRole('button', { name: 'Open mixed' }).click();
    const mixed = reader.getByRole('dialog', { name: 'Mixed window' });

    await mixed.locator('strong').filter({ hasText: 'Formatted caption' }).waitFor();
    assert.equal(await mixed.getAttribute('data-mode'), 'default');
    assert.equal(await mixed.getByRole('img', { name: 'Mixed image' }).count(), 1);
    const dialogVideo = '[role="dialog"] video';

    assert.equal((await readVideo(reader, dialogVideo)).paused, true);
    await mixed.getByRole('button', { name: 'Закрыть' }).click();
    await mixed.waitFor({ state: 'detached' });

    await reader.getByRole('button', { name: 'Open gallery' }).click();
    const gallery = reader.getByRole('dialog', { name: 'Gallery' });
    const carousel = gallery.getByRole('region', { name: 'Карусель' });
    const next = carousel.getByRole('button', { name: 'Следующий слайд' });
    const previous = carousel.getByRole('button', { name: 'Предыдущий слайд' });
    const slideVideo = carousel.locator('video');
    const activeMedia = gallery.and(reader.locator('[data-mode="media"]'));
    const activeText = gallery.and(reader.locator('[data-mode="default"]'));

    await activeMedia.waitFor();
    assert.equal(await carousel.getAttribute('data-carousel-layout'), 'fill');
    assert.equal(await carousel.evaluate((element) => getComputedStyle(element).display), 'flex');
    assert.equal((await readVideo(reader, dialogVideo)).paused, true);
    await next.click();
    await activeText.waitFor();
    await carousel.getByText('A text slide').waitFor();
    assert.equal(await gallery.getByRole('button', { name: 'Заполнить область' }).count(), 0);
    await next.click();
    await activeMedia.waitFor();
    const element = await slideVideo.elementHandle();

    await reader.waitForFunction((video) => video instanceof HTMLVideoElement && !video.paused &&
      video.currentTime > 0.3, element);
    await slideVideo.press('Space');
    await reader.waitForFunction((video) => video instanceof HTMLVideoElement && video.paused, element);
    const pauseAt = (await readVideo(reader, dialogVideo)).time;

    await next.click();
    await activeText.waitFor();
    await previous.click();
    await activeMedia.waitFor();
    await gallery.getByRole('button', { name: 'Развернуть окно' }).click();
    await reader.setViewportSize({ width: 420, height: 760 });
    assert.equal(await slideVideo.evaluate((video, original) => video === original, element), true);
    const paused = await readVideo(reader, dialogVideo);

    assert.equal(paused.paused, true);
    assert(Math.abs(paused.time - pauseAt) < 0.1);
    await reader.keyboard.press('Escape');
    await gallery.waitFor({ state: 'detached' });

    const previousReleases = await reader.evaluate(() => window.windowMediaReleases);

    await reader.locator('#narrative').focus();
    await reader.keyboard.press('ArrowRight');
    await reader.getByText('After windows', { exact: true }).waitFor();
    assert.equal(await reader.evaluate(() => window.windowMediaReleases), previousReleases + 2);
  });

test('failed sources in closed windows settle the page visit', async (context) => {
  const origin = await buildReader(context);
  const reader = await openMediaReader(context, {
    origin,
    configurePage: async (page) => {
      await page.route('**/assets/portrait.svg', (route) => route.abort());
      await page.route('**/assets/gallery.webm', (route) => route.abort());
    },
  });

  await reader.locator('[data-story-content][aria-busy="false"]').waitFor();
  await reader.getByRole('button', { name: 'Open picture' }).click();
  const picture = reader.getByRole('dialog', { name: 'Picture' });

  await picture.waitFor();
  await reader.keyboard.press('Escape');
  await picture.waitFor({ state: 'detached' });
});

test('build reports missing reachable images, videos and posters in window content', async (context) => {
  const projectRoot = await prepareProject(context);
  const missingFiles = [
    'portrait.svg',
    'gallery.webm',
    'gallery-poster.svg',
  ];

  for (const name of missingFiles) {
    const target = path.join(projectRoot, 'assets', name);
    const bytes = await readFile(target);

    await rm(target);
    await assert.rejects(() => buildBook({
      projectRoot,
      repoRoot,
      outDir: path.join(projectRoot, 'dist'),
    }), (error: Error) => error.message.includes(`assets/${name}`));
    await writeFile(target, bytes);
  }
});
