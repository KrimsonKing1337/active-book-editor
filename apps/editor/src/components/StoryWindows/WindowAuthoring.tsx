import {
  type ChangeEvent,
  type SubmitEvent,
  useState,
} from 'react';

import type { Editor } from '@tiptap/core';
import { type EditorStateSnapshot, useEditorState } from '@tiptap/react';

import type { AuthoredAudioEffect, BookStoryWindowNode } from '@active-book/types';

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

import { AudioActionControls } from './AudioActionControls';
import { windowEditingKey } from './extensions';
import { getWindowPositions } from './windowNodes';

import styles from './StoryWindows.module.scss';

type WindowMenuItem = BookStoryWindowNode['attrs'] & {
  actionCount: number;
};

const readWindowControls = ({ editor }: EditorStateSnapshot) => {
  const { state } = editor!;

  const positions = getWindowPositions(state.doc);
  const actionIdsByWindow = new Map<string, Set<string>>();

  if (positions.length) {
    const parts = readActionParts(state.doc);

    for (const { attrs } of parts) {
      if (attrs.type !== 'openWindow') {
        continue;
      }

      let actionIds = actionIdsByWindow.get(attrs.windowId);

      if (!actionIds) {
        actionIds = new Set();
        actionIdsByWindow.set(attrs.windowId, actionIds);
      }

      actionIds.add(attrs.id);
    }
  }

  const windows: WindowMenuItem[] = positions.map(({ attrs }) => {
    const actionCount = actionIdsByWindow.get(attrs.id)?.size ?? 0;

    return { ...attrs, actionCount };
  });

  const selection = readActionSelection(state);
  const editingWindowId = windowEditingKey.getState(state)?.id;

  return {
    windows,
    selection,
    editingWindowId,
  };
};

type WindowAuthoringProps = {
  editor: Editor;
  disabled: boolean;
};

type EditWindowControlsProps = WindowAuthoringProps & {
  window: WindowMenuItem;
};

const EditWindowControls = ({
  editor,
  disabled,
  window,
}: EditWindowControlsProps) => {
  const handleSaveTitle = (e: SubmitEvent<HTMLFormElement>) => {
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
  windows: WindowMenuItem[];
  selection: ActionSelection | null;
};

const WindowMenu = ({
  editor,
  disabled,
  windows,
  selection,
}: WindowMenuProps) => {
  const [chosenWindowId, setChosenWindowId] = useState<string | null>(null);
  const [deleteConfirmationId, setDeleteConfirmationId] = useState<string | null>(null);

  const selectedAction = selection?.action;
  const assignedWindowId = selectedAction?.type === 'openWindow' ? selectedAction.windowId : undefined;
  const selectedWindowId = chosenWindowId ?? assignedWindowId;

  const foundWindow = windows.find(({ id }) => id === selectedWindowId);
  const selectedWindow = foundWindow ?? windows.at(0);

  const isConfirmingDeletion = selectedWindow?.id === deleteConfirmationId;
  const isAssignedToSelectedWindow = selectedWindow !== undefined && assignedWindowId === selectedWindow.id;

  const handleSelect = (e: ChangeEvent<HTMLSelectElement>) => {
    setChosenWindowId(e.currentTarget.value);
    setDeleteConfirmationId(null);
  };

  const handleAssign = () => {
    if (selectedWindow) {
      assignWindow(editor, { windowId: selectedWindow.id });
    }
  };

  const handleEdit = () => {
    if (selectedWindow) {
      editStoryWindow(editor, selectedWindow.id);
    }
  };

  const handleDelete = () => {
    if (!selectedWindow) {
      return;
    }

    if (selectedWindow.actionCount && !isConfirmingDeletion) {
      setDeleteConfirmationId(selectedWindow.id);

      return;
    }

    deleteStoryWindow(editor, { id: selectedWindow.id, removeActions: isConfirmingDeletion });
    setDeleteConfirmationId(null);
  };

  const handleNewWindowButtonClick = () => {
    assignWindow(editor, { create: true });
  };

  let assignLabel = 'Назначить действие';
  let deleteLabel = 'Удалить окно';

  if (selectedAction) {
    assignLabel = 'Изменить действие';
  }

  if (selectedWindow && isConfirmingDeletion) {
    deleteLabel = `Удалить окно и все действия (${selectedWindow.actionCount})`;
  }

  const isCreateWindowDisabled = disabled || !selection;
  const areWindowControlsDisabled = disabled || !selectedWindow;
  const isAssignActionDisabled = areWindowControlsDisabled || !selection || isAssignedToSelectedWindow;
  const isRemoveActionDisabled = disabled || !selectedAction;

  const windowSelectValue = selectedWindow?.id ?? '';

  return (
    <div className={styles.WindowControls}>
      <button type="button" disabled={isCreateWindowDisabled} onClick={handleNewWindowButtonClick}>
        Новое окно по выделению
      </button>

      <label>
        <span>
          Окно страницы
        </span>

        <select
          value={windowSelectValue}
          disabled={areWindowControlsDisabled}
          onChange={handleSelect}
        >
          {!selectedWindow && (
            <option value="">
              Нет окон
            </option>
          )}

          {windows.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>

      <button type="button" disabled={isAssignActionDisabled} onClick={handleAssign}>
        {assignLabel}
      </button>

      <button type="button" disabled={isRemoveActionDisabled} onClick={() => clearTextAction(editor)}>
        Удалить действие
      </button>

      <button type="button" disabled={areWindowControlsDisabled} onClick={handleEdit}>
        Редактировать окно
      </button>

      <button type="button" disabled={areWindowControlsDisabled} onClick={handleDelete}>
        {deleteLabel}
      </button>

      {isConfirmingDeletion && (
        <button type="button" onClick={() => setDeleteConfirmationId(null)}>
          Отмена удаления
        </button>
      )}
    </div>
  );
};

type StoryActionsProps = WindowAuthoringProps & {
  audioEffects?: readonly AuthoredAudioEffect[];
};

export const WindowAuthoring = ({
  editor,
  disabled,
  audioEffects = [],
}: StoryActionsProps) => {
  const {
    windows,
    selection,
    editingWindowId,
  } = useEditorState({ editor, selector: readWindowControls });

  const editedWindow = windows.find(({ id }) => id === editingWindowId);

  if (editedWindow) {
    return (
      <EditWindowControls
        key={editedWindow.id}
        editor={editor}
        window={editedWindow}
        disabled={disabled}
      />
    );
  }

  const action = selection?.action;
  const audioAction = action?.type === 'audio' ? action : undefined;

  const actionId = action?.id ?? null;
  const audioKey = `audio:${JSON.stringify(audioAction ?? actionId)}`;
  const menuKey = JSON.stringify(actionId);

  const audioActionControlsIsDisabled = disabled || !selection;

  return (
    <CommandPopover
      label="Действия"
      accessibleLabel="Действия текста"
      disabled={disabled}
      keepOpenOnClick
    >
      <WindowMenu
        key={menuKey}
        editor={editor}
        disabled={disabled}
        windows={windows}
        selection={selection}
      />

      <AudioActionControls
        key={audioKey}
        editor={editor}
        effects={audioEffects}
        action={audioAction}
        disabled={audioActionControlsIsDisabled}
      />
    </CommandPopover>
  );
};
