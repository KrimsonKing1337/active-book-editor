import type { Locator } from 'vitest/browser';

import { expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';

const fillMaskedInput = async (input: Locator, value: string) => {
  await input.click();
  await userEvent.keyboard('{Control>}a{/Control}{Backspace}');
  // The mask updates its selection on the next frame, like a human typing.
  for (const characterCur of value) {
    await userEvent.keyboard(characterCur);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
};

export const openEffects = async () => {
  await page.getByRole('button', { name: 'Эффекты страницы' }).click();
};

export const addEffect = async (category: 'Background' | 'Frame') => {
  let categoryLabel = 'Фон';
  let effectLabel = 'Добавить фон';

  if (category === 'Frame') {
    categoryLabel = 'Рамка';
    effectLabel = 'Добавить рамочную тень';
  }

  await openEffects();
  await page.getByRole('button', { name: 'Создать эффект в корне', exact: true }).click();
  await page.getByRole('button', { name: categoryLabel, exact: true }).click();

  await page.getByRole('button', {
    name: effectLabel,
    exact: true,
  }).click();
};

export const selectEffect = async (name: string) => {
  await openEffects();
  await page.getByRole('searchbox', { name: 'Поиск эффектов' }).fill(name);
  await page.getByRole('button', { name: new RegExp(name) }).click();
};

export const openPlacement = async () => {
  const panel = page.getByRole('dialog', { name: 'Эффекты страницы' }).element();
  const summary = [...panel.querySelectorAll('summary')].find(
    (element) => element.textContent?.trim() === 'Размещение эффекта',
  );

  if (!summary?.parentElement?.hasAttribute('open')) {
    await page.elementLocator(summary!).click();
  }
};

export const setColor = async (value: string) => {
  await fillMaskedInput(page.getByRole('textbox', {
    name: 'HEX',
    exact: true,
  }), value.replace('#', ''));
  const manualColorControls = page.getByRole('group', { name: 'Ручной ввод' });

  await manualColorControls.getByRole('button', {
    name: 'Применить',
    exact: true,
  }).click();
};

export const addOpacity = async (value: string) => {
  await page.getByText('Дополнительные эффекты', { exact: true }).click();
  await page.getByRole('button', {
    name: '+ Добавить свойство',
    exact: true,
  }).click();
  await page.getByRole('combobox', { name: 'CSS-свойство' }).click();
  await page.getByRole('option', {
    name: 'opacity',
    exact: true,
  }).click();
  await fillMaskedInput(page.getByRole('textbox', {
    name: 'opacity',
    exact: true,
  }), value);
  await page.getByRole('button', {
    name: 'Применить свойства',
    exact: true,
  }).click();
};

export const addFilter = async () => {
  await page.getByText('Фильтры', { exact: true }).click();
  await page.getByRole('button', {
    name: '+ Добавить фильтр',
    exact: true,
  }).click();
  await page.getByRole('combobox', { name: 'CSS-свойство' }).click();
  await page.getByRole('option', {
    name: 'filter',
    exact: true,
  }).click();
  await page.getByRole('combobox', {
    name: 'Функция',
    exact: true,
  }).click();
  await page.getByRole('option', {
    name: 'brightness',
    exact: true,
  }).click();
  const brightnessInput = page.getByRole('textbox', {
    name: 'Значение brightness',
    exact: true,
  });

  await fillMaskedInput(brightnessInput, '80');
  await page.getByRole('button', {
    name: 'Применить фильтры',
    exact: true,
  }).click();
  const selected = document.querySelector<HTMLElement>('[data-visual-selection]');
  const effectId = selected?.dataset.visualSelection;
  const backgroundEffect = document.querySelector<HTMLElement>(`[data-effect-id="${effectId}"]`);

  await expect.element(backgroundEffect).toHaveStyle({ filter: 'brightness(0.8)' });
  await fillMaskedInput(brightnessInput, '120');
  await page.getByRole('button', {
    name: 'Применить фильтры',
    exact: true,
  }).click();
  await page.getByText('Фильтры', { exact: true }).click();
};

export const configureBackground = async () => {
  await page.getByRole('textbox', {
    name: 'Название эффекта',
    exact: true,
  }).fill('Тестовый фон');
  await setColor('#204060ff');
  await openPlacement();
  await page.getByRole('spinbutton', {
    name: 'Порядок в слое',
    exact: true,
  }).fill('1');
  await addFilter();
  await addOpacity('0.6');
};

export const configureShadow = async () => {
  await page.getByRole('textbox', {
    name: 'Название эффекта',
    exact: true,
  }).fill('Тестовая тень');
  await fillMaskedInput(page.getByRole('textbox', {
    name: 'Толщина тени (px)',
    exact: true,
  }), '70');
  await page.getByText('Стили тени', { exact: true }).click();
  await setColor('#e08020ff');
  await openPlacement();
  await page.getByRole('spinbutton', {
    name: 'Порядок в слое',
    exact: true,
  }).fill('2');
  await addOpacity('0.75');
};

export const historyShortcut = async (action: 'undo' | 'redo') => {
  const editorElement = document.querySelector('.tiptap');

  if (!editorElement) {
    throw new Error('Элемент редактора TipTap не найден');
  }

  await page.elementLocator(editorElement).click();

  let keyboardShortcut = '{Control>}z{/Control}';

  if (action === 'redo') {
    keyboardShortcut = '{Control>}{Shift>}z{/Shift}{/Control}';
  }

  await userEvent.keyboard(keyboardShortcut);
};
