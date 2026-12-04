import { StrictMode } from 'react';

import { render } from '@testing-library/react';

import { expect } from 'vitest';
import { page } from 'vitest/browser';

import { createProject, writeBookFixture } from '@root/tests/editor-effects/project';
import toneUrl from '@root/tests/fixtures/multipage-book/assets/tone.wav?url';

import { EditorScreen } from '../EditorScreen';
import { scopeEffect, structureBook } from '../book/tests/structureFixture';

export const audioId = 'c48b37d6-6b19-4bfc-a68c-7a2ef2c67ce0';
export const sourceUrl = new URL(toneUrl, location.href).href;

export const button = (name: string) => page.getByRole('button', { name, exact: true });
export const dialog = () => page.getByRole('dialog', { name: 'Эффекты страницы' });

export const openAudioProject = async () => {
  await page.viewport(1440, 900);
  const project = await createProject({ empty: true });
  const book = structureBook(['a', 'b'], [
    {
      id: audioId,
      kind: 'audio',
      name: 'Звук дождя',
      pageIds: ['a'],
      options: { src: sourceUrl },
    },
    scopeEffect(['a'], 'Импульс'),
  ]);

  await writeBookFixture(project.directory, book);
  render(
    <StrictMode>
      <EditorScreen />
    </StrictMode>,
  );
  await expect.element(button('Открыть проект')).toBeEnabled();
  await button('Открыть проект').click();
  await expect.element(button('Страница 2')).toBeVisible();
  await button('Эффекты страницы').click();
  await dialog().getByRole('button', { name: /^Звук дождя / }).click();
  await expect.element(button('Прослушать')).toBeEnabled();

  return project;
};

export const defer = <T,>() => {
  let complete: (value: T) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const promise = new Promise<T>((resolve, reject) => {
    complete = resolve;
    fail = reject;
  });

  return {
    promise,
    complete,
    fail,
  };
};
