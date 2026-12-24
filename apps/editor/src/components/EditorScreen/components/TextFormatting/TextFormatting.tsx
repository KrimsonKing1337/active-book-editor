import { type ChangeEvent, useState } from 'react';

import type { Editor } from '@tiptap/core';
import { useEditorState, type EditorStateSnapshot } from '@tiptap/react';

import {
  isTextColor,
  isTextFont,
  isTextSize,
  textSizeLimits,
} from '@active-book/book-builder/content/textStyle';

import type { TextPresetCatalog } from '../../book/textPresets';
import { CommandPopover } from '../CommandPopover';

import {
  type BasicMark,
  BlockFormatting,
  FontOptions,
  MarkButtons,
  StyleField,
} from './components';

import { readBlockFormatting } from './utils/blockFormatting';
import { LocalPresetStyle } from './presets/LocalPresetStyle';
import { TextPresets } from './presets/TextPresets';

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
  catalog?: TextPresetCatalog;
};

export const TextFormatting = ({
  editor,
  disabled,
  catalog,
}: TextFormattingProps) => {
  const [formRevision, setFormRevision] = useState(0);

  const selector = ({ editor }: EditorStateSnapshot) => {
    const current = editor!;

    return {
      inline: readTextFormatting(current.state),
      block: readBlockFormatting(current),
      hasSelection: !current.state.selection.empty,
    };
  };

  const {
    inline: formatting,
    block,
    hasSelection,
  } = useEditorState({ editor, selector });

  const hasFormattingControls = Boolean(catalog) || formatting !== null || block !== null;
  const isDisabled = disabled || !hasFormattingControls;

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

  type ColorField = 'color' | 'backgroundColor';

  const handleColor = (field: ColorField, value: string): boolean => {
    if (value === '') {
      return updateStyle({
        [field]: undefined,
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
      return updateStyle({ fontSize: undefined });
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
      updateStyle({ fontFamily: undefined });
    } else if (value === 'base') {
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

  let fontSelectValue = formatting?.fontFamily ?? '';

  if (formatting?.fontFamily === null) {
    fontSelectValue = 'base';
  }

  const hasPreset = Boolean(formatting?.presetId);

  let clearColor: (() => void) | undefined;
  let clearBackground: (() => void) | undefined;
  let clearSize: (() => void) | undefined;

  if (hasPreset) {
    clearColor = () => updateStyle({ color: null });
    clearBackground = () => updateStyle({ backgroundColor: null });
    clearSize = () => updateStyle({ fontSize: null });
  }

  const presetId = formatting?.presetId ?? null;
  const canApply = hasSelection && formatting !== null;
  const isBaseFontOption = hasPreset || fontSelectValue === 'base';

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

      {!disabled && catalog && (
        <TextPresets
          editor={editor}
          catalog={catalog}
          presetId={presetId}
          canApply={canApply}
        />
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
            onBase={clearColor}
          />

          <StyleField
            key={`background:${formRevision}`}
            kind="color"
            label="Цвет фона текста"
            value={formatting.backgroundColor}
            errorMessage={colorError}
            onApply={(val) => handleColor('backgroundColor', val)}
            onBase={clearBackground}
          />

          <StyleField
            key={`size:${formRevision}`}
            kind="size"
            label="Размер шрифта (px)"
            value={formatting.fontSize}
            errorMessage={sizeError}
            onApply={handleSize}
            onBase={clearSize}
          />

          <label className={styles.Label}>
            <span>
              Гарнитура
            </span>

            <select value={fontSelectValue} onChange={handleFontChanged}>
              <FontOptions />

              {isBaseFontOption && (
                <option value="base">
                  Базовое оформление
                </option>
              )}
            </select>
          </label>

          {catalog && (
            <LocalPresetStyle
              key={formRevision}
              formatting={formatting}
              update={updateStyle}
            />
          )}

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
