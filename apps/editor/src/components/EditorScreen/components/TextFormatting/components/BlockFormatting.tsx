import type { ChangeEvent } from 'react';

import type { Editor } from '@tiptap/core';

import { isTextAlignment } from '@active-book/book-builder/content/textBlocks';

import {
  type ListKind,
  type readBlockFormatting,
  setTextBlockKind,
  startFormattingHistory,
} from '../utils';

import styles from '../TextFormatting.module.scss';

type BlockFormattingProps = {
  editor: Editor;
  formatting: NonNullable<ReturnType<typeof readBlockFormatting>>;
};

export const BlockFormatting = ({ editor, formatting }: BlockFormattingProps) => {
  const {
    kind,
    alignment,
    list,
    canHeading,
    canSink,
    canLift,
  } = formatting;

  const startCommand = () => {
    return editor.chain().command(startFormattingHistory);
  };

  const handleKindChanged = (e: ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.currentTarget;

    if (value === 'paragraph' || value === 'h1' || value === 'h2') {
      startCommand().command(setTextBlockKind(value)).run();
    }
  };

  const handleAlignmentChanged = (e: ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.currentTarget;

    if (isTextAlignment(value)) {
      startCommand().setTextAlign(value).run();
    } else if (value === '') {
      startCommand().unsetTextAlign().run();
    }
  };

  const handleList = (next: ListKind) => {
    const command = startCommand();

    if (next === 'bulletList') {
      command.toggleBulletList();
    } else {
      command.toggleOrderedList();
    }

    command.run();
  };

  const handleLiftListItem = () => {
    startCommand().liftListItem('listItem').run();
  };

  const handleSinkListItem = () => {
    startCommand().sinkListItem('listItem').run();
  };

  const listKindIsBullet = list?.kind === 'bulletList';
  const listKindIsOrdered = list?.kind === 'orderedList';

  return (
    <div className={styles.Controls} role="group" aria-label="Блоки и списки">
      <label className={styles.Label}>
        <span>
          Тип блока
        </span>

        <select value={kind} onChange={handleKindChanged}>
          <option value="mixed" disabled>
            Разные типы
          </option>

          <option value="paragraph">
            Абзац
          </option>

          <option value="h1" disabled={!canHeading}>
            Заголовок 1
          </option>

          <option value="h2" disabled={!canHeading}>
            Заголовок 2
          </option>
        </select>
      </label>

      <label className={styles.Label}>
        <span>
          Выравнивание
        </span>

        <select value={alignment} onChange={handleAlignmentChanged}>
          <option value="mixed" disabled>
            Разные значения
          </option>

          <option value="">
            По умолчанию
          </option>

          <option value="left">
            По левому краю
          </option>

          <option value="center">
            По центру
          </option>

          <option value="right">
            По правому краю
          </option>

          <option value="justify">
            По ширине
          </option>
        </select>
      </label>

      <div className={styles.ListButtons}>
        <button
          type="button"
          disabled={!list}
          aria-pressed={listKindIsBullet}
          onClick={() => handleList('bulletList')}
        >
          Маркированный список
        </button>

        <button
          type="button"
          disabled={!list}
          aria-pressed={listKindIsOrdered}
          onClick={() => handleList('orderedList')}
        >
          Нумерованный список
        </button>

        <button
          type="button"
          disabled={!canLift}
          onClick={handleLiftListItem}
        >
          Уменьшить отступ
        </button>

        <button
          type="button"
          disabled={!canSink}
          onClick={handleSinkListItem}
        >
          Увеличить отступ
        </button>
      </div>
    </div>
  );
};
