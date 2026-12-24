import type { ReactNode } from 'react';

import { isTextOpacity } from '@active-book/book-builder/content/textStyle';

import { StyleField } from '../components/StyleField';
import type { InlineStylePatch } from '../utils/commands';
import type { readTextFormatting } from '../utils/selection';

import styles from '../TextFormatting.module.scss';

type StyleSelectProps = {
  label: string;
  value: string | number | boolean | null | undefined;
  children: ReactNode;
  onChange: (value: string) => void;
};

const StyleSelect = ({
  label,
  value,
  children,
  onChange,
}: StyleSelectProps) => {
  let selected = String(value ?? '');

  if (value === null) {
    selected = 'base';
  }

  return (
    <label className={styles.Label}>
      <span>
        {label}
      </span>

      <select value={selected} onChange={(e) => onChange(e.currentTarget.value)}>
        <option value="">
          Наследовать
        </option>

        <option value="base">
          Базовое оформление
        </option>

        <option value="mixed" disabled>
          Разные значения
        </option>

        {children}
      </select>
    </label>
  );
};

type LocalPresetStyleProps = {
  formatting: NonNullable<ReturnType<typeof readTextFormatting>>;
  update: (patch: InlineStylePatch) => boolean;
};

export const LocalPresetStyle = ({ formatting, update }: LocalPresetStyleProps) => {
  const handleWeight = (value: string) => {
    const number = Number(value);
    let weight: InlineStylePatch['weight'];

    if (number === 400 || number === 600 || number === 700) {
      weight = number;
    } else if (value === 'base') {
      weight = null;
    }

    update({ weight });
  };

  const handleUnderline = (value: string) => {
    let underline: InlineStylePatch['underline'];

    if (value === 'true' || value === 'false') {
      underline = value === 'true';
    } else if (value === 'base') {
      underline = null;
    }

    update({ underline });
  };

  const handleMotion = (value: string) => {
    let motion: InlineStylePatch['motion'];

    if (value === 'none' || value === 'nudge') {
      motion = value;
    } else if (value === 'base') {
      motion = null;
    }

    update({ motion });
  };

  const handleOpacity = (value: string): boolean => {
    if (!value) {
      return update({ opacity: undefined });
    }

    const opacity = Number(value);

    return isTextOpacity(opacity) && update({ opacity });
  };

  return (
    <details>
      <summary>
        Дополнительное оформление
      </summary>

      <StyleSelect label="Начертание фрагмента" value={formatting.weight} onChange={handleWeight}>
        <option value="400">
          Обычное
        </option>

        <option value="600">
          Полужирное
        </option>

        <option value="700">
          Жирное
        </option>
      </StyleSelect>

      <StyleSelect label="Подчёркивание фрагмента" value={formatting.underlineStyle} onChange={handleUnderline}>
        <option value="true">
          Вкл
        </option>

        <option value="false">
          Выкл
        </option>
      </StyleSelect>

      <StyleSelect label="Анимация фрагмента" value={formatting.motion} onChange={handleMotion}>
        <option value="none">
          Без анимации
        </option>

        <option value="nudge">
          Лёгкое смещение
        </option>
      </StyleSelect>

      <StyleField
        kind="decimal"
        label="Непрозрачность фрагмента"
        value={formatting.opacity}
        errorMessage="Укажите число больше 0 и не больше 1"
        onApply={handleOpacity}
        onBase={() => update({ opacity: null })}
      />
    </details>
  );
};
