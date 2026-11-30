import { type ChangeEvent } from 'react';

import { projectPageIds } from '@active-book/book-builder/authoredEffects';

import { usePageEffects } from '../../context';

import type { EditableEffect } from '../../context/drafts';

type EffectScopeProps = {
  effect: EditableEffect;
  onChange: (pageIds: string[]) => void;
};

export const EffectScope = ({ effect, onChange }: EffectScopeProps) => {
  const { pages } = usePageEffects();

  const orderedPageIds = pages.map(({ id }) => id);
  const range = projectPageIds(orderedPageIds, effect.pageIds);
  const assignedPageIds = new Set(effect.pageIds);

  const labels = range.map(({ from, to }) => {
    if (from === to) {
      return String(from);
    }

    return `${from}–${to}`;
  });

  const toggle = (id: string, checked: boolean) => {
    const assigned = new Set(effect.pageIds);

    if (checked) {
      assigned.add(id);
    } else {
      assigned.delete(id);
    }

    onChange([...assigned]);
  };

  const summaryLabel = labels.join(', ') || 'Без страниц';

  return (
    <details>
      <summary>
        Область действия — {summaryLabel}
      </summary>

      <fieldset>
        <legend>
          Назначить страницам
        </legend>

        {pages.map(({ id }, index) => {
          const checked = assignedPageIds.has(id);
          const label = `Страница ${index + 1}`;

          const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
            toggle(id, e.currentTarget.checked);
          };

          return (
            <label key={id}>
              <input
                type="checkbox"
                checked={checked}
                onChange={handleChange}
              />

              <span>
                {label}
              </span>
            </label>
          );
        })}
      </fieldset>
    </details>
  );
};
