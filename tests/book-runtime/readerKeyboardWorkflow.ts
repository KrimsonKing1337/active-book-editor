import assert from 'node:assert/strict';

import type { Page } from 'playwright';

export const checkReaderKeyboard = async (page: Page) => {
  const toolbar = page.locator('#Toolbar');
  const menu = toolbar.getByRole('button', { name: 'Настройки', exact: true });
  const bookmarks = toolbar.getByRole('button', { name: 'Закладки', exact: true });
  const larger = toolbar.getByRole('button', { name: 'Увеличить размер текста', exact: true });
  const smaller = toolbar.getByRole('button', { name: 'Уменьшить размер текста', exact: true });
  const stateEntry = page.locator('#story-shell');

  await menu.focus();

  for (const key of [
    'Tab',
    'Tab',
    'Shift+Tab',
  ]) {
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => {
      return Boolean(document.activeElement?.closest('[data-book-window-open="false"]'));
    }), false);
  }

  const scale = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-scale'));
  await larger.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((initialScale) => {
    return Number(getComputedStyle(document.documentElement).getPropertyValue('--font-scale')) > Number(initialScale);
  }, scale);
  await smaller.press('Space');

  await menu.press('Enter');
  const slider = page.getByRole('slider', { name: 'Общая громкость' });
  await page.keyboard.press('Tab');
  assert.equal(await slider.evaluate((element) => element === document.activeElement), true);
  const initialVolume = Number(await slider.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowLeft');
  assert.equal(Number(await slider.getAttribute('aria-valuenow')), initialVolume - 1);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  assert.equal(await menu.evaluate((element) => element === document.activeElement), true);

  const cdp = await page.context().newCDPSession(page);
  try {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    assert(!nodes.some((node) => !node.ignored && node.name?.value === 'Общая громкость'));
  } finally {
    await cdp.detach();
  }

  await bookmarks.press('Enter');
  await page.keyboard.press('Tab');
  const add = page.getByRole('region', { name: 'Закладки' }).getByRole('button', { name: 'Добавить' });
  assert.equal(await add.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  assert.equal(await bookmarks.evaluate((element) => element === document.activeElement), true);

  const currentPage = await stateEntry.getAttribute('data-page-id');
  const pageNumber = toolbar.getByRole('button', { name: /^Перейти к странице\./ });
  let destination = '1';

  if (currentPage === 'stable-alpha') {
    destination = '2';
  }
  await pageNumber.press('Enter');
  const numberInput = toolbar.getByRole('spinbutton', { name: 'Номер страницы' });
  await numberInput.fill(destination);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await toolbar.getByRole('button', { name: new RegExp(`Страница ${destination} из 3`) }).waitFor();
};
