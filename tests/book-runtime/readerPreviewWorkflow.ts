import assert from 'node:assert/strict';
import path from 'node:path';

import type { Page } from 'playwright';

export const firstPageTitle = 'Альфа: первая страница';
const editedTitle = `Повторная сборка. ${firstPageTitle}`;
const frameEffectId = 'b68e3484-bdcb-5576-9236-8c04e573b665';

export const openReader = async (editor: Page): Promise<Page> => {
  const opening = editor.context().waitForEvent('page');

  await editor.getByRole('button', { name: 'Открыть собранную книгу', exact: true }).click();

  const reader = await opening;
  await reader.getByRole('button', { name: 'Начать читать', exact: true }).waitFor();

  const readerUrl = new URL(reader.url());

  assert.equal(readerUrl.origin, new URL(editor.url()).origin);
  assert.match(readerUrl.pathname, /^\/__active-book\/reader\/[\da-f-]+\/$/);
  assert.equal(await reader.evaluate(() => window.opener), null);

  return reader;
};

export const verifyPreviewResources = async (reader: Page, repoRoot: string) => {
  const entry = reader.url();
  const resource = (file: string) => new URL(file, entry).href;
  const page = await reader.request.get(entry);

  assert.equal(page.status(), 200);
  assert.equal(page.headers()['cache-control'], 'no-store');
  assert.match(await page.text(), /src="\.\/app\/.+\.js"/);

  const wasm = await reader.request.get(resource('vendors/dotlottie-player.wasm'));

  assert.equal(wasm.status(), 200);
  assert.match(wasm.headers()['content-type'], /^application\/wasm/);
  assert.deepEqual((await wasm.body()).subarray(0, 4), Buffer.from([
    0,
    97,
    115,
    109,
  ]));

  for (const [file, type] of [['assets/tone.wav', 'audio'], ['assets/movie.webm', 'video']]) {
    const response = await reader.request.get(resource(file), { headers: { Range: 'bytes=0-7' } });

    assert.equal(response.status(), 206);
    assert.equal(response.headers()['accept-ranges'], 'bytes');
    assert.match(response.headers()['content-range'], /^bytes 0-7\//);
    assert.match(response.headers()['content-type'], new RegExp(`^${type}/`));
    assert.equal((await response.body()).length, 8);
  }

  const missing = await reader.request.get(resource('no-such-resource'));
  const directOutput = path.join(repoRoot, 'dist-book', 'index.html');
  const bypass = await reader.request.get(new URL(`/@fs/${directOutput}`, entry).href);

  assert.equal(missing.status(), 404);
  assert.equal(bypass.status(), 403);
};

export const checkRebuiltReader = async (editor: Page, firstReaderUrl: string) => {
  const button = (name: string) => editor.getByRole('button', { name, exact: true });
  const readerButton = button('Открыть собранную книгу');
  const buildButton = button('Собрать книгу');
  const editText = editor.getByRole('textbox', { name: 'Текст страницы' });

  await editor.bringToFront();
  await editText.press('Control+Home');
  await editor.keyboard.type('Повторная сборка. ');
  await editor.getByText('Сборка без последних изменений.', { exact: true }).waitFor();

  const olderReader = await openReader(editor);

  assert.equal(olderReader.url(), firstReaderUrl);
  await olderReader.getByRole('button', { name: 'Начать читать', exact: true }).click();
  await olderReader.getByText(firstPageTitle, { exact: true }).waitFor();
  await olderReader.close();

  await editor.bringToFront();
  await editor.getByText(editedTitle, { exact: true }).waitFor();
  await editText.press('Control+z');
  await editor.getByText(firstPageTitle, { exact: true }).waitFor();
  await editText.press('Control+Shift+z');
  await editor.getByText(editedTitle, { exact: true }).waitFor();

  await button('Эффекты страницы').click();
  const settings = editor.getByRole('dialog', { name: 'Эффекты страницы' });
  const search = settings.getByRole('searchbox', { name: 'Поиск эффектов' });

  await search.fill('Тень');
  await settings.getByRole('button', { name: /^Тень / }).click();
  await button('Открыть стенд').click();

  const sample = editor.getByRole('article', { name: 'Тестовый текст для предпросмотра' });
  const thickness = settings.getByRole('textbox', { name: 'Толщина тени (px)', exact: true });

  await sample.waitFor();
  await thickness.fill('62');
  await buildButton.click();
  await editor.getByText('Дождитесь окончания сборки.', { exact: true }).waitFor();
  assert(await readerButton.isDisabled());
  await editor.getByText('Готово: результат в dist-book/', { exact: true }).waitFor({ timeout: 60000 });

  const settingsBounds = await settings.boundingBox();
  const reader = await openReader(editor);
  const currentReaderUrl = reader.url();

  assert.notEqual(currentReaderUrl, firstReaderUrl);
  assert.equal((await reader.request.get(firstReaderUrl)).status(), 404);
  await reader.getByRole('button', { name: 'Начать читать', exact: true }).click();
  await reader.getByText(editedTitle, { exact: true }).waitFor();
  const shadow = reader.locator(`[data-effect-id="${frameEffectId}"] [style*="box-shadow"]`);

  assert.match(await shadow.evaluate((node) => getComputedStyle(node).boxShadow), /62px/);
  assert.equal(await reader.getByRole('article', { name: 'Тестовый текст для предпросмотра' }).count(), 0);
  await reader.reload();
  await reader.getByRole('button', { name: 'Начать читать', exact: true }).click();
  await reader.getByText(editedTitle, { exact: true }).waitFor();
  await reader.close();

  await editor.bringToFront();
  await sample.waitFor();
  assert.deepEqual(await settings.boundingBox(), settingsBounds);
  assert.equal(await thickness.inputValue(), '62');
  await button('Вернуться к странице').click();
  await editor.getByText(editedTitle, { exact: true }).waitFor();
  assert(await settings.isVisible());
  await settings.getByRole('button', { name: /Назад/ }).click();
  assert.equal(await search.inputValue(), 'Тень');
  await settings.getByRole('button', { name: 'Закрыть', exact: true }).click();

  await button('Новый проект').click();
  await editor.getByText('Сначала соберите книгу.', { exact: true }).waitFor();
  assert(await readerButton.isDisabled());
  await button('Открыть проект').click();
  await editor.getByText(editedTitle, { exact: true }).waitFor();
  assert(await readerButton.isDisabled());

  await editor.evaluate(async () => {
    const storage = await navigator.storage.getDirectory();
    const project = await storage.getDirectoryHandle('built-editor-book');
    const assets = await project.getDirectoryHandle('assets');

    await assets.removeEntry('range-pattern.svg');
  });
  await buildButton.click();
  await editor.getByText('После ошибки нужна новая успешная сборка.', { exact: true }).waitFor();
  assert(await readerButton.isDisabled());
  assert.equal((await editor.request.get(currentReaderUrl)).status(), 404);
};
