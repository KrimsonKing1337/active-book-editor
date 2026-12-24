import {
  type SubmitEvent,
  useEffect,
  useState,
} from 'react';

import { isTextColor } from '@root/packages/book-builder/src/content/textStyle';

import styles from '../TextFormatting.module.scss';

type StyleFieldProps = {
  label: string;
  value: string | number | null | undefined;
  kind: 'color' | 'size' | 'decimal';
  errorMessage: string;
  onApply: (value: string) => boolean;
  onBase?: () => void;
};

export const StyleField = ({
  label,
  value,
  kind,
  errorMessage,
  onApply,
  onBase,
}: StyleFieldProps) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [isInvalid, setIsInvalid] = useState(false);

  useEffect(() => {
    setDraft(null);
    setIsInvalid(false);
  }, [value]);

  const isMixed = value === 'mixed';

  let savedValue = '';
  let placeholder = 'По умолчанию';

  if (onBase) {
    placeholder = 'Наследовать';
  }

  if (isMixed) {
    placeholder = 'Разные значения';
  } else if (value === null) {
    placeholder = 'Базовое оформление';
  } else if (value !== undefined) {
    savedValue = String(value);
  }

  const inputValue = draft ?? savedValue;
  const isColor = kind === 'color';

  let inputMode: 'text' | 'numeric' | 'decimal' = 'numeric';
  let pickerValue = '#000000';

  if (isColor) {
    inputMode = 'text';
  } else if (kind === 'decimal') {
    inputMode = 'decimal';
  }

  if (isTextColor(inputValue)) {
    pickerValue = inputValue;
  }

  const editDraft = (next: string) => {
    setDraft(next);
    setIsInvalid(false);
  };

  const apply = (next: string) => {
    if (!onApply(next)) {
      setIsInvalid(true);

      return;
    }

    setDraft(null);
    setIsInvalid(false);
  };

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    apply(inputValue.trim());
  };

  const colorAriaLabel = `Выбрать ${label.toLowerCase()}`;
  const submitAriaLabel = `Применить ${label.toLowerCase()}`;
  const cancelAriaLabel = `Снять ${label.toLowerCase()}`;
  const baseAriaLabel = `Базовое оформление для «${label.toLowerCase()}»`;

  const cancelButtonIsDisabled = value === undefined && draft === null;

  return (
    <form className={styles.Field} onSubmit={handleSubmit}>
      <label className={styles.Label}>
        <span>
          {label}
        </span>

        <input
          type="text"
          inputMode={inputMode}
          placeholder={placeholder}
          value={inputValue}
          spellCheck={false}
          aria-invalid={isInvalid}
          onChange={(e) => editDraft(e.currentTarget.value)}
        />
      </label>

      {isColor && (
        <input
          className={styles.Swatch}
          type="color"
          value={pickerValue}
          aria-label={colorAriaLabel}
          onChange={(e) => editDraft(e.currentTarget.value)}
        />
      )}

      <button
        type="submit"
        aria-label={submitAriaLabel}
        disabled={draft === null}
      >
        ОК
      </button>

      <button
        type="button"
        aria-label={cancelAriaLabel}
        disabled={cancelButtonIsDisabled}
        onClick={() => apply('')}
      >
        Снять
      </button>

      {onBase && (
        <button
          type="button"
          aria-label={baseAriaLabel}
          disabled={value === null}
          onClick={onBase}
        >
          Базовое
        </button>
      )}

      {isInvalid && (
        <span className={styles.Error} role="alert">
          {errorMessage}
        </span>
      )}
    </form>
  );
};
