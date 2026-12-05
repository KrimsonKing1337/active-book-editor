import { cleanup, render } from '@testing-library/react';

import {
  expect,
  test,
  vi,
} from 'vitest';
import { page } from 'vitest/browser';

import type { AuthoredEffect } from '@active-book/types';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';

import { EditorScreen } from '../EditorScreen';
import { structureBook } from '../book/tests/structureFixture';

import { draftToEffect } from '../components/PageEffects/context/drafts';
import { createVariants } from './effectCreationFixture';

import '../../../../../../../active-book-common/styles/styles.scss';
import '@active-book/core/styles/styles.scss';
import '@styles/styles.scss';

const button = (name: string) => page.getByRole('button', { name, exact: true });
const dialog = () => page.getByRole('dialog', { name: 'Эффекты страницы' });

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

const withoutGeneratedIds = (effect: AuthoredEffect): unknown => {
  return JSON.parse(JSON.stringify(effect, (key, value: unknown) => {
    if (key === 'id' && typeof value === 'string' && uuid.test(value)) {
      return '<uuid>';
    }

    return value;
  }));
};

test.each(['root', 'folder'])('creates every effect variant in the catalog %s', async (location) => {
  await page.viewport(1280, 900);
  const project = await createProject({ empty: true });
  try {
    const book = structureBook(['a', 'b']);
    await writeBookFixture(project.directory, book);
    render(<EditorScreen />);
    await button('Открыть проект').click();
    await button('Страница 2').click();
    await button('Эффекты страницы').click();

    const folderName = 'Новые эффекты';
    let menuName = 'Создать эффект в корне';
    if (location === 'folder') {
      await button('Создать папку').click();
      await dialog().getByRole('textbox', { name: 'Название папки' }).fill(folderName);
      await button('Сохранить папку').click();
      await expect.element(button(folderName)).toHaveAttribute('aria-expanded', 'true');
      menuName = `Создать эффект в папке ${folderName}`;
    }

    const variants = createVariants();
    const selectedIds: (string | null)[] = [];
    for (const variant of variants) {
      const {
        category,
        label,
        draft,
      } = variant;

      await button(menuName).click();
      const menu = dialog().getByRole('group', { name: menuName });
      await menu.getByRole('button', { name: category, exact: true }).click();
      await button(label).click();
      const nameField = dialog().getByRole('textbox', { name: 'Название эффекта', exact: true });
      await expect.element(nameField).toHaveValue(draft.name);
      await dialog().getByText('Папка и UUID', { exact: true }).click();

      const uuidField = dialog().getByRole('textbox', { name: 'UUID эффекта' });
      await expect.element(uuidField).toBeVisible();
      const selectedId = uuidField.element().getAttribute('value');
      expect(selectedId).toMatch(uuid);
      selectedIds.push(selectedId);
      await dialog().getByRole('button', { name: 'К каталогу', exact: true }).click();
    }

    expect(new Set(selectedIds).size).toBe(variants.length);
    await project.save();
    const saved = await project.readDocument();
    expect(saved.effects.map(({ id }) => id)).toEqual(selectedIds);

    let folderId: string | undefined;
    if (location === 'folder') {
      expect(saved.effectFolders).toEqual([{ name: folderName, id: expect.stringMatching(uuid) }]);
      folderId = saved.effectFolders[0].id;
    } else {
      expect(saved.effectFolders).toEqual([]);
    }

    const expectedEffects = variants.map(({ draft }) => {
      const effect = draftToEffect({ ...draft, pageIds: ['b'] });
      if (folderId) {
        return { ...effect, folderId };
      }

      return effect;
    });
    expect(saved.effects.map(withoutGeneratedIds)).toEqual(expectedEffects.map(withoutGeneratedIds));
  } finally {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    await project.dispose();
  }
});
