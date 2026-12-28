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

  const authoredEffect = effects.find(({ id }) => id === effectId);
  const effect = authoredEffect ?? effects.at(0);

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

  const selectValue = effect?.id ?? '';
  const assignButtonIsDisabled = areControlsDisabled || isAssigned;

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

          <select value={selectValue} disabled={areControlsDisabled} onChange={handleEffectChange}>
            {!effect && (
              <option value="">
                Нет аудиоэффектов с источником
              </option>
            )}

            {effects.map(({ id, name }) => {
              const label = name || id;

              return (
                <option key={id} value={id}>
                  {label}
                </option>
              );
            })}
          </select>
        </label>

        <label>
          <span>
            Команда аудио
          </span>

          <select value={command} disabled={areControlsDisabled} onChange={handleCommandChange}>
            {Object.entries(commands).map(([id, label]) => {
              return (
                <option key={id} value={id}>
                  {label}
                </option>
              );
            })}
          </select>
        </label>

        <button type="button" disabled={assignButtonIsDisabled} onClick={handleAssign}>
          {assignLabel}
        </button>
      </div>
    </details>
  );
};
