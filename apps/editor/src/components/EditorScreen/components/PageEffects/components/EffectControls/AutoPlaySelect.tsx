import type { ChangeEvent } from 'react';

import type { EffectAutoPlay } from '@active-book/types';

import { Select } from './Select';

type AutoPlaySelectProps = {
  value?: EffectAutoPlay;
  onChange: (mode: EffectAutoPlay) => void;
};

export const AutoPlaySelect = ({ value = 'never', onChange }: AutoPlaySelectProps) => {
  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const mode = e.target.value;
    const isValidMode = mode === 'never' || mode === 'onRangeEnter' || mode === 'onPageEnter';

    if (isValidMode) {
      onChange(mode);
    }
  };

  return (
    <label>
      Автозапуск в книге

      <Select value={value} onChange={handleChange}>
        <option value="never">
          Никогда
        </option>

        <option value="onRangeEnter">
          При входе в область действия
        </option>

        <option value="onPageEnter">
          При каждом раскрытии страницы
        </option>
      </Select>
    </label>
  );
};
