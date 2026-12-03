import { useState } from 'react';

import { render } from '@testing-library/react';

import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { SearchSelect } from './SearchSelect';

const options = [
  { label: 'Яркость', value: 'brightness' },
  { label: 'Контраст', value: 'contrast' },
  { label: 'Чёткость', value: 'sharpness' },
];

const Fixture = () => {
  const [selected, setSelected] = useState('contrast');

  return (
    <>
      <button type="button">
        Перед поиском
      </button>

      <SearchSelect
        value={selected}
        options={options}
        placeholder="Функция"
        onChange={setSelected}
      />

      <button type="button">
        После поиска
      </button>
    </>
  );
};

test('combobox keeps the input focused and separates active, selected and absent options', async () => {
  const view = render(<Fixture />);
  const input = page.getByRole('combobox', { name: 'Функция' });
  const previous = page.getByRole('button', { name: 'Перед поиском' });
  const next = page.getByRole('button', { name: 'После поиска' });

  (previous.element() as HTMLButtonElement).focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(input).toHaveFocus();
  const active = () => input.element().getAttribute('aria-activedescendant');
  const listId = input.element().getAttribute('aria-controls');

  expect(document.getElementById(listId!)?.role).toBe('listbox');
  expect(document.getElementById(active()!)?.textContent?.trim()).toBe('Контраст');
  await userEvent.keyboard('{ArrowDown}');
  expect(document.getElementById(active()!)?.textContent?.trim()).toBe('Чёткость');
  await expect.element(page.getByRole('option', { name: 'Контраст' })).toHaveAttribute('aria-selected', 'true');
  await expect.element(input).toHaveFocus();

  await input.fill('xyz');
  await expect.element(page.getByRole('status')).toHaveTextContent('Ничего не найдено');
  expect(active()).toBeNull();
  await input.fill('яркость');
  expect(document.getElementById(active()!)?.textContent?.trim()).toBe('Яркость');
  await userEvent.keyboard('{Enter}');
  await expect.element(input).toHaveValue('Яркость');
  await expect.element(input).toHaveFocus();
  expect(active()).toBeNull();
  expect(input.element().hasAttribute('aria-controls')).toBe(false);

  await userEvent.keyboard('{ArrowUp}');
  expect(document.getElementById(active()!)?.textContent?.trim()).toBe('Чёткость');
  await userEvent.keyboard('{Escape}');
  await expect.element(input).toHaveValue('Яркость');

  // Clicking an already focused, closed input must reopen the list.
  await input.click();
  await expect.element(input).toHaveAttribute('aria-expanded', 'true');
  await expect.element(input).toHaveFocus();
  expect(document.getElementById(active()!)?.textContent?.trim()).toBe('Яркость');
  await userEvent.keyboard('{Escape}');

  await userEvent.keyboard('{ArrowDown}{Tab}');
  await expect.element(next).toHaveFocus();
  await expect.element(input).toHaveAttribute('aria-expanded', 'false');

  await userEvent.keyboard('{Shift>}{Tab}{/Shift}{Shift>}{Tab}{/Shift}');
  await expect.element(previous).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  const lastOptionId = active()!;

  view.unmount();
  expect(document.getElementById(lastOptionId)).toBeNull();
});
