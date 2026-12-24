import { useState } from 'react';

import type { Editor } from '@tiptap/core';

import type { BookTextPreset } from '@active-book/types';

import { indexPresetStyles, type TextPresetCatalog } from '../../../book/textPresets';

import {
  applyTextPreset,
  detachTextPreset,
  startFormattingHistory,
} from '../utils/commands';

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
  const [editingId, setEditingId] = useState('');
  const [message, setMessage] = useState('');
  const { presets } = catalog;
  const editing = presets.find(({ id }) => id === editingId);

  const templates = builtinPresets.filter((builtin) => !presets.some(({ id }) => id === builtin.id));

  const handlePreset = (id: string) => {
    if (!id) {
      return;
    }

    const template = templates.find((entry) => entry.id === id);

    if (template && !catalog.save(template)) {
      return;
    }

    const chain = editor.chain();

    chain.command(startFormattingHistory);
    chain.command(applyTextPreset(id));
    chain.run();
  };

  const handleDetach = () => {
    const chain = editor.chain();

    chain.command(startFormattingHistory);
    chain.command(detachTextPreset(indexPresetStyles(presets)));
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

  return (
    <div className={styles.Controls}>
      <label className={styles.Label}>
        Пресет текста
        <select
          disabled={!canApply}
          value={presetId ?? ''}
          onChange={(event) => handlePreset(event.currentTarget.value)}
        >
          <option value="" disabled>Без пресета</option>
          <option value="mixed" disabled>Разные пресеты</option>

          {[...presets, ...templates].map(({ id, name }) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </label>

      <button type="button" disabled={!canApply || presetId === null} onClick={handleDetach}>
        Отвязать пресет
      </button>

      <details>
        <summary>Пресеты произведения</summary>

        <label className={styles.Label}>
          Редактировать пресет
          <select
            value={editingId}
            onChange={(event) => {
              setEditingId(event.currentTarget.value);
              setMessage('');
            }}
          >
            <option value="">Новый пресет</option>

            {presets.map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </label>

        <PresetForm key={editingId} preset={editing} onSave={handleSave} />

        {editing && (
          <button type="button" onClick={handleRemove}>
            Удалить пресет
          </button>
        )}

        {message && (
          <output>{message}</output>
        )}
      </details>
    </div>
  );
};
