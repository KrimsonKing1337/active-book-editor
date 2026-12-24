import { type ChangeEvent, useState } from 'react';

import type { Editor } from '@tiptap/core';
import { useEditorState, type EditorStateSnapshot } from '@tiptap/react';

import {
  isTextColor,
  isTextFont,
  isTextSize,
  textSizeLimits,
} from '@active-book/book-builder/content/textStyle';

import { CommandPopover } from '../CommandPopover';

import {
  type BasicMark,
  BlockFormatting,
  FontOptions,
  MarkButtons,
  StyleField,
} from './components';

import { readBlockFormatting } from './utils/blockFormatting';

import {
  applyInlineStyle,
  resetTextFormatting,
  startFormattingHistory,
  readTextFormatting,
} from './utils';

import styles from './TextFormatting.module.scss';

const colorError = 'Укажите цвет в формате #RRGGBB';
const sizeError = `Введите целое число от ${textSizeLimits.min} до ${textSizeLimits.max}`;

type TextFormattingProps = {
  editor: Editor;
  disabled: boolean;
};

export const TextFormatting = ({ editor, disabled }: TextFormattingProps) => {
  const [formRevision, setFormRevision] = useState(0);

  const selector = ({ editor }: EditorStateSnapshot) => {
    const current = editor!;

    return {
      inline: readTextFormatting(current.state),
      block: readBlockFormatting(current),
    };
  };

  const { inline: formatting, block } = useEditorState({ editor, selector });

  const isDisabled = disabled || (formatting === null && block === null);

  const discardDrafts = () => {
    setFormRevision((revision) => revision + 1);
  };

  const handleReset = () => {
    resetTextFormatting(editor);
    discardDrafts();
  };

  const updateStyle = (patch: Parameters<typeof applyInlineStyle>[0]): boolean => {
    const chain = editor.chain();

    chain.command(startFormattingHistory);
    chain.command(applyInlineStyle(patch));

    return chain.run();
  };

  const handleColor = (field: 'color' | 'backgroundColor', value: string): boolean => {
    if (value === '') {
      return updateStyle({
        [field]: null,
      });
    }

    if (!isTextColor(value)) {
      return false;
    }

    return updateStyle({
      [field]: value.toLowerCase(),
    });
  };

  const handleSize = (value: string): boolean => {
    if (value === '') {
      return updateStyle({ fontSize: null });
    }

    const size = Number(value);
    const isIntegerInput = /^\d+$/u.test(value);

    if (!isIntegerInput || !isTextSize(size)) {
      return false;
    }

    return updateStyle({ fontSize: size });
  };

  const handleFontChanged = (e: ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.currentTarget;

    if (value === '') {
      updateStyle({ fontFamily: null });
    } else if (isTextFont(value)) {
      updateStyle({ fontFamily: value });
    }
  };

  const handleMark = (mark: BasicMark) => {
    const chain = editor.chain();

    chain.command(startFormattingHistory);

    if (formatting?.[mark] === true) {
      chain.unsetMark(mark);
    } else {
      chain.setMark(mark);
    }

    chain.run();
  };

  const fontSelectValue = formatting?.fontFamily ?? '';

  return (
    <CommandPopover
      label="Формат"
      disabled={isDisabled}
      keepOpenOnClick
      onClose={discardDrafts}
    >
      {!disabled && block && (
        <BlockFormatting editor={editor} formatting={block} />
      )}

      {!disabled && formatting && (
        <div className={styles.Controls}>
          <MarkButtons pressed={formatting} onToggle={handleMark} />

          <StyleField
            key={`color:${formRevision}`}
            kind="color"
            label="Цвет текста"
            value={formatting.color}
            errorMessage={colorError}
            onApply={(val) => handleColor('color', val)}
          />

          <StyleField
            key={`background:${formRevision}`}
            kind="color"
            label="Цвет фона текста"
            value={formatting.backgroundColor}
            errorMessage={colorError}
            onApply={(val) => handleColor('backgroundColor', val)}
          />

          <StyleField
            key={`size:${formRevision}`}
            kind="size"
            label="Размер шрифта (px)"
            value={formatting.fontSize}
            errorMessage={sizeError}
            onApply={handleSize}
          />

          <label className={styles.Label}>
            <span>
              Гарнитура
            </span>

            <select value={fontSelectValue} onChange={handleFontChanged}>
              <FontOptions />
            </select>
          </label>

          <button
            type="button"
            aria-keyshortcuts={'Control+\\ Meta+\\'}
            onClick={handleReset}
          >
            Сбросить форматирование
          </button>
        </div>
      )}

      <button
        type="button"
        data-close-command-popover
        onClick={() => editor.commands.focus()}
      >
        К тексту
      </button>
    </CommandPopover>
  );
};
