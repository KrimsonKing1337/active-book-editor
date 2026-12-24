import { type SubmitEvent, useState } from 'react';

import type { BookTextPreset, BookTextStyle } from '@active-book/types';

import { assertTextStyle } from '@active-book/book-builder/content/textStyle';

import { FontOptions } from '../components/FontOptions';

import styles from '../TextFormatting.module.scss';

const textFields = [
  { name: 'color', label: 'Цвет пресета' },
  { name: 'backgroundColor', label: 'Фон пресета' },
  { name: 'fontSize', label: 'Размер пресета (px)' },
  { name: 'opacity', label: 'Непрозрачность пресета (0–1)' },
] as const;

const readFormStyle = (form: FormData): BookTextStyle => {
  const style: Record<string, unknown> = {};

  for (const field of [
    'color',
    'backgroundColor',
    'fontFamily',
    'motion',
  ]) {
    const value = form.get(field);

    if (typeof value === 'string' && value.trim()) {
      style[field] = value.trim();
    }
  }

  for (const field of [
    'fontSize',
    'opacity',
    'weight',
  ]) {
    const value = form.get(field);

    if (typeof value === 'string' && value.trim()) {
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

type PresetFormProps = {
  preset: BookTextPreset | undefined;
  onSave: (preset: BookTextPreset) => void;
};

export const PresetForm = ({ preset, onSave }: PresetFormProps) => {
  const [message, setMessage] = useState('');
  const style = preset?.style ?? {};

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();

    if (!name) {
      setMessage('Укажите название пресета');

      return;
    }

    try {
      const style = readFormStyle(form);

      setMessage('');
      onSave({
        id: preset?.id ?? crypto.randomUUID(),
        name,
        style,
      });
    } catch (error) {
      const field = error instanceof Error ? error.message.split(':')[0].replace('style.', '') : '';
      const invalid = textFields.find(({ name }) => name === field)?.label ?? field;

      setMessage(`Проверьте значение поля «${invalid}»`);
    }
  };

  return (
    <form className={styles.Controls} onSubmit={handleSubmit}>
      <label className={styles.Label}>
        Название пресета
        <input name="name" defaultValue={preset?.name} required />
      </label>

      {textFields.map(({ name, label }) => (
        <label className={styles.Label} key={name}>
          {label}
          <input name={name} defaultValue={style[name]} />
        </label>
      ))}

      <label className={styles.Label}>
        Гарнитура пресета
        <select name="fontFamily" defaultValue={style.fontFamily ?? ''}>
          <FontOptions />
        </select>
      </label>

      <label className={styles.Label}>
        Начертание пресета
        <select name="weight" defaultValue={style.weight ?? ''}>
          <option value="">По умолчанию</option>
          <option value="400">Обычное</option>
          <option value="600">Полужирное</option>
          <option value="700">Жирное</option>
        </select>
      </label>

      <label className={styles.Label}>
        Подчёркивание пресета
        <select name="underline" defaultValue={String(style.underline ?? '')}>
          <option value="">По умолчанию</option>
          <option value="true">Вкл</option>
          <option value="false">Выкл</option>
        </select>
      </label>

      <label className={styles.Label}>
        Анимация пресета
        <select name="motion" defaultValue={style.motion ?? ''}>
          <option value="">По умолчанию</option>
          <option value="none">Без анимации</option>
          <option value="nudge">Лёгкое смещение</option>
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
