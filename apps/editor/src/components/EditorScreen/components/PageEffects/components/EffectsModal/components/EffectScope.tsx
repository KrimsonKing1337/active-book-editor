import { type ChangeEvent } from 'react';

import type { AuthoredEffect } from '@active-book/types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import { usePageEffects } from '../../../context';

import { Button } from '../../EffectControls';

import { ScopeRangeInput } from './ScopeRangeInput';

import { useScopeInput } from '../hooks';
import { formatScope, samePageSet } from '../utils';

export type EffectScopeProps = {
  effect: AuthoredEffect;
  catalog: CatalogAccess;
};

export const EffectScope = ({ effect, catalog }: EffectScopeProps) => {
  const { pages, flushStylePreviews } = usePageEffects();
  const order = pages.map(({ id }) => id);
  const label = formatScope(order, effect.pageIds);
  const scope = useScopeInput(order, label);

  type GetPageIds = (order: string[], current: string[]) => string[] | null;

  const update = (getPageIds: GetPageIds) => {
    if (!flushStylePreviews()) {
      return;
    }

    const current = catalog.read();

    if (!current) {
      return;
    }

    const selected = current.effects.find(({ id }) => {
      return id === effect.id;
    });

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

    const effects = current.effects.map((effectCur) => {
      if (effectCur.id === selected.id) {
        return {
          ...effectCur,
          pageIds: next,
        };
      }

      return effectCur;
    });

    const catalogData = {
      effects,
      effectFolders: current.effectFolders,
    };

    if (catalog.write(catalogData, current.revision)) {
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

  const summaryLabel = label || 'Без страниц';

  const applyButtonDisabled = scope.invalid || scope.stale;
  const resetButtonDisabled = !effect.pageIds.length;

  return (
    <details>
      <summary>
        Область действия — {summaryLabel}
      </summary>

      <ScopeRangeInput scope={scope} />

      <Button type="button" disabled={applyButtonDisabled} onClick={() => update(scope.read)}>
        Применить область действия
      </Button>

      <Button type="button" disabled={resetButtonDisabled} onClick={() => update(() => [])}>
        Снять все назначения
      </Button>

      <fieldset>
        <legend>
          Назначить страницам
        </legend>

        {pages.map(({ id: pageId }, index) => {
          const checked = effect.pageIds.includes(pageId);

          const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
            toggle(pageId, e.currentTarget.checked);
          };

          return (
            <label key={pageId}>
              <input
                type="checkbox"
                checked={checked}
                onChange={handleChange}
              />

              Страница {index + 1}
            </label>
          );
        })}
      </fieldset>
    </details>
  );
};
