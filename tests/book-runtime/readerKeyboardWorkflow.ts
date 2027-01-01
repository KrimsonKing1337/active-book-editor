import assert from 'node:assert/strict';

import type { Page } from 'playwright';

export const checkReaderKeyboard = async (page: Page) => {
  const toolbar = page.locator('#Toolbar');
  const menu = toolbar.getByRole('button', { name: 'Настройки', exact: true });
  const bookmarks = toolbar.getByRole('button', { name: 'Закладки', exact: true });
  const larger = toolbar.getByRole('button', { name: 'Увеличить размер текста', exact: true });
  const smaller = toolbar.getByRole('button', { name: 'Уменьшить размер текста', exact: true });
  const stateEntry = page.locator('#story-shell');
  const narrative = page.locator('#narrative');

  await narrative.focus();
  await page.keyboard.press('ArrowRight');
  await toolbar.getByRole('button', { name: /Страница 2 из 3/u }).waitFor();
  await page.waitForFunction(() => document.activeElement?.id === 'narrative');
  assert.equal(await narrative.evaluate((element) => getComputedStyle(element).outlineStyle), 'none');
  await page.keyboard.press('ArrowLeft');
  await toolbar.getByRole('button', { name: /Страница 1 из 3/u }).waitFor();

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

  const readFontSizes = () => narrative.locator('h1, h2, p').evaluateAll((elements) => {
    return elements.map((element) => parseFloat(getComputedStyle(element).fontSize));
  });
  const sizesBefore = await readFontSizes();

  assert(sizesBefore.includes(32));
  assert(sizesBefore.includes(20));
  assert(sizesBefore.includes(16));
  const scale = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-scale'));
  await larger.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((initialScale) => {
    return Number(getComputedStyle(document.documentElement).getPropertyValue('--font-scale')) > Number(initialScale);
  }, scale);
  const sizesAfter = await readFontSizes();

  assert(sizesAfter.every((size, index) => size > sizesBefore[index]));
  await smaller.press('Space');
  assert.deepEqual(await readFontSizes(), sizesBefore);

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
  const destination = currentPage === 'stable-alpha' ? '2' : '1';
  await pageNumber.press('Enter');
  const numberInput = toolbar.getByRole('spinbutton', { name: 'Номер страницы' });
  const formStyle = await numberInput.evaluate((element) => {
    const form = element.closest('form');

    if (!form) {
      throw new Error('Expected the page number input to belong to a form');
    }

    const style = getComputedStyle(form);

    return {
      width: style.width,
      borderRadius: style.borderRadius,
      backgroundColor: style.backgroundColor,
    };
  });

  assert.equal(formStyle.width, '120px');
  assert(parseFloat(formStyle.borderRadius) >= 12);
  assert.notEqual(formStyle.backgroundColor, 'rgba(0, 0, 0, 0)');
  assert.equal(await numberInput.evaluate((element) => element === document.activeElement), true);
  assert.notEqual(await numberInput.evaluate((element) => getComputedStyle(element).outlineStyle), 'none');
  await numberInput.fill(destination);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await toolbar.getByRole('button', { name: new RegExp(`Страница ${destination} из 3`) }).waitFor();
};
