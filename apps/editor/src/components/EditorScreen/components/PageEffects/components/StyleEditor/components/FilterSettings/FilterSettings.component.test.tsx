import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import {
  expect,
  test,
  vi,
} from 'vitest';

import type { FilterOperation } from '@active-book/book-builder/effects';

import { FilterSettings } from './FilterSettings';

test('a saved filter without an ID keeps its unfinished value across unrelated form renders', () => {
  const operation: FilterOperation = {
    property: 'filter',
    function: 'brightness',
    value: '120%',
  };
  const apply = vi.fn();
  const { container, rerender } = render(<FilterSettings operations={[operation]} onApply={apply} />);

  container.querySelector('details')?.setAttribute('open', '');
  fireEvent.click(screen.getByRole('button', { name: /filter → brightness/ }));
  const input = screen.getByRole('textbox', { name: 'Значение brightness' });
  expect(input).toHaveValue('120');

  fireEvent.change(input, { target: { value: '136' } });
  rerender(<FilterSettings operations={[{ ...operation }]} onApply={apply} />);
  expect(screen.getByRole('textbox', { name: 'Значение brightness' })).toHaveValue('136');
  expect(apply).not.toHaveBeenCalled();
});
