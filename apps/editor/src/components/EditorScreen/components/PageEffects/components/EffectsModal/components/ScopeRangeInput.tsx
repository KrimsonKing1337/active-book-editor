import { type ChangeEvent, useId } from 'react';

import { Button, TextInput } from '../../EffectControls';

import type { useScopeInput } from '../hooks';

type ScopeRangeInputProps = {
  scope: ReturnType<typeof useScopeInput>;
};

export const ScopeRangeInput = ({ scope }: ScopeRangeInputProps) => {
  const messageId = useId();
  const inputIsInvalid = scope.invalid || scope.stale;
  const hasInvalidRange = scope.invalid && !scope.stale;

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
          aria-describedby={messageId}
          onChange={handleInputChange}
        />
      </label>

      {scope.stale && (
        <>
          <p id={messageId} role="alert">
            Порядок страниц изменился. Обновите список и введите номера заново
          </p>

          <Button type="button" onClick={scope.reset}>
            Обновить список страниц
          </Button>
        </>
      )}

      {hasInvalidRange && (
        <p id={messageId} role="alert">
          Некорректный диапазон. Допустимые номера страниц: от 1 до {scope.pageCount}.
          Укажите отдельные номера или интервалы через запятую, от меньшего номера к большему.
        </p>
      )}

      {!inputIsInvalid && (
        <small id={messageId}>
          Допустимые номера: от 1 до {scope.pageCount}. Пустое поле означает отсутствие назначений.
        </small>
      )}
    </div>
  );
};
