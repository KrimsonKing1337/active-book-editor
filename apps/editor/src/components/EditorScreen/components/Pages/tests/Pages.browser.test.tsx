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

  expect(list.querySelectorAll('button')).toHaveLength(300);
  expect(list.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
  (first.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{End}');
  expect(onSelect).toHaveBeenLastCalledWith('300');
  rerender(<Pages {...props} activeId="300" />);
  await expect.element(last).toHaveAttribute('aria-current', 'page');
  expect(list.scrollLeft).toBeGreaterThan(0);
  expect(last.element().getBoundingClientRect().right).toBeLessThanOrEqual(list.getBoundingClientRect().right + 1);
  expect(add.element().getBoundingClientRect().right).toBeLessThanOrEqual(800);

  await add.click();
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'append' });
  await expect.element(strip.getByRole('button', { name: 'Переместить страницу 300 вниз' })).toBeDisabled();

  rerender(<Pages {...props} activeId="1" />);
  expect(list.scrollLeft).toBe(0);
  await expect.element(first).toHaveAttribute('aria-current', 'page');
  expect(list.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
});
