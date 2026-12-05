import { type ChangeEvent, type SyntheticEvent } from 'react';

import type { AuthoredEffect } from '@active-book/types';

import type { CatalogAccess, EffectPageChange } from '@components/EditorScreen/book/effectCatalog';

import { changeEffectPages } from '@components/EditorScreen/book/effectCatalog';

// Avoid a circular dependency through EditorScreen/components,
// which indirectly exports EffectScope.
import { usePageEffects } from '@components/EditorScreen/components/PageEffects/context';

import { Button } from '../../EffectControls';

import { ScopeRangeInput } from './ScopeRangeInput';

import type { useScopeInput } from '../hooks';
import { formatScope } from '../utils';

import styles from '../EffectsModal.module.scss';

export type EffectScopeProps = {
  effect: AuthoredEffect;
  catalog: CatalogAccess;
  scope: ReturnType<typeof useScopeInput>;
};

export const EffectScope = ({
  effect,
  catalog,
  scope,
}: EffectScopeProps) => {
  const { pages, flushStylePreviews } = usePageEffects();

  const order = pages.map(({ id }) => id);
  const label = formatScope(order, effect.pageIds);

  const updateAssignments = (change: EffectPageChange) => {
    if (!flushStylePreviews()) {
      return;
    }

    const current = catalog.read();

    if (!current) {
      return;
    }

    const result = changeEffectPages(current, { effectId: effect.id, change });

    if (!result) {
      return;
    }

    if (result.status === 'unchanged') {
      scope.reset();

      return;
    }

    const saved = catalog.write(result.data, current.revision);

    if (saved) {
      scope.reset();
    }
  };

  const handleApply = () => {
    updateAssignments({ kind: 'replace', resolvePageIds: scope.read });
  };

  const handleClear = () => {
    updateAssignments({ kind: 'replace', resolvePageIds: () => [] });
  };

  const summaryLabel = label || 'Без страниц';

  const applyButtonDisabled = scope.invalid || scope.stale;
  const resetButtonDisabled = !effect.pageIds.length;

  const handleToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    scope.setIsOpen(e.currentTarget.open);
  };

  return (
    <details className={styles.SettingsSection} open={scope.isOpen} onToggle={handleToggle}>
      <summary>
        Область действия — {summaryLabel}
      </summary>

      <ScopeRangeInput scope={scope} />

      <div className={styles.ScopeActions}>
        <Button type="button" disabled={applyButtonDisabled} onClick={handleApply}>
          Применить область действия
        </Button>

        <Button type="button" disabled={resetButtonDisabled} onClick={handleClear}>
          Снять все назначения
        </Button>
      </div>

      <fieldset className={styles.PageAssignments}>
        <legend>
          Назначить страницам
        </legend>

        {pages.map(({ id: pageId }, index) => {
          const checked = effect.pageIds.includes(pageId);

          const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
            const { checked } = e.currentTarget;

            updateAssignments({
              kind: 'toggle',
              pageId,
              checked,
            });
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
