import { cleanup, render } from '@testing-library/react';
import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { createProject } from '@root/tests/editor-effects/project';

import { EditorScreen } from '../../../EditorScreen';

import { workspaceEditor } from './utils';

import '@active-book/common/styles';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

let project: Awaited<ReturnType<typeof createProject>>;

beforeEach(async () => {
  await page.viewport(1280, 900);
  project = await createProject({ empty: true });
  render(<EditorScreen />);
  await expect.element(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeEnabled();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await project.dispose();
});

test('Header insertion uses the keyboard selection and returns focus without replacing editor or page', async () => {
  await page.getByRole('button', { name: 'Добавить страницу', exact: true }).click();
  const activePage = page.getByRole('button', { name: 'Страница 2', exact: true });

  await expect.element(activePage).toHaveAttribute('aria-current', 'page');
  const editor = workspaceEditor();
  const root = editor.view.dom;
  const pageId = root.closest('[data-editor-page-id]')?.getAttribute('data-editor-page-id');
  const textbox = page.getByRole('textbox', { name: 'Текст страницы', exact: true });

  await textbox.fill('left selected right');
  await expect.poll(() => editor.getText()).toBe('left selected right');
  await textbox.click();
  await expect.poll(() => editor.isFocused).toBe(true);
  await userEvent.keyboard('{Control>}{Home}{/Control}{ArrowRight>5/}{Shift>}{ArrowRight>8/}{/Shift}');
  const { from, to } = editor.state.selection;

  expect(editor.state.doc.textBetween(from, to)).toBe('selected');
  await page.getByRole('button', { name: 'Вставить', exact: true }).click();
  await page.getByRole('button', { name: 'Добавить заголовок 1', exact: true }).click();
  await expect.poll(() => editor.isFocused).toBe(true);
  expect(editor.getJSON().content).toMatchObject([
    { type: 'paragraph', content: [{ type: 'text', text: 'left ' }] },
    { type: 'heading', attrs: { level: 1 } },
    { type: 'paragraph', content: [{ type: 'text', text: ' right' }] },
  ]);
  const insertedSelection = editor.state.selection.toJSON();

  await userEvent.keyboard('{Escape}');
  await expect.poll(() => editor.isFocused).toBe(false);
  expect(editor.state.selection.toJSON()).toEqual(insertedSelection);
  await page.getByRole('button', { name: 'Вставить', exact: true }).click();
  await page.getByRole('button', { name: 'Добавить параграф', exact: true }).click();
  await expect.poll(() => editor.isFocused).toBe(true);
  expect(workspaceEditor()).toBe(editor);
  expect(editor.view.dom).toBe(root);
  expect(root.closest('[data-editor-page-id]')?.getAttribute('data-editor-page-id')).toBe(pageId);
  expect(pageId).toBeTruthy();
  await expect.element(activePage).toHaveAttribute('aria-current', 'page');
  expect(editor.isDestroyed).toBe(false);
});

test('Header keeps two rows at desktop widths and its menus work with the keyboard', async () => {
  const header = page.getByRole('banner').element();
  const insert = page.getByRole('button', { name: 'Вставить', exact: true });
  const commands = page.getByRole('group', { name: 'Вставить', exact: true });

  for (const width of [
    1920,
    1440,
    1280,
  ]) {
    await page.viewport(width, 900);

    const buttons = page.getByRole('banner').getByRole('button').all();
    const rows = new Set(buttons.map((button) => Math.round(button.element().getBoundingClientRect().top)));

    expect(rows.size).toBe(2);
    expect(header.scrollWidth).toBe(header.clientWidth);
  }

  (insert.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(commands.getByRole('button', { name: 'Добавить параграф' })).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  await expect.element(commands.getByRole('button', { name: 'Добавить заголовок 1' })).toHaveFocus();

  await page.viewport(800, 600);
  const bounds = commands.element().getBoundingClientRect();

  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeLessThanOrEqual(800);
  expect(bounds.bottom).toBeLessThanOrEqual(600);
  await userEvent.keyboard('{Escape}');
  await expect.element(commands).not.toBeInTheDocument();
  await expect.element(insert).toHaveFocus();

  await insert.click();
  const view = page.getByRole('button', { name: 'Вид', exact: true });

  await view.click();
  await expect.element(commands).not.toBeInTheDocument();
  const background = page.getByRole('button', { name: 'Скрыть фон', exact: true });

  await expect.element(background).toHaveAttribute('aria-pressed', 'true');
  await background.click();
  await expect.element(page.getByRole('button', { name: 'Показать фон', exact: true }))
    .toHaveAttribute('aria-pressed', 'false');
  const projectName = header.querySelector('strong');

  expect(projectName).not.toBeNull();
  await page.elementLocator(projectName!).click();
  await expect.element(page.getByRole('group', { name: 'Вид', exact: true })).not.toBeInTheDocument();
});
