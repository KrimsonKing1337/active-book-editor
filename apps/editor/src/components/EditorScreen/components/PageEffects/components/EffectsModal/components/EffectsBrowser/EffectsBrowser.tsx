import {
  type ChangeEvent,
  useEffect,
  useState,
} from 'react';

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

import { type CatalogView } from '../../catalogViews';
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

    setExpanded((previous) => {
      return new Set([...previous, revealFolder]);
    });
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
    const effectIsMissing = missingEffectAsset(effect);

    const label = formatScope(pageIds, effect.pageIds) || 'Без страниц';
    const kind = getCategoryDefinition(effectCategory(effect)).label;
    const name = effect.name.trim() || 'Без названия';

    return (
      <li key={effect.id}>
        <button className={styles.Effect} type="button" onClick={() => onSelectEffect(effect.id)}>
          <strong>
            {name}
          </strong>

          <span>
            {kind} · {label}
          </span>

          {effectIsMissing && (
            <span>
              Ассет не выбран
            </span>
          )}
        </button>
      </li>
    );
  };

  const handleSearchInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const query = e.currentTarget.value;

    setFilters({
      ...filters,
      query,
    });
  };

  const handleTypeSelectChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const type = e.currentTarget.value as EffectCategory | '';

    setFilters({
      ...filters,
      type,
    });
  };

  const handleDirectionSelectChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const direction = e.currentTarget.value as SortDirection;

    setFilters({
      ...filters,
      direction,
    });
  };

  const handleOnlyCurrentPageCheckboxChange = (e: ChangeEvent<HTMLInputElement>) => {
    const onlyCurrentPage = !e.currentTarget.checked;

    setFilters({
      ...filters,
      onlyCurrentPage,
    });
  };

  const handleCreateDirectoryButtonClick = () => {
    onOpenView({ kind: 'folderName' });
  };

  const noFoldersOfRoot = !visible.folders.length && !visible.root.length;

  return (
    <section className={styles.Browser} aria-label="Каталог эффектов">
      <div className={styles.Filters}>
        <TextInput
          type="search"
          aria-label="Поиск эффектов"
          placeholder="Название эффекта или папки"
          value={filters.query}
          onChange={handleSearchInputChange}
        />

        <label>
          <span>
            Разновидность
          </span>

          <Select
            value={filters.type}
            onChange={handleTypeSelectChange}
          >
            <option value="">
              Все разновидности
            </option>

            {EFFECT_CATEGORIES.map(({ value, label }) => {
              return (
                <option key={value} value={value}>
                  {label}
                </option>
              );
            })}
          </Select>
        </label>

        <label>
          <span>
            Сортировка
          </span>

          <Select
            value={filters.direction}
            onChange={handleDirectionSelectChange}
          >
            <option value="ascending">
              По названию ↑
            </option>

            <option value="descending">
              По названию ↓
            </option>
          </Select>
        </label>

        <label>
          <input
            type="checkbox"
            checked={!filters.onlyCurrentPage}
            onChange={handleOnlyCurrentPageCheckboxChange}
          />

          <span>
            Все эффекты книги
          </span>
        </label>

        <Button type="button" onClick={resetFilters}>
          Сбросить фильтры
        </Button>
      </div>

      <div className={styles.Create} role="group" aria-label="Создать эффект в корне">
        <Button type="button" onClick={handleCreateDirectoryButtonClick}>
          Создать папку
        </Button>

        {EFFECT_CATEGORIES.map(({ value, label }) => {
          const handleClick = () => {
            onOpenView({
              kind: 'createEffect',
              category: value,
            });
          };

          return (
            <Button
              key={value}
              type="button"
              aria-label={`Категория ${label} — создать эффект`}
              onClick={handleClick}
            >
              + {label}
            </Button>
          );
        })}
      </div>

      <ul className={styles.List}>
        {visible.folders.map(({ folderCur, effects: items }) => {
          const folderId = folderCur.id;
          const label = folderLabel(folderCur, folders);
          const isExpanded = expanded.has(folderCur.id);
          const summaryLabel = `Действия папки ${label}`;

          type OpenViewArgs =
            | {
              kind: 'createEffect';
              category: EffectCategory;
            }
            | {
              kind: Exclude<CatalogView['kind'], 'createEffect'>
            };

          const handleOpenView = (args: OpenViewArgs) => {
            const { kind } = args;

            if (kind === 'createEffect') {
              onOpenView({
                kind: 'createEffect',
                category: args.category,
                folderId: folderCur.id,
              });

              return;
            }

            onOpenView({
              kind,
              folderId,
            });
          };

          return (
            <li key={folderCur.id} className={styles.Folder}>
              <div className={styles.FolderHeader}>
                <button type="button" aria-expanded={isExpanded} onClick={() => toggle(folderId)}>
                  {label}
                </button>

                <details>
                  <summary aria-label={summaryLabel}>
                    Действия
                  </summary>

                  <div className={styles.Create}>
                    <Button type="button" onClick={() => handleOpenView({ kind: 'folderName' })}>
                      Переименовать
                    </Button>

                    <Button type="button" onClick={() => handleOpenView({ kind: 'folderScope' })}>
                      Назначить страницы
                    </Button>

                    <Button type="button" onClick={() => handleOpenView({ kind: 'folderRemoval' })}>
                      Удалить папку
                    </Button>
                  </div>
                </details>
              </div>

              {isExpanded && (
                <div className={styles.FolderBody}>
                  <div className={styles.Create} role="group" aria-label={`Создать эффект в папке ${label}`}>
                    {EFFECT_CATEGORIES.map(({ value: category, label }) => {
                      return (
                        <Button
                          key={category}
                          type="button"
                          onClick={() => handleOpenView({ kind: 'createEffect', category })}
                        >
                          + {label}
                        </Button>
                      );
                    })}
                  </div>

                  <ul className={styles.List}>
                    {items.map(renderEffect)}
                  </ul>
                </div>
              )}
            </li>
          );
        })}

        {visible.root.map(renderEffect)}
      </ul>

      {noFoldersOfRoot && (
        <p>
          Подходящих эффектов и папок нет
        </p>
      )}
    </section>
  );
};
