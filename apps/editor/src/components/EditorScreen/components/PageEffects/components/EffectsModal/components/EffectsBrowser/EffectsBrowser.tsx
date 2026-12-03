import {
  type ChangeEvent,
  useEffect,
  useState,
} from 'react';

import type { AuthoredEffect } from '@active-book/types';

import {
  Button,
  Select,
  TextInput,
} from '../../../EffectControls';

import type { EffectCategory, SortDirection } from '../../@types';

import { EFFECT_CATEGORIES, defaultCatalogFilters } from '../../constants';

import {
  effectCategory,
  folderLabel,
  formatScope,
  getCatalog,
  getCategoryDefinition,
  missingEffectAsset,
} from '../../utils';

import type { EffectsBrowserProps } from './@types';

import { CreateEffectMenu, EffectFolderRow } from './components';

import styles from './EffectsBrowser.module.scss';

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
  const [lastOpenedId, setLastOpenedId] = useState<string | null>(null);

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

    const categoryEffect = effectCategory(effect);
    const categoryDefinition = getCategoryDefinition(categoryEffect);
    const kind = categoryDefinition.label;

    const name = effect.name.trim() || 'Без названия';
    const wasOpened = lastOpenedId === effect.id;

    const handleOpen = () => {
      setLastOpenedId(effect.id);

      onSelectEffect(effect.id);
    };

    return (
      <li key={effect.id}>
        <button
          className={styles.Effect}
          type="button"
          data-last-opened={wasOpened}
          onClick={handleOpen}
        >
          <strong>
            {name}
          </strong>

          <span>
            {kind} · {label}
          </span>

          {wasOpened && (
            <span className={styles.LastOpened}>
              Последний открытый
            </span>
          )}

          {effectIsMissing && (
            <span className={styles.Missing}>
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

  const hasSearch = Boolean(filters.query.trim());
  const hasType = Boolean(filters.type);
  const hasResults = visible.folders.length > 0 || visible.root.length > 0;

  let emptyMessage = 'На текущей странице нет эффектов';

  if (effects.length === 0 && folders.length === 0) {
    emptyMessage = 'В книге пока нет эффектов и папок';
  } else if (hasSearch || hasType) {
    emptyMessage = 'По выбранным фильтрам ничего не найдено';
  }

  return (
    <section className={styles.Browser} aria-label="Каталог эффектов">
      <div className={styles.Filters}>
        <label>
          <span>
            Поиск эффектов
          </span>

          <TextInput
            type="search"
            data-filter-active={hasSearch}
            placeholder="Название эффекта или папки"
            value={filters.query}
            onChange={handleSearchInputChange}
          />
        </label>

        <label>
          <span>
            Тип эффекта
          </span>

          <Select
            data-filter-active={hasType}
            value={filters.type}
            onChange={handleTypeSelectChange}
          >
            <option value="">
              Все типы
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

          <Select value={filters.direction} onChange={handleDirectionSelectChange}>
            <option value="ascending">
              По названию ↑
            </option>

            <option value="descending">
              По названию ↓
            </option>
          </Select>
        </label>

        <label className={styles.ScopeFilter}>
          <input
            type="checkbox"
            checked={!filters.onlyCurrentPage}
            onChange={handleOnlyCurrentPageCheckboxChange}
          />

          <span>
            Все эффекты книги
          </span>
        </label>
      </div>

      <div className={styles.Create} role="group" aria-label="Команды каталога">
        <CreateEffectMenu onOpenView={onOpenView} />

        <Button type="button" onClick={handleCreateDirectoryButtonClick}>
          Создать папку
        </Button>

        <button className={styles.Reset} type="button" onClick={resetFilters}>
          Сбросить фильтры
        </button>
      </div>

      {hasResults && (
        <ul className={styles.List}>
          {visible.folders.map(({ folderCur, effects }) => {
            const { id } = folderCur;
            const label = folderLabel(folderCur, folders);

            return (
              <EffectFolderRow
                key={id}
                id={id}
                label={label}
                isExpanded={expanded.has(id)}

                onToggle={() => toggle(id)}
                onOpenView={onOpenView}
              >
                {effects.map(renderEffect)}
              </EffectFolderRow>
            );
          })}

          {visible.root.map(renderEffect)}
        </ul>
      )}

      {!hasResults && (
        <p className={styles.Empty} role="status">
          {emptyMessage}
        </p>
      )}
    </section>
  );
};
