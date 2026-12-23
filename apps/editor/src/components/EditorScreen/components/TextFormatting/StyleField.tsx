import {
  type FormEvent,
  useEffect,
  useState,
} from 'react';

import { isTextColor } from '@active-book/book-builder/content/textStyle';

import styles from './TextFormatting.module.scss';

type StyleFieldProps = {
  label: string;
  value: string | number | undefined;
  kind: 'color' | 'size';
  errorMessage: string;
  onApply: (value: string) => boolean;
};

export const StyleField = ({
  label,
  value,
  kind,
  errorMessage,
  onApply,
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

  if (isMixed) {
    placeholder = 'Разные значения';
  } else if (value !== undefined) {
    savedValue = String(value);
  }

  const inputValue = draft ?? savedValue;
  const isColor = kind === 'color';
  let inputMode: 'text' | 'numeric' = 'numeric';
  let pickerValue = '#000000';

  if (isColor) {
    inputMode = 'text';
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    apply(inputValue.trim());
  };

  return (
    <form className={styles.Field} onSubmit={handleSubmit}>
      <label className={styles.Label}>
        {label}

        <input
          type="text"
          inputMode={inputMode}
          placeholder={placeholder}
          value={inputValue}
          spellCheck={false}
          aria-invalid={isInvalid}
          onChange={(event) => editDraft(event.currentTarget.value)}
        />
      </label>

      {isColor && (
        <input
          className={styles.Swatch}
          type="color"
          value={pickerValue}
          aria-label={`Выбрать ${label.toLowerCase()}`}
          onChange={(event) => editDraft(event.currentTarget.value)}
        />
      )}

      <button
        type="submit"
        aria-label={`Применить ${label.toLowerCase()}`}
        disabled={draft === null}
      >
        ОК
      </button>

      <button
        type="button"
        aria-label={`Снять ${label.toLowerCase()}`}
        disabled={value === undefined && draft === null}
        onClick={() => apply('')}
      >
        Снять
      </button>

      {isInvalid && (
        <span className={styles.Error} role="alert">
          {errorMessage}
        </span>
      )}
    </form>
  );
};
