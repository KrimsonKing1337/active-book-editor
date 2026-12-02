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

import type { AuthoredEffect } from '@active-book/types';

import type { CatalogAccess, CatalogSnapshot } from '@components/EditorScreen/book/effectCatalog';

import { FolderScope } from './FolderScope';

const folder = { id: 'folder', name: 'Ветер' };
const member = (id: string, pageIds: string[]): AuthoredEffect => ({
  id,
  name: id,
  kind: 'vibration',
  folderId: folder.id,
  pageIds,
  options: { duration: 100 },
});

const renderFolderScope = () => {
  let snapshot: CatalogSnapshot | null = {
    effects: [member('first', ['p1'])],
    effectFolders: [folder],
    revision: 1,
    pageIds: ['p1', 'p2'],
  };

  const write = vi.fn<CatalogAccess['write']>(() => true);
  const close = vi.fn();
  const panel = () => {
    const current = snapshot;
    const access: CatalogAccess = {
      effects: current?.effects ?? [],
      effectFolders: current?.effectFolders ?? [],
      read: () => snapshot,
      write,
    };

    return (
      <FolderScope
        catalog={access}
        folder={folder}
        pageIds={current?.pageIds ?? []}
        onDone={close}
      />
    );
  };
  const rendered = render(panel());

  return {
    write,
    close,
    replace: (next: CatalogSnapshot | null) => {
      snapshot = next;
      rendered.rerender(panel());
    },
  };
};

const stageReplacement = (value: string) => {
  fireEvent.change(screen.getByRole('combobox', { name: 'Способ назначения' }), { target: { value: 'replace' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Номера страниц' }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Применить к папке' }));
};

const confirm = () => fireEvent.click(screen.getByRole('button', { name: 'Подтвердить замену назначений' }));

test('replacement recomputes membership and asks again before publishing the latest affected effects', () => {
  const {
    write,
    close,
    replace,
  } = renderFolderScope();
  stageReplacement('2');
  expect(write).not.toHaveBeenCalled();

  const effects = [member('first', ['p1']), member('second', ['p1'])];
  replace({
    effects,
    effectFolders: [folder],
    pageIds: ['p1', 'p2'],
    revision: 2,
  });
  confirm();
  expect(write).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('Состав папки или назначения изменились');

  confirm();
  expect(write).toHaveBeenCalledExactlyOnceWith({
    effectFolders: [folder],
    effects: effects.map((effect) => ({ ...effect, pageIds: ['p2'] })),
  }, 2);
  expect(close).toHaveBeenCalledOnce();
});

test('explains an invalid range and prevents applying it', () => {
  const { write } = renderFolderScope();
  const input = screen.getByRole('textbox', { name: 'Номера страниц' });
  const button = screen.getByRole('button', { name: 'Применить к папке' });

  fireEvent.change(input, { target: { value: '3' } });
  expect(button).toBeDisabled();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveTextContent('Некорректный диапазон');
  expect(input).toHaveAccessibleDescription(/от 1 до 2/);
  fireEvent.click(button);
  expect(write).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: '1–2' } });
  expect(button).toBeEnabled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('rejects stale page positions and lets the author reset the unfinished input', () => {
  const { write, replace } = renderFolderScope();
  stageReplacement('2');

  replace({
    effects: [member('first', ['p1'])],
    effectFolders: [folder],
    pageIds: ['p2', 'p1'],
    revision: 2,
  });
  expect(screen.getByRole('button', { name: 'Подтвердить замену назначений' })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('Порядок страниц изменился');
  fireEvent.click(screen.getByRole('button', { name: 'Обновить список страниц' }));
  expect(screen.getByRole('textbox', { name: 'Номера страниц' })).toHaveValue('');
  expect(write).not.toHaveBeenCalled();
});

test('cancel and replaced sessions discard pending changes', () => {
  const {
    write,
    close,
    replace,
  } = renderFolderScope();
  stageReplacement('2');
  fireEvent.click(screen.getByRole('button', { name: 'Отмена замены' }));
  expect(write).not.toHaveBeenCalled();

  stageReplacement('2');
  replace(null);
  fireEvent.click(screen.getByRole('button', { name: 'Обновить список страниц' }));
  fireEvent.click(screen.getByRole('button', { name: 'Применить к папке' }));
  expect(write).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledOnce();
});
