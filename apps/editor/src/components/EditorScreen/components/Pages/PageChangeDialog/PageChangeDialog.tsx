import {
  type SyntheticEvent,
  type MouseEvent,
  useEffect,
  useId,
  useRef,
} from 'react';

import { createPortal } from 'react-dom';

import type { PendingPageChange } from '../../../book/usePageStructure';

import { EffectConsequences } from './EffectConsequences';

import styles from './PageChangeDialog.module.scss';

type PageChangeDialogProps = {
  change: PendingPageChange;
  onCancel: () => void;
  onConfirm: (change: PendingPageChange) => void;
};

const confirmLabels = {
  append: 'Добавить страницу',
  insert: 'Вставить страницу',
  copy: 'Копировать страницу',
  move: 'Переместить страницу',
  delete: 'Удалить страницу',
};

export const PageChangeDialog = ({
  change,
  onCancel,
  onConfirm,
}: PageChangeDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const titleId = useId();
  const descriptionId = useId();
  const consequencesId = useId();

  const {
    title,
    consequences,
    copyWithoutEffects,
  } = change.prepared.summary;

  const isDelete = change.operation.kind === 'delete';
  const isCopy = change.operation.kind === 'copy';

  const hasConsequences = consequences.length > 0;

  const lostAssignments = consequences.filter(({ change: kind }) => {
    return kind === 'unassigned';
  });

  const lostAssignmentCount = lostAssignments.length;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    dialog.showModal();

    cancelRef.current?.focus();

    return () => {
      dialog.close();
    };
  }, []);

  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();

    onCancel();
  };

  const handleProceed = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail < 2) {
      onConfirm(change);
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      data-book-window-open="true"
      className={styles.Dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleCancel}
    >
      <div className={styles.Header}>
        <h2 id={titleId}>
          {title}?
        </h2>

        <div id={descriptionId}>
          {isDelete && (
            <p>
              Страница и её содержимое будут удалены. Назначенные ей эффекты сохранятся в каталоге произведения
            </p>
          )}

          {isCopy && (
            <p>
              Копия появится сразу после исходной страницы
            </p>
          )}

          {copyWithoutEffects && (
            <p>
              Копия не наследует назначенные исходной странице эффекты
            </p>
          )}

          {hasConsequences && (
            <p className={styles.Summary}>
              <strong>
                Эффекты, требующие внимания: {consequences.length}
              </strong>

              {lostAssignmentCount > 0 && (
                <span className={styles.Loss}>
                  Останутся без страниц — {lostAssignmentCount}
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {hasConsequences && (
        <div
          className={styles.Consequences}
          role="region"
          aria-labelledby={consequencesId}
          tabIndex={0}
        >
          <h3 id={consequencesId}>
            Назначения страниц до и после операции
          </h3>

          <EffectConsequences consequences={consequences} />
        </div>
      )}

      <div className={styles.Actions}>
        <button ref={cancelRef} type="button" onClick={onCancel}>
          Отмена
        </button>

        <button type="button" data-destructive={isDelete} onClick={handleProceed}>
          {confirmLabels[change.operation.kind]}
        </button>
      </div>
    </dialog>,
    document.body,
  );
};
