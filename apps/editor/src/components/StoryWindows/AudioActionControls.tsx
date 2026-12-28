import { type ChangeEvent, useState } from 'react';

import type { Editor } from '@tiptap/core';

import type {
  AuthoredAudioEffect,
  BookAudioCommand,
  BookAudioTextAction,
} from '@active-book/types';

import { assignAudioAction } from './commands';

import styles from './StoryWindows.module.scss';

type AudioActionControlsProps = {
  editor: Editor;
  effects: readonly AuthoredAudioEffect[];
  action?: BookAudioTextAction;
  disabled: boolean;
};

const commands: Record<BookAudioCommand, string> = {
  play: 'Воспроизвести',
  pause: 'Приостановить',
  stop: 'Остановить',
};

export const AudioActionControls = ({
  editor,
  effects,
  action,
  disabled,
}: AudioActionControlsProps) => {
  const [effectId, setEffectId] = useState(action?.effectId ?? '');
  const [command, setCommand] = useState<BookAudioCommand>(action?.command ?? 'play');

  const effect = effects.find(({ id }) => id === effectId) ?? effects.at(0);

  const isAssigned = action?.effectId === effect?.id && action?.command === command;
  const areControlsDisabled = disabled || !effect;
  const assignLabel = action ? 'Изменить аудиодействие' : 'Назначить аудиодействие';

  const handleEffectChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setEffectId(e.currentTarget.value);
  };

  const handleCommandChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.currentTarget;

    if (value === 'play' || value === 'pause' || value === 'stop') {
      setCommand(value);
    }
  };

  const handleAssign = () => {
    if (effect) {
      assignAudioAction(editor, { effectId: effect.id, command });
    }
  };

  return (
    <details open={!!action}>
      <summary>
        Аудиодействие
      </summary>

      <div className={styles.WindowControls}>
        <label>
          <span>
            Аудиоэффект страницы
          </span>

          <select value={effect?.id ?? ''} disabled={areControlsDisabled} onChange={handleEffectChange}>
            {!effect && (
              <option value="">
                Нет аудиоэффектов с источником
              </option>
            )}

            {effects.map(({ id, name }) => (
              <option key={id} value={id}>
                {name || id}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>
            Команда аудио
          </span>

          <select value={command} disabled={areControlsDisabled} onChange={handleCommandChange}>
            {Object.entries(commands).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <button type="button" disabled={areControlsDisabled || isAssigned} onClick={handleAssign}>
          {assignLabel}
        </button>
      </div>
    </details>
  );
};
