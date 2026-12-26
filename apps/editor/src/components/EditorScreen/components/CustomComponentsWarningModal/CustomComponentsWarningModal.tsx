import {
  type MouseEvent,
  type SyntheticEvent,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { useModalFocus } from '../../hooks/useModalFocus';

import styles from './CustomComponentsWarningModal.module.scss';

type CustomComponentsWarningModalProps = {
  onClose: () => void;
  onConfirm: (doNotShowAgain: boolean) => void;
};

export const CustomComponentsWarningModal = ({
  onClose,
  onConfirm,
}: CustomComponentsWarningModalProps) => {
  const [doNotShowAgain, setDoNotShowAgain] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const mouseDownTargetRef = useRef<EventTarget | null>(null);

  useModalFocus(dialogRef, cancelRef);

  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();

    onClose();
  };

  const handleMouseDown = (e: MouseEvent<HTMLDialogElement>) => {
    mouseDownTargetRef.current = null;

    if (e.button === 0) {
      mouseDownTargetRef.current = e.target;
    }
  };

  const handleMouseUp = (e: MouseEvent<HTMLDialogElement>) => {
    const isBackdrop = e.target === e.currentTarget;
    const startedOnBackdrop = mouseDownTargetRef.current === e.currentTarget;

    mouseDownTargetRef.current = null;

    if (isBackdrop && startedOnBackdrop) {
      onClose();
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.Dialog}
      aria-labelledby="custom-components-warning-title"
      aria-describedby="custom-components-warning-description"

      onCancel={handleCancel}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
    >
      <h2 id="custom-components-warning-title" className={styles.Title}>
        Импорт сторонней библиотеки
      </h2>

      <p id="custom-components-warning-description" className={styles.Description}>
        Подключаемая библиотека содержит сторонний JavaScript.
        Он будет выполняться внутри редактора и может получать доступ к данным текущего приложения.
        Устанавливайте библиотеки только из источников, которым доверяете.
      </p>

      <label className={styles.Checkbox}>
        <input
          type="checkbox"
          checked={doNotShowAgain}
          onChange={(e) => setDoNotShowAgain(e.target.checked)}
        />

        Больше не показывать
      </label>

      <div className={styles.Actions}>
        <button
          ref={cancelRef}
          className={styles.Cancel}
          type="button"
          onClick={onClose}
        >
          Отмена
        </button>

        <button
          className={styles.Continue}
          type="button"
          onClick={() => onConfirm(doNotShowAgain)}
        >
          Продолжить импорт
        </button>
      </div>
    </dialog>,
    document.body,
  );
};
