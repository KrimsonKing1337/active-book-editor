import { type SubmitEvent, useState } from 'react';

import type { BookTextPreset, BookTextStyle } from '@active-book/types';

import { assertTextStyle } from '@active-book/book-builder/content/textStyle';

import { FontOptions } from '../components/FontOptions';

import styles from '../TextFormatting.module.scss';

const stringFields = [
  'color',
  'backgroundColor',
  'fontFamily',
  'motion',
] as const;

const numericFields = [
  'fontSize',
  'opacity',
  'weight',
] as const;

const textFields = [
  { name: 'color', label: 'Цвет пресета' },
  { name: 'backgroundColor', label: 'Фон пресета' },
  { name: 'fontSize', label: 'Размер пресета (px)' },
  { name: 'opacity', label: 'Непрозрачность пресета (0–1)' },
] as const;

const readFormText = (form: FormData, field: string): string => {
  const value = form.get(field);

  if (typeof value !== 'string') {
    return '';
  }

  return value.trim();
};

const readFormStyle = (form: FormData): BookTextStyle => {
  const style: Record<string, unknown> = {};

  for (const field of stringFields) {
    const value = readFormText(form, field);

    if (value) {
      style[field] = value;
    }
  }

  for (const field of numericFields) {
    const value = readFormText(form, field);

    if (value) {
      style[field] = Number(value);
    }
  }

  const underline = form.get('underline');

  if (underline === 'true' || underline === 'false') {
    style.underline = underline === 'true';
  }

  assertTextStyle(style, 'style');

  return style;
};

const getInvalidFieldLabel = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return '';
  }

  const [path] = error.message.split(':');
  const field = path.replace('style.', '');

  const textField = textFields.find(({ name }) => name === field);

  if (textField) {
    return textField.label;
  }

  return field;
};

type PresetFormProps = {
  preset: BookTextPreset | undefined;
  onSave: (preset: BookTextPreset) => void;
};

export const PresetForm = ({ preset, onSave }: PresetFormProps) => {
  const [message, setMessage] = useState('');

  const style = preset?.style ?? {};

  let underlineValue = '';

  if (style.underline !== undefined) {
    underlineValue = String(style.underline);
  }

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    const form = new FormData(e.currentTarget);
    const name = readFormText(form, 'name');

    if (!name) {
      setMessage('Укажите название пресета');

      return;
    }

    try {
      const id = preset?.id ?? crypto.randomUUID();
      const nextStyle = readFormStyle(form);

      setMessage('');

      onSave({
        id,
        name,
        style: nextStyle,
      });
    } catch (error) {
      const fieldLabel = getInvalidFieldLabel(error);

      setMessage(`Проверьте значение поля «${fieldLabel}»`);
    }
  };

  return (
    <form className={styles.Controls} onSubmit={handleSubmit}>
      <label className={styles.Label}>
        <span>
          Название пресета
        </span>

        <input name="name" defaultValue={preset?.name} required />
      </label>

      {textFields.map(({ name, label }) => (
        <label className={styles.Label} key={name}>
          <span>
            {label}
          </span>

          <input name={name} defaultValue={style[name]} />
        </label>
      ))}

      <label className={styles.Label}>
        <span>
          Гарнитура пресета
        </span>

        <select name="fontFamily" defaultValue={style.fontFamily}>
          <FontOptions />
        </select>
      </label>

      <label className={styles.Label}>
        <span>
          Начертание пресета
        </span>

        <select name="weight" defaultValue={style.weight}>
          <option value="">
            По умолчанию
          </option>

          <option value="400">
            Обычное
          </option>

          <option value="600">
            Полужирное
          </option>

          <option value="700">
            Жирное
          </option>
        </select>
      </label>

      <label className={styles.Label}>
        <span>
          Подчёркивание пресета
        </span>

        <select name="underline" defaultValue={underlineValue}>
          <option value="">
            По умолчанию
          </option>

          <option value="true">
            Вкл
          </option>

          <option value="false">
            Выкл
          </option>
        </select>
      </label>

      <label className={styles.Label}>
        <span>
          Анимация пресета
        </span>

        <select name="motion" defaultValue={style.motion}>
          <option value="">
            По умолчанию
          </option>

          <option value="none">
            Без анимации
          </option>

          <option value="nudge">
            Лёгкое смещение
          </option>
        </select>
      </label>

      <button type="submit">
        Сохранить пресет
      </button>

      {message && (
        <span className={styles.Error} role="alert">
          {message}
        </span>
      )}
    </form>
  );
};
