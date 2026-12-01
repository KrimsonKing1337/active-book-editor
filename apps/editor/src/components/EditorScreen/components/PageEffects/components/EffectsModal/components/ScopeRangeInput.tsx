import type { ChangeEvent } from 'react';

import { Button, TextInput } from '../../EffectControls';

import type { useScopeInput } from '../hooks';

type ScopeRangeInputProps = {
  scope: ReturnType<typeof useScopeInput>;
};

export const ScopeRangeInput = ({ scope }: ScopeRangeInputProps) => {
  const inputIsInvalid = scope.invalid || scope.stale;

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    scope.change(e.currentTarget.value);
  };

  return (
    <div>
      <label>
        <span>
          Номера страниц
        </span>

        <TextInput
          value={scope.value}
          placeholder="1, 3–5, 8–10"
          disabled={scope.stale}
          aria-invalid={inputIsInvalid}
          onChange={handleInputChange}
        />
      </label>

      {scope.stale && (
        <>
          <p role="alert">
            Порядок страниц изменился. Обновите список и введите номера заново
          </p>

          <Button type="button" onClick={scope.reset}>
            Обновить список страниц
          </Button>
        </>
      )}

      {scope.invalid && !scope.stale && (
        <p role="alert">
          Укажите номера и диапазоны страниц в пределах книги, например 1, 3–5
        </p>
      )}
    </div>
  );
};
