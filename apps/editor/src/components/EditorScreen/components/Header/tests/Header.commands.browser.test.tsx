import {
  cleanup,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
} from 'vitest';
import { page } from 'vitest/browser';

import { Header } from '../Header';

import { createHeaderFixture } from './fixture';

afterEach(cleanup);

test('forwards exact insert/import arguments, preserves the media slot and blocks commands when disabled', async () => {
  const {
    props,
    commands,
    busyProps,
  } = createHeaderFixture();
  const user = userEvent.setup();
  const { rerender } = render(<Header {...props} />);
  const names = [
    'Добавить Счётчик',
    'Добавить параграф',
    'Добавить заголовок 1',
    'Добавить заголовок 2',
    'Добавить карусель',
  ];
  const importer = page.getByRole('button', { name: 'Импортировать .tgz' });
  const insert = page.getByRole('button', { name: 'Вставить', exact: true });

  await importer.click();
  await insert.click();
  const custom = screen.getByRole('button', { name: 'Добавить Счётчик' });

  expect(custom).toHaveAttribute('title', 'Fixture counter');

  for (const name of names) {
    await page.getByRole('button', { name }).click();
    await insert.click();
  }

  expect(commands.onInsertTextBlock.mock.calls).toEqual([
    [{ type: 'paragraph' }],
    [{ type: 'heading', attrs: { level: 1 } }],
    [{ type: 'heading', attrs: { level: 2 } }],
  ]);
  expect(commands.onInsertCustomComponent.mock.calls).toEqual([['@fixture/components', 'Counter']]);
  expect(commands.onInsertCarousel).toHaveBeenCalledTimes(1);
  expect(commands.onImportCustomComponents.mock.calls).toEqual([[]]);
  const media = screen.getByRole('button', { name: 'Медиа-инструменты' });
  const inserts = screen.getByRole('group', { name: 'Вставить' });

  expect(inserts).toContainElement(media);
  expect(inserts).toContainElement(custom);
  expect(inserts).not.toContainElement(screen.getByRole('button', { name: 'Собрать книгу' }));
  rerender(<Header {...busyProps} />);
  await expect.element(importer).toBeDisabled();

  for (const name of names) {
    const button = screen.getByRole('button', { name });

    expect(button).toBeDisabled();
    await user.click(button);
  }

  expect(commands.onInsertTextBlock).toHaveBeenCalledTimes(3);
  expect(commands.onInsertCustomComponent).toHaveBeenCalledTimes(1);
  expect(commands.onInsertCarousel).toHaveBeenCalledTimes(1);
  expect(commands.onImportCustomComponents).toHaveBeenCalledTimes(1);
});

test('distinguishes build progress from project busy and applies both build disabling conditions', async () => {
  const {
    props,
    commands,
    busyProps,
  } = createHeaderFixture();
  const user = userEvent.setup();
  const { rerender } = render(<Header {...props} />);

  await user.click(screen.getByRole('button', { name: 'Собрать книгу' }));
  expect(commands.onBuildBook.mock.calls).toEqual([[]]);
  rerender(<Header {...props} build={{ ...props.build, state: 'building' }} />);
  const building = screen.getByRole('button', { name: 'Сборка...' });

  expect(building).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled();
  const insert = page.getByRole('button', { name: 'Вставить', exact: true });

  await insert.click();
  expect(screen.getByRole('button', { name: 'Добавить карусель' })).toBeEnabled();
  await insert.click();
  await user.click(building);
  expect(commands.onBuildBook).toHaveBeenCalledTimes(1);
  rerender(<Header
    {...busyProps}
    build={{ ...busyProps.build, state: 'success' }}
  />);
  const blocked = screen.getByRole('button', { name: 'Собрать книгу' });

  expect(blocked).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Подождите...' })).toBeDisabled();
  await user.click(blocked);
  expect(commands.onBuildBook).toHaveBeenCalledTimes(1);
  rerender(<Header {...props} build={{ ...props.build, state: 'error' }} />);
  expect(screen.getByRole('button', { name: 'Собрать книгу' })).toBeEnabled();
  expect(commands.onBuildBook).toHaveBeenCalledTimes(1);
});

test('preview is available without a previous build and shares build disabling conditions', async () => {
  const {
    props,
    commands,
    busyProps,
  } = createHeaderFixture();
  const user = userEvent.setup();
  const { rerender } = render(<Header {...props} />);
  const reader = screen.getByRole('button', { name: 'Предпросмотр' });

  rerender(<Header {...props} build={{ ...props.build, hasProject: false }} />);
  expect(reader).toBeDisabled();
  expect(reader).toHaveAccessibleDescription('Сначала сохраните проект для предпросмотра');
  expect(screen.getByRole('button', { name: 'Собрать книгу' })).toBeEnabled();
  await user.click(reader);
  expect(commands.onPreviewBook).not.toHaveBeenCalled();

  rerender(<Header {...props} />);
  expect(reader).toBeEnabled();
  await user.click(reader);
  expect(commands.onPreviewBook).toHaveBeenCalledOnce();
  expect(commands.onBuildBook).not.toHaveBeenCalled();

  rerender(<Header {...props} build={{ ...props.build, state: 'building' }} />);
  expect(reader).toBeDisabled();
  await user.click(reader);

  rerender(<Header {...busyProps} />);
  expect(reader).toBeDisabled();
  await user.click(reader);
  expect(commands.onPreviewBook).toHaveBeenCalledOnce();

  rerender(<Header {...props} build={{ ...props.build, state: 'error' }} />);
  expect(reader).toBeEnabled();
  await user.click(reader);
  expect(commands.onPreviewBook).toHaveBeenCalledTimes(2);
});
