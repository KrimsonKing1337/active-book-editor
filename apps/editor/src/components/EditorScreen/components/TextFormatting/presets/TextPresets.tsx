import { type ChangeEvent, useState } from 'react';

import type { Editor } from '@tiptap/core';

import type { BookTextPreset } from '@active-book/types';

import {
  type TextPresetCatalog,
  indexPresetStyles,
} from '@components/EditorScreen/book/textPresets';

import {
  applyTextPreset,
  detachTextPreset,
  startFormattingHistory,
} from '../utils/commands';

import { mixedTextPresetId } from '../utils/selection';

import { builtinPresets } from './builtins';
import { PresetForm } from './PresetForm';

import styles from '../TextFormatting.module.scss';

type TextPresetsProps = {
  editor: Editor;
  catalog: TextPresetCatalog;
  presetId: string | null;
  canApply: boolean;
};

export const TextPresets = ({
  editor,
  catalog,
  presetId,
  canApply,
}: TextPresetsProps) => {
  const { presets } = catalog;

  const [editingId, setEditingId] = useState('');
  const [message, setMessage] = useState('');

  const editing = presets.find(({ id }) => id === editingId);

  const presetIds = presets.map(({ id }) => id);
  const presetIdSet = new Set(presetIds);

  const templates = builtinPresets.filter(({ id }) => !presetIdSet.has(id));

  const handlePreset = (id: string) => {
    if (!presetIdSet.has(id)) {
      const template = templates.find((cur) => cur.id === id);

      if (!template) {
        return;
      }

      const wasSaved = catalog.save(template);

      if (!wasSaved) {
        return;
      }
    }

    const chain = editor.chain();

    chain.command(startFormattingHistory);
    chain.command(applyTextPreset(id));

    chain.run();
  };

  const handleDetach = () => {
    const chain = editor.chain();

    chain.command(startFormattingHistory);

    const indexedPresetStyles = indexPresetStyles(presets);
    chain.command(detachTextPreset(indexedPresetStyles));

    chain.run();
  };

  const handleSave = (preset: BookTextPreset) => {
    if (catalog.save(preset)) {
      setEditingId(preset.id);
      setMessage('Пресет сохранён');
    }
  };

  const handleRemove = () => {
    const result = catalog.remove(editingId);

    if (result === 'inUse') {
      setMessage('Пресет используется. Снимите привязку со связанных фрагментов перед удалением');
    } else if (result === 'removed') {
      setEditingId('');
      setMessage('Пресет удалён');
    }
  };

  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setEditingId(e.currentTarget.value);
    setMessage('');
  };

  const allPresets = [...presets, ...templates];
  const detachButtonDisabled = !canApply || presetId === null;

  return (
    <div className={styles.Controls}>
      <label className={styles.Label}>
        <span>
          Пресет текста
        </span>

        <select
          disabled={!canApply}
          value={presetId ?? ''}
          onChange={(e) => handlePreset(e.currentTarget.value)}
        >
          <option value="" disabled>
            Без пресета
          </option>

          <option value={mixedTextPresetId} disabled>
            Разные пресеты
          </option>

          {allPresets.map(({ id, name }) => {
            return (
              <option key={id} value={id}>
                {name}
              </option>
            );
          })}
        </select>
      </label>

      <button
        type="button"
        disabled={detachButtonDisabled}
        onClick={handleDetach}
      >
        Отвязать пресет
      </button>

      <details>
        <summary>
          Пресеты произведения
        </summary>

        <label className={styles.Label}>
          <span>
            Редактировать пресет
          </span>

          <select value={editingId} onChange={handleChange}>
            <option value="">
              Новый пресет
            </option>

            {presets.map(({ id, name }) => {
              return (
                <option key={id} value={id}>
                  {name}
                </option>
              );
            })}
          </select>
        </label>

        <PresetForm
          key={editingId}
          preset={editing}
          onSave={handleSave}
        />

        {editing && (
          <button type="button" onClick={handleRemove}>
            Удалить пресет
          </button>
        )}

        {message && (
          <output>
            {message}
          </output>
        )}
      </details>
    </div>
  );
};
