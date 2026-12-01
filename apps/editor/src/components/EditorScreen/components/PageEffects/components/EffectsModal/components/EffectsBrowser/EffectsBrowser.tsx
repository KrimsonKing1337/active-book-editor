import { useEffect, useState } from 'react';

import type { AuthoredEffect, EffectFolder } from '@active-book/types';

import {
  Button,
  Select,
  TextInput,
} from '../../../EffectControls';

import {
  type EffectCategory,
  type SortDirection,
  EFFECT_CATEGORIES,
  defaultCatalogFilters,
  effectCategory,
  getCatalog,
  getCategoryDefinition,
  missingEffectAsset,
} from '../../catalog';

import type { CatalogView } from '../../catalogViews';
import { folderLabel } from '../../FolderSelect';
import { formatScope } from '../../scopeRange';

import styles from './EffectsBrowser.module.scss';

type EffectsBrowserProps = {
  effects: AuthoredEffect[];
  folders: EffectFolder[];
  pageId: string;
  pageIds: string[];
  revealFolder: string | null;
  onSelectEffect: (id: string) => void;
  onOpenView: (view: CatalogView) => void;
};

export const EffectsBrowser = ({
  effects,
  folders,
  pageId,
  pageIds,
  revealFolder,
  onSelectEffect,
  onOpenView,
}: EffectsBrowserProps) => {
  const [filters, setFilters] = useState(defaultCatalogFilters);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const resetFilters = () => {
    setFilters((current) => ({
      ...defaultCatalogFilters,
      onlyCurrentPage: false,
      direction: current.direction,
    }));
  };

  useEffect(() => {
    if (!revealFolder) {
      return;
    }

    resetFilters();
    setExpanded((previous) => new Set([...previous, revealFolder]));
  }, [revealFolder]);

  const visible = getCatalog({
    folders,
    effects,
    pageId,
    filters,
  });
  const toggle = (id: string) => {
    setExpanded((previous) => {
      const next = new Set(previous);

      if (!next.delete(id)) {
        next.add(id);
      }

      return next;
    });
  };

  const renderEffect = (effect: AuthoredEffect) => {
    const label = formatScope(pageIds, effect.pageIds) || 'Без страниц';
    const kind = getCategoryDefinition(effectCategory(effect)).label;
    const name = effect.name.trim() || 'Без названия';

    return (
      <li key={effect.id}>
        <button className={styles.Effect} type="button" onClick={() => onSelectEffect(effect.id)}>
          <strong>{name}</strong>
          <span>{kind} · {label}</span>
          {missingEffectAsset(effect) && <span>Ассет не выбран</span>}
        </button>
      </li>
    );
  };

  return (
    <section className={styles.Browser} aria-label="Каталог эффектов">
      <div className={styles.Filters}>
        <TextInput
          type="search"
          aria-label="Поиск эффектов"
          placeholder="Название эффекта или папки"
          value={filters.query}
          onChange={(event) => setFilters({ ...filters, query: event.currentTarget.value })}
        />

        <label>
          Разновидность
          <Select
            value={filters.type}
            onChange={(event) => setFilters({ ...filters, type: event.currentTarget.value as EffectCategory | '' })}
          >
            <option value="">Все разновидности</option>
            {EFFECT_CATEGORIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </label>

        <label>
          Сортировка
          <Select
            value={filters.direction}
            onChange={(event) => setFilters({ ...filters, direction: event.currentTarget.value as SortDirection })}
          >
            <option value="ascending">По названию ↑</option>
            <option value="descending">По названию ↓</option>
          </Select>
        </label>

        <label>
          <input
            type="checkbox"
            checked={!filters.onlyCurrentPage}
            onChange={(event) => setFilters({ ...filters, onlyCurrentPage: !event.currentTarget.checked })}
          />
          Все эффекты книги
        </label>

        <Button type="button" onClick={resetFilters}>Сбросить фильтры</Button>
      </div>

      <div className={styles.Create} role="group" aria-label="Создать эффект в корне">
        <Button type="button" onClick={() => onOpenView({ kind: 'folderName' })}>Создать папку</Button>

        {EFFECT_CATEGORIES.map(({ value, label }) => (
          <Button
            key={value}
            type="button"
            aria-label={`Категория ${label} — создать эффект`}
            onClick={() => onOpenView({ kind: 'createEffect', category: value })}
          >
            + {label}
          </Button>
        ))}
      </div>

      <ul className={styles.List}>
        {visible.folders.map(({ folder, effects: items }) => {
          const label = folderLabel(folder, folders);
          const isExpanded = expanded.has(folder.id);

          return (
            <li key={folder.id} className={styles.Folder}>
              <div className={styles.FolderHeader}>
                <button type="button" aria-expanded={isExpanded} onClick={() => toggle(folder.id)}>
                  {label}
                </button>

                <details>
                  <summary aria-label={`Действия папки ${label}`}>Действия</summary>

                  <div className={styles.Create}>
                    <Button type="button" onClick={() => onOpenView({ kind: 'folderName', folderId: folder.id })}>
                      Переименовать
                    </Button>

                    <Button type="button" onClick={() => onOpenView({ kind: 'folderScope', folderId: folder.id })}>
                      Назначить страницы
                    </Button>

                    <Button type="button" onClick={() => onOpenView({ kind: 'folderRemoval', folderId: folder.id })}>
                      Удалить папку
                    </Button>
                  </div>
                </details>
              </div>

              {isExpanded && (
                <div className={styles.FolderBody}>
                  <div className={styles.Create} role="group" aria-label={`Создать эффект в папке ${label}`}>
                    {EFFECT_CATEGORIES.map(({ value, label: category }) => (
                      <Button
                        key={value}
                        type="button"
                        onClick={() => onOpenView({
                          kind: 'createEffect',
                          category: value,
                          folderId: folder.id,
                        })}
                      >
                        + {category}
                      </Button>
                    ))}
                  </div>

                  <ul className={styles.List}>{items.map(renderEffect)}</ul>
                </div>
              )}
            </li>
          );
        })}

        {visible.root.map(renderEffect)}
      </ul>

      {!visible.folders.length && !visible.root.length && <p>Подходящих эффектов и папок нет</p>}
    </section>
  );
};
