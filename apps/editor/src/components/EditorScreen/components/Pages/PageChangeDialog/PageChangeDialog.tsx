import {
  type SyntheticEvent,
  type MouseEvent,
  useEffect,
  useId,
  useRef,
} from 'react';

import { createPortal } from 'react-dom';

import type { PageRange } from '@active-book/types';

import type { PendingPageChange } from '../../../book/usePageStructure';

import styles from './PageChangeDialog.module.scss';

type PageChangeDialogProps = {
  change: PendingPageChange;
  onCancel: () => void;
  onConfirm: (change: PendingPageChange) => void;
};

const kindLabels = {
  audio: 'Аудио',
  visual: 'Визуальный эффект',
  vibration: 'Вибрация',
  flashlight: 'Фонарик',
};

const describeRanges = (ranges: PageRange[]): string => {
  if (!ranges.length) {
    return 'Без страниц';
  }

  return ranges.map(({ from, to }) => {
    if (from === to) {
      return String(from);
    }

    return `${from}–${to}`;
  }).join(', ');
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

  const {
    title,
    consequences,
    copyWithoutEffects,
  } = change.prepared.summary;

  const isDelete = change.operation.kind === 'delete';
  const isCopy = change.operation.kind === 'copy';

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
      <h2 id={titleId}>
        {title}?
      </h2>

      <div id={descriptionId}>
        {isDelete && (
          <p>
            Страница и её содержимое будут удалены. Назначенные ей эффекты сохранятся в книге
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

        {consequences.length > 0 && (
          <p>
            При продолжении изменятся области действия следующих эффектов
          </p>
        )}
      </div>

      {consequences.length > 0 && (
        <div
          className={styles.Consequences}
          role="region"
          aria-label="Последствия для эффектов"
          tabIndex={0}
        >
          <ul>
            {consequences.map((consequenceCur) => {
              const {
                id,
                name,
                kind,
                before,
                after,
                change,
              } = consequenceCur;

              const title = name.trim() || 'Без названия';
              const subtitle = `${kindLabels[kind]} · ${id}`;

              const beforeOperationDescribeRanges = describeRanges(before.ranges);
              const beforeOperationLabel = `Страницы до операции — ${beforeOperationDescribeRanges}`;

              const afterOperationDescribeRanges = describeRanges(after.ranges);
              const afterOperationLabel = `Страницы после операции — ${afterOperationDescribeRanges}`;

              return (
                <li key={id}>
                  <strong>
                    {title}
                  </strong>

                  <small>
                    {subtitle}
                  </small>

                  <div>
                    {beforeOperationLabel}
                  </div>

                  <div>
                    {afterOperationLabel}
                  </div>

                  {change === 'unassigned' && (
                    <div>
                      Эффект останется без назначенных страниц
                    </div>
                  )}

                  {change === 'grouping' && (
                    <div>
                      Изменится непрерывность области действия
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className={styles.Actions}>
        <button ref={cancelRef} type="button" onClick={onCancel}>
          Отмена
        </button>

        <button
          type="button"
          onClick={handleProceed}
        >
          Продолжить
        </button>
      </div>
    </dialog>,
    document.body,
  );
};
