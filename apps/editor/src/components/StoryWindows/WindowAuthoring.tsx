import { type ChangeEvent, useState } from 'react';

import type { Editor } from '@tiptap/core';
import { type EditorStateSnapshot, useEditorState } from '@tiptap/react';

import type { BookStoryWindowNode } from '@active-book/types';

import { CommandPopover } from '@components/EditorScreen/components/CommandPopover';

import {
  type ActionSelection,
  readActionParts,
  readActionSelection,
} from './actionSelection';

import {
  assignWindow,
  clearTextAction,
  deleteStoryWindow,
  editStoryWindow,
  finishStoryWindow,
  renameStoryWindow,
} from './commands';

import { windowEditingKey } from './extensions';
import { getWindowPositions } from './windowNodes';

import styles from './StoryWindows.module.scss';

type WindowMenuItem = BookStoryWindowNode['attrs'] & {
  usage: number;
};

const readWindowControls = ({ editor }: EditorStateSnapshot) => {
  const { state } = editor!;

  const positions = getWindowPositions(state.doc);
  const uses = new Map<string, Set<string>>();

  if (positions.length) {
    for (const { attrs } of readActionParts(state.doc)) {
      let ids = uses.get(attrs.windowId);

      if (!ids) {
        ids = new Set();
        uses.set(attrs.windowId, ids);
      }

      ids.add(attrs.id);
    }
  }

  const windows: WindowMenuItem[] = positions.map(({ attrs }) => {
    const usage = uses.get(attrs.id)?.size ?? 0;

    return { ...attrs, usage };
  });

  return {
    available: windows,
    selection: readActionSelection(state),
    editingId: windowEditingKey.getState(state)?.id,
  };
};

type WindowAuthoringProps = {
  editor: Editor;
  disabled: boolean;
};

const EditWindowControls = ({
  editor,
  disabled,
  window,
}: WindowAuthoringProps & {
  window: WindowMenuItem;
}) => {
  const handleSaveTitle = (e: ChangeEvent<HTMLFormElement>) => {
    e.preventDefault();

    const form = new FormData(e.currentTarget);
    const title = form.get('title');

    if (typeof title === 'string') {
      renameStoryWindow(editor, title);
    }
  };

  return (
    <div className={styles.WindowControls}>
      <form className={styles.WindowControls} onSubmit={handleSaveTitle}>
        <label>
          <span>
            Заголовок окна
          </span>

          <input
            key={window.title}
            name="title"
            defaultValue={window.title}
            disabled={disabled}
            required
          />
        </label>

        <button type="submit" disabled={disabled}>
          Сохранить заголовок
        </button>
      </form>

      <button type="button" disabled={disabled} onClick={() => finishStoryWindow(editor)}>
        К тексту страницы
      </button>
    </div>
  );
};

type WindowMenuProps = WindowAuthoringProps & {
  available: WindowMenuItem[];
  selection: ActionSelection | null;
};

const WindowMenu = ({
  editor,
  disabled,
  available,
  selection,
}: WindowMenuProps) => {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const active = selection?.action;
  const targetId = chosenId ?? active?.windowId;

  const foundTarget = available.find(({ id }) => id === targetId);
  const target = foundTarget ?? available[0];

  const isConfirming = target && target.id === confirmId;
  const isAssigned = active?.windowId === target?.id;

  const handleSelect = (e: ChangeEvent<HTMLSelectElement>) => {
    setChosenId(e.currentTarget.value);
    setConfirmId(null);
  };

  const handleAssign = () => {
    if (target) {
      assignWindow(editor, { windowId: target.id });
    }
  };

  const handleEdit = () => {
    if (target) {
      editStoryWindow(editor, target.id);
    }
  };

  const handleDelete = () => {
    if (!target) {
      return;
    }

    if (target.usage && !isConfirming) {
      setConfirmId(target.id);

      return;
    }

    deleteStoryWindow(editor, { id: target.id, removeActions: isConfirming });
    setConfirmId(null);
  };

  const handleNewWindowButtonClick = () => {
    assignWindow(editor, { create: true });
  };

  let assignLabel = 'Назначить действие';
  let deleteLabel = 'Удалить окно';

  if (active) {
    assignLabel = 'Изменить действие';
  }

  if (isConfirming) {
    deleteLabel = `Удалить окно и все действия (${target.usage})`;
  }

  const newWindowButtonDisabled = disabled || !selection;
  const selectDisabled = disabled || !target;
  const assignButtonDisabled = disabled || !selection || !target || isAssigned;
  const deleteButtonDisabled = disabled || !active;
  const editButtonDisabled = disabled || !target;
  const deleteLabelButtonDisabled = disabled || !active;

  const selectValue = target?.id ?? '';

  return (
    <div className={styles.WindowControls}>
      <button type="button" disabled={newWindowButtonDisabled} onClick={handleNewWindowButtonClick}>
        Новое окно по выделению
      </button>

      <label>
        <span>
          Окно страницы
        </span>

        <select
          value={selectValue}
          disabled={selectDisabled}
          onChange={handleSelect}
        >
          {!target && (
            <option value="">
              Нет окон
            </option>
          )}

          {available.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>

      <button type="button" disabled={assignButtonDisabled} onClick={handleAssign}>
        {assignLabel}
      </button>

      <button type="button" disabled={deleteButtonDisabled} onClick={() => clearTextAction(editor)}>
        Удалить действие
      </button>

      <button type="button" disabled={editButtonDisabled} onClick={handleEdit}>
        Редактировать окно
      </button>

      <button type="button" disabled={deleteLabelButtonDisabled} onClick={handleDelete}>
        {deleteLabel}
      </button>

      {isConfirming && (
        <button type="button" onClick={() => setConfirmId(null)}>
          Отмена удаления
        </button>
      )}
    </div>
  );
};

export const WindowAuthoring = ({ editor, disabled }: WindowAuthoringProps) => {
  const {
    available,
    selection,
    editingId,
  } = useEditorState({ editor, selector: readWindowControls });

  const current = available.find(({ id }) => id === editingId);

  if (current) {
    return (
      <EditWindowControls
        key={current.id}
        editor={editor}
        window={current}
        disabled={disabled}
      />
    );
  }

  const id = selection?.action?.id ?? null;
  const key = JSON.stringify([id]);

  return (
    <CommandPopover
      label="Окна"
      accessibleLabel="Текстовые окна"
      disabled={disabled}
      keepOpenOnClick
    >
      <WindowMenu
        key={key}
        editor={editor}
        disabled={disabled}
        available={available}
        selection={selection}
      />
    </CommandPopover>
  );
};
