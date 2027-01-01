import {
  type SubmitEvent,
  type ChangeEvent,
  useId,
  useState,
} from 'react';

import type { Editor } from '@tiptap/core';
import { type EditorStateSnapshot, useEditorState } from '@tiptap/react';

import type { AuthoredEffect, BookSegmentAttributes } from '@active-book/types';

import { getSegmentEffectIssue } from '@active-book/book-builder/authoredEffects';

import { CommandPopover } from '@components/EditorScreen/components/CommandPopover';

import { readActionParts } from '../StoryWindows/actionSelection';

import {
  canInsertSegment,
  canWrapSegment,
  deleteSegment,
  insertSegment,
  readSegments,
  readSelectedSegmentId,
  unwrapSegment,
  updateSegment,
  wrapSegment,
} from './commands';

import styles from './SegmentNode.module.scss';

const effectKinds: Record<AuthoredEffect['kind'], string> = {
  audio: 'Аудио',
  visual: 'Визуальный эффект',
  vibration: 'Вибрация',
  flashlight: 'Фонарик',
};

const issueMessages = {
  missing: 'Эффект отсутствует в каталоге',
  scope: 'Эффект не назначен этой странице',
  autoplay: 'В настройках эффекта включён автозапуск',
  audioSource: 'В настройках эффекта не выбран файл',
  visualSource: 'В настройках эффекта не выбран источник',
};

const readControls = ({ editor }: EditorStateSnapshot<Editor>) => {
  const { state } = editor;

  const id = readSelectedSegmentId(state);

  let segment;

  if (id) {
    segment = readSegments(state.doc).find(({ attrs }) => attrs.id === id);
  }

  const actionIds: string[] = [];

  if (segment) {
    for (const { attrs } of readActionParts(state.doc)) {
      if (attrs.type === 'audio') {
        actionIds.push(attrs.effectId);
      }
    }
  }

  const segmentAttrs = segment?.attrs ?? null;

  return {
    segment: segmentAttrs,
    canInsert: canInsertSegment(state),
    canWrap: canWrapSegment(state),
    actionIds,
  };
};

type SegmentAuthoringProps = {
  editor: Editor;
  pageId: string;
  effects: readonly AuthoredEffect[];
  disabled: boolean;
};

type SegmentSettingsProps = SegmentAuthoringProps & {
  attrs: BookSegmentAttributes;
  actionIds: readonly string[];
  confirming: boolean;
  onConfirmingChange: (confirming: boolean) => void;
};

const SegmentSettings = ({
  editor,
  pageId,
  effects,
  disabled,
  attrs,
  actionIds,
  confirming,
  onConfirmingChange,
}: SegmentSettingsProps) => {
  const descriptionPrefix = useId();

  const {
    id,
    label,
    showLabel = false,
    isInitial = false,
    effectIds = [],
  } = attrs;

  const effectOptions = effects.map((effectCur) => {
    const {
      id: effectId,
      kind,
      name,
    } = effectCur;

    const selected = effectIds.includes(effectId);
    const issue = getSegmentEffectIssue(effectCur, pageId);

    let reason = issue ? issueMessages[issue] : '';

    if (!reason && actionIds.includes(effectId)) {
      reason = 'Эффект используется текстовым действием на этой странице';
    }

    const title = `${effectKinds[kind]} — ${name || effectId}`;
    const descriptionId = reason ? `${descriptionPrefix}-${effectId}` : undefined;

    return {
      effectId,
      selected,
      reason,
      title,
      descriptionId,
    };
  });

  const handleRename = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    const form = new FormData(e.currentTarget);
    const value = form.get('label');
    const nextLabel = typeof value === 'string' ? value.trim() : '';

    if (nextLabel) {
      updateSegment(editor, { id, changes: { label: nextLabel } });
    }
  };

  const handleToggleEffect = (effectId: string, checked: boolean) => {
    let nextIds: string[];

    if (checked) {
      nextIds = [...effectIds, effectId];
    } else {
      nextIds = effectIds.filter((idCur) => idCur !== effectId);
    }

    updateSegment(editor, { id, changes: { effectIds: nextIds } });
  };

  const handleInitialChange = (e: ChangeEvent<HTMLInputElement>) => {
    updateSegment(editor, { id, changes: { isInitial: e.target.checked } });
  };

  const handleShowLabelChange = (e: ChangeEvent<HTMLInputElement>) => {
    updateSegment(editor, { id, changes: { showLabel: e.target.checked } });
  };

  return (
    <div className={styles.Options}>
      <form className={styles.Options} onSubmit={handleRename}>
        <label className={styles.Options}>
          <span>
            Название сегмента
          </span>

          <input
            key={label}
            name="label"
            defaultValue={label}
            disabled={disabled}
            required
          />
        </label>

        <button type="submit" disabled={disabled}>
          Сохранить название
        </button>
      </form>

      <label>
        <input
          type="checkbox"
          checked={showLabel}
          disabled={disabled}
          onChange={handleShowLabelChange}
        />

        <span>
          Показывать название читателю
        </span>
      </label>

      <label>
        <input
          type="checkbox"
          checked={isInitial}
          disabled={disabled}
          onChange={handleInitialChange}
        />

        <span>
          Начальный сегмент
        </span>
      </label>

      <fieldset className={styles.Options} disabled={disabled}>
        <legend>
          Эффекты сегмента
        </legend>

        {effects.length === 0 && (
          <small>
            В каталоге книги пока нет эффектов
          </small>
        )}

        {effectOptions.map((effectOptionCur) => {
          const {
            effectId,
            selected,
            reason,
            title,
            descriptionId,
          } = effectOptionCur;

          const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
            handleToggleEffect(effectId, e.target.checked);
          };

          return (
            <div key={effectId} className={styles.Options}>
              <label>
                <input
                  type="checkbox"
                  checked={selected}
                  disabled={!!reason && !selected}
                  aria-describedby={descriptionId}
                  onChange={handleChange}
                />

                <span>
                  {title}
                </span>
              </label>

              {reason && (
                <small id={descriptionId}>
                  {reason}
                </small>
              )}
            </div>
          );
        })}
      </fieldset>

      <button
        type="button"
        disabled={disabled}
        data-close-command-popover
        onClick={() => unwrapSegment(editor, id)}
      >
        Снять обёртку сегмента
      </button>

      {!confirming && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onConfirmingChange(true)}
        >
          Удалить сегмент
        </button>
      )}

      {confirming && (
        <div className={styles.Options} role="group" aria-label="Подтверждение удаления сегмента">
          <small>
            Сегмент и весь его текст будут удалены
          </small>

          <button
            type="button"
            disabled={disabled}
            data-close-command-popover
            onClick={() => deleteSegment(editor, id)}
          >
            Удалить сегмент с содержимым
          </button>

          <button
            type="button"
            onClick={() => onConfirmingChange(false)}
          >
            Отмена
          </button>
        </div>
      )}
    </div>
  );
};

export const SegmentAuthoring = (props: SegmentAuthoringProps) => {
  const { editor, disabled } = props;

  const [confirmingId, setConfirmingId] = useState<string>();

  const {
    segment,
    canInsert,
    canWrap,
    actionIds,
  } = useEditorState({ editor, selector: readControls });

  const handleConfirmingChange = (confirming: boolean) => {
    if (!segment) {
      return;
    }

    const id = confirming ? segment.id : undefined;

    setConfirmingId(id);
  };

  const insertButtonIsDisabled = disabled || !canInsert;
  const wrapButtonIsDisabled = disabled || !canWrap;
  const confirming = confirmingId === segment?.id;

  return (
    <CommandPopover
      label="Сегменты"
      disabled={disabled}
      keepOpenOnClick
      onClose={() => setConfirmingId(undefined)}
    >
      <button
        type="button"
        disabled={insertButtonIsDisabled}
        data-close-command-popover
        onClick={() => insertSegment(editor)}
      >
        Вставить сегмент
      </button>

      <button
        type="button"
        disabled={wrapButtonIsDisabled}
        data-close-command-popover
        onClick={() => wrapSegment(editor)}
      >
        Обернуть блоки в сегмент
      </button>

      {segment ? (
        <SegmentSettings
          key={segment.id}
          {...props}
          attrs={segment}
          actionIds={actionIds}
          confirming={confirming}
          onConfirmingChange={handleConfirmingChange}
        />
      ) : (
        <small>
          Поставьте курсор в сегмент, чтобы открыть его настройки
        </small>
      )}
    </CommandPopover>
  );
};
