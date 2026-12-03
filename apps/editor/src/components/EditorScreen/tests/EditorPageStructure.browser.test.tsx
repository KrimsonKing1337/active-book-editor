import { StrictMode } from 'react';

import { cleanup, render } from '@testing-library/react';

import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';

import { page, userEvent } from 'vitest/browser';

import type { BookDocument } from '@active-book/book-builder/book';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';

import { EditorScreen } from '../EditorScreen';
import { scopeEffect, structureBook } from '../book/tests/structureFixture';

import '../../../../../../../active-book-common/styles/styles.scss';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>>;

const button = (name: string) => page.getByRole('button', { name, exact: true });
const editorText = () => page.getByRole('textbox', { name: 'Текст страницы', exact: true });
const nav = () => document.querySelector('[aria-label="Страницы книги"]');
const pageIds = () => Array.from(nav()?.querySelectorAll('[data-page-id]') ?? [], (row) => {
  return row.getAttribute('data-page-id');
});

const renderEditor = () => render(
  <StrictMode>
    <EditorScreen />
  </StrictMode>,
);

const openFixture = async (book: BookDocument) => {
  await writeBookFixture(project.directory, book);
  await button('Открыть проект').click();
  await expect.element(editorText()).toHaveTextContent(book.pages[0].id);
};

const saveBook = async () => {
  await button('Сохранить').click();
  await expect.element(page.getByText('Сохранено', { exact: true })).toHaveAttribute('aria-hidden', 'false');

  return project.readDocument();
};

beforeEach(async () => {
  await page.viewport(1280, 900);
  project = await createProject({ empty: true });
  renderEditor();
  await expect.element(button('Сохранить')).toBeEnabled();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

test('inserting in a range can be canceled with Escape or confirmed and reopened', async () => {
  const effect = scopeEffect([
    'B',
    'C',
    'D',
  ], 'Эффект на трёх страницах');
  await openFixture(structureBook([
    'A',
    'B',
    'C',
    'D',
  ], [effect]));
  await button('Страница 3').click();
  await expect.element(editorText()).toHaveTextContent('C');

  const insert = button('Вставить перед текущей');
  const actions = button('Страница 3 — действия');

  (actions.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(insert).toHaveFocus();
  await insert.click();
  const dialog = page.getByRole('dialog', { name: 'Вставить страницу перед страницей 3?' });
  await expect.element(dialog.getByText(effect.name, { exact: true })).toBeVisible();
  await expect.element(dialog.getByText('2–4', { exact: true })).toBeVisible();
  await expect.element(dialog.getByText('2, 4–5', { exact: true })).toBeVisible();
  await expect.element(dialog.getByRole('button', { name: 'Отмена' })).toHaveFocus();
  expect(pageIds()).toEqual([
    'A',
    'B',
    'C',
    'D',
  ]);
  expect(document.querySelector('[data-editor-page-id]')?.getAttribute('data-editor-page-id')).toBe('C');

  await userEvent.keyboard('{ArrowRight}');
  expect(document.querySelector('[data-editor-page-id]')?.getAttribute('data-editor-page-id')).toBe('C');
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(actions).toHaveFocus();
  await expect.element(editorText()).toHaveTextContent('C');
  expect(pageIds()).toEqual([
    'A',
    'B',
    'C',
    'D',
  ]);

  await button('Страница 3 — действия').click();
  await insert.click();
  await dialog.getByRole('button', { name: 'Вставить страницу' }).click();
  await expect.element(button('Страница 3')).toHaveAttribute('aria-current', 'page');
  await expect.element(editorText()).not.toHaveTextContent('C');
  const inserted = await saveBook();
  const newId = inserted.pages[2].id;

  expect(newId).toMatch(/^[0-9a-f-]{36}$/);
  expect(pageIds()).toEqual([
    'A',
    'B',
    newId,
    'C',
    'D',
  ]);
  expect(inserted.effects).toEqual([effect]);

  cleanup();
  renderEditor();
  await expect.element(button('Страница 5')).toBeVisible();
  expect(pageIds()).toEqual([
    'A',
    'B',
    newId,
    'C',
    'D',
  ]);
  await button('Страница 4').click();
  await expect.element(editorText()).toHaveTextContent('C');
});

test('copy explains scope inheritance without blocking unless the insertion changes grouping', async () => {
  const effect = scopeEffect(['A', 'B'], 'Смежные страницы');
  await openFixture(structureBook(['A', 'B'], [effect]));
  await button('Страница 2').click();
  await expect.element(editorText()).toHaveTextContent('B');

  const copy = button('Копировать текущую');
  await button('Страница 2 — действия').click();
  await copy.click();
  await expect.element(page.getByRole('status').getByText('Копия не наследует назначенные исходной странице эффекты'))
    .toBeVisible();
  await expect.element(button('Страница 3')).toHaveAttribute('aria-current', 'page');
  await expect.element(editorText()).toHaveTextContent('B');
  await editorText().click();
  await userEvent.keyboard('копия');
  const saved = await saveBook();
  expect(saved.pages[2].id).not.toBe(saved.pages[1].id);
  expect(saved.pages[2].document).not.toEqual(saved.pages[1].document);
  expect(saved.effects).toEqual([effect]);

  await button('Страница 1').click();
  await button('Страница 1 — действия').click();
  await copy.click();
  const dialog = page.getByRole('dialog', { name: 'Копировать страницу 1?' });
  await expect.element(dialog.getByText('Копия не наследует назначенные исходной странице эффекты')).toBeVisible();
  await expect.element(dialog.getByText(effect.name, { exact: true })).toBeVisible();
  expect(pageIds()).toEqual(saved.pages.map(({ id }) => id));
  await dialog.getByRole('button', { name: 'Копировать страницу' }).click();
  await expect.element(button('Страница 2')).toHaveAttribute('aria-current', 'page');
  const confirmed = await saveBook();
  expect(confirmed.pages[1].document).toEqual(confirmed.pages[0].document);
  expect(confirmed.effects).toEqual([effect]);
});

test('adjacent commands extend scope with the current effects filter hiding the target effects', async () => {
  const first = scopeEffect(['A', 'C'], 'Обе стороны');
  const next = scopeEffect(['C'], 'Со следующей');
  await openFixture(structureBook([
    'A',
    'B',
    'C',
  ], [first, next]));
  const fromPrevious = button('Назначить текущей эффекты предыдущей страницы');
  const fromNext = button('Назначить текущей эффекты следующей страницы');
  await button('Страница 1 — действия').click();
  await expect.element(fromPrevious).toBeDisabled();
  await userEvent.keyboard('{Escape}');

  await button('Страница 2').click();
  await button('Эффекты страницы').click();
  const effects = page.getByRole('dialog', { name: 'Эффекты страницы' });
  await effects.getByRole('searchbox', { name: 'Поиск эффектов' }).fill('Несуществующий эффект');
  await expect.element(effects.getByText(first.name, { exact: true })).not.toBeInTheDocument();

  await button('Страница 2 — действия').click();
  (fromPrevious.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await button('Страница 2 — действия').click();
  (fromNext.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('dialog', { name: /страницу.*\?$/ })).not.toBeInTheDocument();
  await effects.getByRole('button', { name: 'Закрыть', exact: true }).click();
  const saved = await saveBook();

  expect(saved.effects.map(({ id, pageIds }) => [id, pageIds])).toEqual([
    [
      first.id,
      [
        'A',
        'C',
        'B',
      ],
    ],
    [next.id, ['C', 'B']],
  ]);

  await button('Страница 3').click();
  await button('Страница 3 — действия').click();
  await expect.element(fromNext).toBeDisabled();
});

test('deleting a separator shows merged ranges and lost assignments in one confirmation', async () => {
  const grouped = scopeEffect(['A', 'C'], 'Одинаковое название');
  const unassigned = scopeEffect(['X'], 'Одинаковое название');
  await openFixture(structureBook([
    'A',
    'X',
    'C',
  ], [grouped, unassigned]));

  await button('Страница 2').click();
  await button('Страница 2 — действия').click();
  await button('Удалить текущую страницу').click();
  const dialog = page.getByRole('dialog', { name: 'Удалить страницу 2?' });
  await expect.element(dialog.getByText('Эффекты, требующие внимания: 2', { exact: true })).toBeVisible();
  await expect.element(dialog.getByText(/Назначенные ей эффекты сохранятся в каталоге произведения/)).toBeVisible();
  await expect.element(dialog.getByText('Останутся без страниц — 1', { exact: true })).toBeVisible();
  const groupedRow = dialog.getByRole('listitem').filter({ hasText: 'Вибрация · № 1' });
  const unassignedRow = dialog.getByRole('listitem').filter({ hasText: 'Вибрация · № 2' });

  await expect.element(groupedRow.getByText('1–2', { exact: true })).toBeVisible();
  await expect.element(groupedRow.getByText('Изменится непрерывность области действия')).toBeVisible();
  await expect.element(unassignedRow.getByText('Эффект останется без назначенных страниц')).toBeVisible();
  await groupedRow.getByText('UUID эффекта', { exact: true }).click();
  await unassignedRow.getByText('UUID эффекта', { exact: true }).click();
  await expect.element(groupedRow.getByText(grouped.id, { exact: true })).toBeVisible();
  await expect.element(unassignedRow.getByText(unassigned.id, { exact: true })).toBeVisible();
  expect(page.getByRole('dialog').all()).toHaveLength(1);
  expect(pageIds()).toEqual([
    'A',
    'X',
    'C',
  ]);
  await dialog.getByRole('button', { name: 'Удалить страницу' }).click();

  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button('Страница 2')).toHaveAttribute('aria-current', 'page');
  await expect.element(editorText()).toHaveTextContent('C');
  const saved = await saveBook();
  expect(saved.pages.map(({ id }) => id)).toEqual(['A', 'C']);
  expect(saved.effects).toEqual([grouped, { ...unassigned, pageIds: [] }]);
});


test('a move to the edge of the strip returns focus to the selected page', async () => {
  const effect = scopeEffect(['A', 'C'], 'Раздельный эффект');

  await openFixture(structureBook([
    'A',
    'B',
    'C',
  ], [effect]));
  const selected = button('Страница 2');

  (button('Страница 1').element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(selected).toHaveFocus();
  const move = button('Переместить страницу 2 влево');

  (move.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  const dialog = page.getByRole('dialog', { name: 'Переместить страницу 2 на позицию 1?' });

  await expect.element(dialog.getByRole('button', { name: 'Отмена' })).toHaveFocus();
  await userEvent.keyboard('{Tab}{Enter}');
  const first = button('Страница 1');

  await expect.element(first).toHaveAttribute('aria-current', 'page');
  await expect.element(first).toHaveFocus();
});
