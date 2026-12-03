import { cleanup, render } from '@testing-library/react';

import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { BookPage } from '@active-book/book-builder/book';

import { Pages } from '../Pages';

afterEach(cleanup);

test('keeps page actions visible and reveals a programmatically selected page in a long book', async () => {
  await page.viewport(800, 600);
  const pages: BookPage[] = Array.from({ length: 300 }, (_, index) => ({
    id: String(index + 1),
    document: { type: 'doc', content: [] },
  }));
  const onChange = vi.fn();
  const onSelect = vi.fn();
  const props = {
    pages,
    onChange,
    onSelect,
    onExtendEffects: vi.fn(),
    disabled: false,
    notice: '',
  };
  const { rerender } = render(<Pages {...props} activeId="1" />);
  const strip = page.getByRole('navigation', { name: 'Страницы книги' });
  const list = strip.getByRole('list').element();
  const first = strip.getByRole('button', { name: 'Страница 1', exact: true });
  const last = strip.getByRole('button', { name: 'Страница 300', exact: true });
  const add = strip.getByRole('button', { name: 'Добавить страницу', exact: true });

  await expect.element(first).toHaveTextContent(/^1$/);
  await expect.element(strip.getByRole('button', { name: 'Переместить страницу 1 влево' })).toBeDisabled();
  const moveRight = strip.getByRole('button', { name: 'Переместить страницу 1 вправо' });

  await expect.element(moveRight).toHaveTextContent(/^→$/);
  await expect.element(moveRight).toHaveAttribute('title', 'Переместить страницу 1 вправо');
  expect(list.querySelectorAll('button')).toHaveLength(300);
  expect(list.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
  (first.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{End}');
  expect(onSelect).toHaveBeenLastCalledWith('300');
  rerender(<Pages {...props} activeId="300" />);
  await expect.element(last).toHaveAttribute('aria-current', 'page');
  await expect.element(last).toHaveTextContent(/^300$/);
  expect(list.scrollLeft).toBeGreaterThan(0);
  expect(last.element().getBoundingClientRect().right).toBeLessThanOrEqual(list.getBoundingClientRect().right + 1);
  expect(add.element().getBoundingClientRect().right).toBeLessThanOrEqual(800);

  const menu = strip.getByRole('button', { name: 'Страница 300 — действия', exact: true });

  await expect.element(menu).toHaveTextContent(/^Страница 300$/);
  list.scrollLeft = 0;
  expect(menu.element().getBoundingClientRect().left).toBeGreaterThan(list.getBoundingClientRect().right);
  expect(menu.element().getBoundingClientRect().right).toBeLessThanOrEqual(800);
  await menu.click();
  const actions = strip.getByRole('group', { name: 'Страница 300 — действия', exact: true });

  await expect.element(actions.getByRole('button', { name: 'Удалить текущую страницу' })).toBeEnabled();
  await userEvent.keyboard('{Escape}');

  await add.click();
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'append' });
  await expect.element(strip.getByRole('button', { name: 'Переместить страницу 300 вправо' })).toBeDisabled();
  const moveLeft = strip.getByRole('button', { name: 'Переместить страницу 300 влево' });

  await expect.element(moveLeft).toHaveTextContent(/^←$/);
  await expect.element(moveLeft).toHaveAttribute('title', 'Переместить страницу 300 влево');
  await moveLeft.click();
  expect(onChange).toHaveBeenLastCalledWith({
    kind: 'move',
    pageId: '300',
    direction: -1,
  });

  rerender(<Pages {...props} activeId="1" />);
  expect(list.scrollLeft).toBe(0);
  await expect.element(first).toHaveAttribute('aria-current', 'page');
  expect(list.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
});
