import type { PageChangeRequest } from '../../book/pageChanges';

import { CommandPopover } from '../CommandPopover/CommandPopover';

import styles from './Pages.module.scss';

export type OnExtendEffects = (options: {
  pageId: string;
  direction: -1 | 1;
}) => void;

type PageActionsProps = {
  pageId: string;
  pageIndex: number;
  pageCount: number;
  disabled: boolean;
  onChange: (request: PageChangeRequest) => void;
  onExtendEffects: OnExtendEffects;
};

export const PageActions = ({
  pageId,
  pageIndex,
  pageCount,
  disabled,
  onChange,
  onExtendEffects,
}: PageActionsProps) => {
  const pageNumber = pageIndex + 1;
  const hasPage = pageIndex >= 0;
  const hasPrevious = pageIndex > 0;
  const hasNext = hasPage && pageNumber < pageCount;
  const actionsDisabled = disabled || !hasPage;

  return (
    <div className={styles.Actions} role="group" aria-label="Операции со страницами">
      <button type="button" disabled={disabled} onClick={() => onChange({ kind: 'append' })}>
        Добавить страницу
      </button>

      <button
        type="button"
        className={styles.Move}
        aria-label={`Переместить страницу ${pageNumber} вверх`}
        disabled={actionsDisabled || !hasPrevious}
        onClick={() => onChange({
          kind: 'move',
          pageId,
          direction: -1,
        })}
      >
        ↑
      </button>

      <button
        type="button"
        className={styles.Move}
        aria-label={`Переместить страницу ${pageNumber} вниз`}
        disabled={actionsDisabled || !hasNext}
        onClick={() => onChange({
          kind: 'move',
          pageId,
          direction: 1,
        })}
      >
        ↓
      </button>

      <CommandPopover label="Действия страницы" alignEnd={true}>
        <button type="button" disabled={actionsDisabled} onClick={() => onChange({ kind: 'insert', pageId })}>
          Вставить перед текущей
        </button>

        <button type="button" disabled={actionsDisabled} onClick={() => onChange({ kind: 'copy', pageId })}>
          Копировать текущую
        </button>

        <button
          type="button"
          disabled={actionsDisabled || !hasPrevious}
          onClick={() => onExtendEffects({ pageId, direction: -1 })}
        >
          Назначить текущей эффекты предыдущей страницы
        </button>

        <button
          type="button"
          disabled={actionsDisabled || !hasNext}
          onClick={() => onExtendEffects({ pageId, direction: 1 })}
        >
          Назначить текущей эффекты следующей страницы
        </button>

        <button
          type="button"
          className={styles.Delete}
          disabled={actionsDisabled || pageCount === 1}
          onClick={() => onChange({ kind: 'delete', pageId })}
        >
          Удалить текущую страницу
        </button>
      </CommandPopover>
    </div>
  );
};
