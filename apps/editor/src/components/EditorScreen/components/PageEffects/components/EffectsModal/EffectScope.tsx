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

  return (
    <details>
      <summary>
        Область действия — {labels.join(', ') || 'Без страниц'}
      </summary>

      <fieldset>
        <legend>
          Назначить страницам
        </legend>

        {pages.map(({ id }, index) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={effect.pageIds.includes(id)}
              onChange={(event) => toggle(id, event.currentTarget.checked)}
            />

            Страница {index + 1}
          </label>
        ))}
      </fieldset>
    </details>
  );
};
