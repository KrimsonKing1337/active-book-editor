import { Button, TextInput } from '../EffectControls';

import type { useScopeInput } from './useScopeInput';

type ScopeRangeInputProps = {
  scope: ReturnType<typeof useScopeInput>;
};

export const ScopeRangeInput = ({ scope }: ScopeRangeInputProps) => (
  <div>
    <label>
      Номера страниц
      <TextInput
        value={scope.value}
        placeholder="1, 3–5, 8–10"
        disabled={scope.stale}
        aria-invalid={scope.invalid || scope.stale}
        onChange={(event) => scope.change(event.currentTarget.value)}
      />
    </label>

    {scope.stale && (
      <>
        <p role="alert">Порядок страниц изменился. Обновите список и введите номера заново</p>
        <Button type="button" onClick={scope.reset}>Обновить список страниц</Button>
      </>
    )}

    {scope.invalid && !scope.stale && (
      <p role="alert">Укажите номера и диапазоны страниц в пределах книги, например 1, 3–5</p>
    )}
  </div>
);
