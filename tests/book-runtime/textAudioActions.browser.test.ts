import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import type { Page } from 'playwright';

import type { BookAudioCommand } from '@active-book/types';

import type { BookDocument } from '@active-book/book-builder/book';

import example from '../fixtures/text-audio-actions.json';

import {
  openMediaReader,
  repoRoot,
  serveMediaBook,
} from '../media/mediaBrowserFixture';

import { openMediaAuthor, saveMediaAuthor } from '../media/mediaEditorFixture';

type Voice = {
  stopped: boolean;
  offset: number;
};

declare global {
  interface Window {
    textAudioVoices: Voice[];
  }
}

const [effect] = example.effects;
const playLabel = 'Play forest sounds';
const pauseLabel = 'Pause forest sounds';
const stopLabel = 'Stop forest sounds';

const button = (editor: Page, name: string) => editor.getByRole('button', { name, exact: true });

const writeSource = async (editor: Page) => {
  const book = structuredClone(example);
  const pages = book.pages.map(({ id, document }) => {
    const content = document.content.map((block) => {
      const inline = block.content.map((text) => {
        const marks = text.marks.filter(({ type }) => type !== 'textAction');

        return { ...text, marks };
      });

      return { ...block, content: inline };
    });

    return { id, document: { ...document, content } };
  });

  pages.push({
    id: 'outside',
    document: {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [
          {
            type: 'text',
            text: 'Outside the audio range',
            marks: [],
          },
        ] },
      ],
    },
  });

  const other = {
    ...effect,
    id: '5de24cbd-af14-4815-9795-a2bdd64cbc91',
    name: 'Outside effect',
    pageIds: ['outside'],
  };

  const source = JSON.stringify({
    ...book,
    pages,
    effects: [effect, other],
  });
  const audioFile = path.join(repoRoot, 'tests/fixtures/multipage-book/assets/tone.wav');
  const bytes = [...await readFile(audioFile)];

  await editor.evaluate(async ({ source, bytes }) => {
    const storage = await navigator.storage.getDirectory();
    const directory = await storage.getDirectoryHandle('media-authoring');
    const assets = await directory.getDirectoryHandle('assets', { create: true });
    const asset = await assets.getFileHandle('tone.wav', { create: true });
    const audio = await asset.createWritable();

    await audio.write(new Uint8Array(bytes));
    await audio.close();

    const book = await directory.getFileHandle('book.json');
    const writer = await book.createWritable();

    await writer.write(source);
    await writer.close();
  }, { source, bytes });

  await button(editor, 'Открыть проект').click();
};

type AssignAction = {
  phrase: string;
  command: BookAudioCommand;
  edit?: boolean;
};

const assign = async (editor: Page, {
  phrase,
  command,
  edit = false,
}: AssignAction) => {
  const narrative = editor.locator('.tiptap');
  const paragraph = narrative.locator('p').filter({ hasText: phrase });

  await paragraph.selectText();
  const popover = button(editor, 'Действия текста');
  const popoverOpen = await popover.evaluate((node) => {
    return node instanceof HTMLButtonElement && !!node.popoverTargetElement?.matches(':popover-open');
  });

  if (!popoverOpen) {
    await popover.click();
  }

  const commandSelect = editor.getByRole('combobox', { name: 'Команда аудио' });

  if (!await commandSelect.isVisible()) {
    await editor.getByText('Аудиодействие', { exact: true }).click();
  }

  const effects = editor.getByRole('combobox', { name: 'Аудиоэффект страницы' });

  assert.deepEqual(await effects.locator('option').allTextContents(), [effect.name]);
  await effects.selectOption(effect.id);
  await commandSelect.selectOption(command);

  const label = edit ? 'Изменить аудиодействие' : 'Назначить аудиодействие';

  await button(editor, label).click();
};

type ActionPosition = {
  page: number;
  paragraph: number;
};

const savedAction = (book: BookDocument, { page, paragraph }: ActionPosition) => {
  const block = book.pages[page].document.content?.[paragraph];

  return block?.content?.[0].marks?.find(({ type }) => type === 'textAction');
};

const checkCatalogGuard = async (editor: Page, message: RegExp) => {
  await button(editor, 'Эффекты страницы').click();
  const panel = editor.getByRole('dialog', { name: 'Эффекты страницы' });

  await panel.getByRole('button', { name: /^Forest sounds / }).click();
  await panel.getByText(/^Область действия —/).click();
  await panel.getByRole('button', { name: 'Снять все назначения', exact: true }).click();
  await panel.getByText(message).waitFor();
  await panel.getByRole('button', { name: 'Удалить эффект', exact: true }).click();
  await panel.getByText(message).waitFor();
  await panel.getByRole('button', { name: 'Закрыть', exact: true }).click();
};

const traceAudio = async (reader: Page) => {
  await reader.addInitScript(`(() => {
    const voices = [];
    const observed = new WeakMap();
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (when, offset, ...args) {
      if (this.loop) {
        const voice = { stopped: false, offset };
        voices.push(voice);
        observed.set(this, voice);
        this.addEventListener('ended', () => { voice.stopped = true; }, { once: true });
      }
      return start.call(this, when, offset, ...args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const result = stop.apply(this, args);
      const voice = observed.get(this);
      if (voice) voice.stopped = true;
      return result;
    };
    window.textAudioVoices = voices;
  })()`);
};

test('authors and builds three audio commands for one effect with local history', async (context) => {
  const editor = await openMediaAuthor(context);

  await writeSource(editor);
  await assign(editor, { phrase: playLabel, command: 'play' });
  assert.equal(savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 0 })?.attrs?.command, 'play');

  const narrative = editor.locator('.tiptap');

  await narrative.press('Control+z');
  assert.equal(savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 0 }), undefined);
  await checkCatalogGuard(editor, /Эффект используется в истории редактирования/);
  await narrative.press('Control+Shift+z');
  assert.equal(savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 0 })?.attrs?.command, 'play');

  await assign(editor, { phrase: pauseLabel, command: 'stop' });
  const initial = savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 1 });
  assert.equal(initial?.attrs?.command, 'stop');

  await assign(editor, {
    phrase: pauseLabel,
    command: 'pause',
    edit: true,
  });

  const changed = savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 1 });
  assert.equal(changed?.attrs?.command, 'pause');
  assert.equal(changed?.attrs?.id, initial?.attrs?.id);

  await narrative.locator('p').filter({ hasText: pauseLabel }).selectText();
  await button(editor, 'Действия текста').click();
  await button(editor, 'Удалить действие').click();
  assert.equal(savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 1 }), undefined);

  await narrative.press('Control+z');
  assert.deepEqual(savedAction(await saveMediaAuthor(editor), { page: 0, paragraph: 1 }), changed);
  await checkCatalogGuard(editor, /Аудиоэффект используется в тексте страницы 1/);

  await button(editor, 'Страница 2').click();
  await assign(editor, { phrase: stopLabel, command: 'stop' });

  const saved = await saveMediaAuthor(editor);
  const firstText = saved.pages[0].document.content?.[0].content?.[0];
  const preset = firstText?.marks?.find(({ type }) => type === 'textStyle');

  assert.equal(preset?.attrs?.presetId, 'ab.preset.action');
  assert.equal(savedAction(saved, { page: 1, paragraph: 0 })?.attrs?.command, 'stop');
  assert.deepEqual(saved.effects[0], effect);
  await button(editor, 'Открыть проект').click();
  assert.deepEqual(await saveMediaAuthor(editor), saved);
  await button(editor, 'Собрать книгу').click();
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor();
  await editor.close();

  const origin = await serveMediaBook(context, path.join(repoRoot, 'dist-book'));
  const reader = await openMediaReader(context, { origin, configurePage: traceAudio });
  const play = button(reader, playLabel);
  const pause = button(reader, pauseLabel);
  const stop = button(reader, stopLabel);
  const next = reader.locator('#narrative');

  await play.waitFor();
  assert.equal(await play.getAttribute('aria-haspopup'), null);
  assert.equal(await play.locator('strong').textContent(), 'Play');
  assert.equal(await play.locator('em').textContent(), ' forest sounds');
  assert.deepEqual(await reader.evaluate(() => window.textAudioVoices), []);

  await play.press('Enter');
  await reader.waitForFunction(() => window.textAudioVoices.length === 1);
  assert.equal(await play.evaluate((node) => document.activeElement === node), true);

  // Put the second and third activations in one turn while the first voice is still sounding.
  await play.evaluate((node) => {
    if (!(node instanceof HTMLElement)) {
      throw new Error('Expected an HTML play trigger');
    }

    node.click();
    node.click();
  });

  await reader.waitForFunction(() => window.textAudioVoices.length >= 2);
  const voices = await reader.evaluate(() => window.textAudioVoices);

  assert.equal(voices.filter(({ stopped }) => !stopped).length, 1);
  assert.equal(voices.length, 2);
  assert.equal(voices[0].stopped, true);
  assert.equal(voices[1].offset, 0);

  await pause.press('Space');
  await reader.waitForFunction(() => window.textAudioVoices[1].stopped);
  await play.click();
  await reader.waitForFunction(() => window.textAudioVoices.length === 3);
  assert.equal(await reader.evaluate(() => window.textAudioVoices[2].offset), 0);

  await next.focus();
  await reader.keyboard.press('ArrowRight');
  await stop.waitFor();
  assert.equal(await reader.evaluate(() => window.textAudioVoices[2].stopped), false);
  await stop.click();
  await reader.waitForFunction(() => window.textAudioVoices[2].stopped);

  await next.focus();
  await reader.keyboard.press('ArrowLeft');
  await play.click();
  await reader.waitForFunction(() => window.textAudioVoices.length === 4);
  assert.equal(await reader.evaluate(() => window.textAudioVoices[3].offset), 0);

  // Restart during a pause fade, then leave the range while the latest voice is still active.
  await pause.click();
  await play.click();
  await reader.waitForFunction(() => window.textAudioVoices.length === 5);
  await next.focus();
  await reader.keyboard.press('ArrowRight');
  await stop.waitFor();
  await reader.keyboard.press('ArrowRight');
  await reader.getByText('Outside the audio range', { exact: true }).waitFor();
  await reader.waitForFunction(() => window.textAudioVoices.every(({ stopped }) => stopped));
});
