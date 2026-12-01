import type { AuthoredEffect } from '@active-book/types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import { usePageEffects } from '../../context';

import { Button } from '../EffectControls';

import { ScopeRangeInput } from './ScopeRangeInput';
import { formatScope, samePageSet } from './scopeRange';
import { useScopeInput } from './useScopeInput';

type EffectScopeProps = {
  effect: AuthoredEffect;
  catalog: CatalogAccess;
};

export const EffectScope = ({ effect, catalog }: EffectScopeProps) => {
  const { pages, flushStylePreviews } = usePageEffects();
  const order = pages.map(({ id }) => id);
  const label = formatScope(order, effect.pageIds);
  const scope = useScopeInput(order, label);

  const update = (getPageIds: (order: string[], current: string[]) => string[] | null) => {
    if (!flushStylePreviews()) {
      return;
    }

    const current = catalog.read();

    if (!current) {
      return;
    }

    const selected = current.effects.find(({ id }) => id === effect.id);

    if (!selected) {
      return;
    }

    const next = getPageIds(current.pageIds, selected.pageIds);

    if (!next) {
      return;
    }

    if (samePageSet(selected.pageIds, next)) {
      scope.reset();

      return;
    }

    const effects = current.effects.map((item) => {
      if (item.id === selected.id) {
        return { ...item, pageIds: next };
      }

      return item;
    });

    if (catalog.write({ effects, effectFolders: current.effectFolders }, current.revision)) {
      scope.reset();
    }
  };

  const toggle = (id: string, checked: boolean) => {
    update((latestOrder, current) => {
      if (!latestOrder.includes(id)) {
        return null;
      }

      const assigned = new Set(current);

      if (checked) {
        assigned.add(id);
      } else {
        assigned.delete(id);
      }

      return [...assigned];
    });
  };

  return (
    <details>
      <summary>Область действия — {label || 'Без страниц'}</summary>
      <ScopeRangeInput scope={scope} />

      <Button type="button" disabled={scope.invalid || scope.stale} onClick={() => update(scope.read)}>
        Применить область действия
      </Button>

      <Button type="button" disabled={!effect.pageIds.length} onClick={() => update(() => [])}>
        Снять все назначения
      </Button>

      <fieldset>
        <legend>Назначить страницам</legend>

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
