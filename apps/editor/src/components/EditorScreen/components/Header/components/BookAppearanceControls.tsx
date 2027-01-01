import type { ChangeEvent } from 'react';

import { type BookAppearance, defaultBookAppearance } from '@active-book/book-builder/book';

import styles from '../Header.module.scss';

type BookAppearanceControlsProps = {
  appearance?: BookAppearance;
  onChange: (appearance: BookAppearance) => void;
};

export const BookAppearanceControls = ({
  appearance = defaultBookAppearance,
  onChange,
}: BookAppearanceControlsProps) => {
  const changeBase = ({ currentTarget }: ChangeEvent<HTMLSelectElement>) => {
    const base = currentTarget.value;

    if (base === 'light' || base === 'dark') {
      onChange({ ...appearance, base });
    }
  };

  return (
    <div className={styles.AppearanceControls}>
      <label>
        Базовая тема
        <select value={appearance.base} onChange={changeBase}>
          <option value="light">
            Светлая
          </option>

          <option value="dark">
            Тёмная
          </option>
        </select>
      </label>

      <label>
        Акцентный цвет
        <input
          type="color"
          value={appearance.accent}
          onChange={({ currentTarget }) => onChange({ ...appearance, accent: currentTarget.value })}
        />
      </label>
    </div>
  );
};
