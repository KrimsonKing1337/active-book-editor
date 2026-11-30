import {
  type ChangeEvent,
  useCallback,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { Rnd } from 'react-rnd';

import type { EffectsModalProps } from './@types';
import type { EffectCategory, GroupingMode } from './catalog';

import { getCategoryDefinition } from './catalog';

import { getModalContent } from './content';
import { EffectScope } from './EffectScope';
import { usePanelGeometry } from './hooks';

import { Header, PanelBody } from './components';
import { EffectsBrowser } from './components/EffectsBrowser';

import styles from './EffectsModal.module.scss';

export const EffectsModal = ({
  effects,
  project,
  selectedEffect,
  showAllEffects,
  isSavingStyles,
  styleSaveError,

  onClose,
  onBack,
  onAddAudio,
  onAddVibration,
  onAddFlashlight,
  onAddBackground,
  onAddFrame,
  onSelectEffect,
  onUpdateEffect,
  onDuplicateEffect,
  onDeleteEffect,
  onBeforeCollapse,
  onShowAllEffects,
  onUpdateScope,
}: EffectsModalProps) => {
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [category, setCategory] = useState<EffectCategory | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [grouping, setGrouping] = useState<GroupingMode>(() => {
    const localStorageValue = localStorage.getItem('activeBook-editor:effectsGrouping');

    return localStorageValue === 'type' ? 'type' : 'none';
  });

  const handleCategoryChange = (nextCategory: EffectCategory) => {
    setCategory(nextCategory);
    setGroup(null);
    setSearch('');
  };

  const handleGroupChange = (nextGroup: string) => {
    setGroup(nextGroup);
    setSearch('');
  };

  const handleGroupingChange = (nextGrouping: GroupingMode) => {
    setGrouping(nextGrouping);
    setGroup(null);
    setSearch('');

    localStorage.setItem('activeBook-editor:effectsGrouping', nextGrouping);
  };

  const handleBack = () => {
    if (selectedEffect) {
      onBack();

      return;
    }

    if (group) {
      setGroup(null);
    } else {
      setCategory(null);
    }

    setSearch('');
  };

  const handleLoadingChange = useCallback((loading: boolean, message?: string) => {
    let loadingMessage: string | null = null;

    if (loading) {
      loadingMessage = message ?? 'Загружаем файл...';
    }

    setLoadingMessage(loadingMessage);
  }, []);

  const handleCheckboxChange = (e: ChangeEvent<HTMLInputElement>) => {
    onShowAllEffects(e.currentTarget.checked);
  };

  const {
    isCollapsed,
    rndOptions,
    toggleCollapsed,
    handleDragStop,
    handleResizeStop,
  } = usePanelGeometry();

  const browserContent = (
    <>
      <label>
        <input
          type="checkbox"
          checked={showAllEffects}
          onChange={handleCheckboxChange}
        />

        <span>
          Все эффекты книги
        </span>
      </label>

      <EffectsBrowser
        effects={effects}
        category={category}
        group={group}
        grouping={grouping}
        search={search}

        onAddAudio={onAddAudio}
        onAddVibration={onAddVibration}
        onAddFlashlight={onAddFlashlight}
        onAddBackground={onAddBackground}
        onAddFrame={onAddFrame}
        onSelectEffect={onSelectEffect}
        onCategoryChange={handleCategoryChange}
        onGroupChange={handleGroupChange}
        onGroupingChange={handleGroupingChange}
        onSearchChange={setSearch}
      />
    </>
  );

  const {
    title: settingsTitle,
    description: settingsDescription,
    notice,
    content,
  } = getModalContent({
    project,
    selectedEffect,
    browserContent,

    onUpdateEffect,
    onDuplicateEffect,
    onDeleteEffect,
    onLoadingChange: handleLoadingChange,
  });

  let panel = content;

  if (selectedEffect) {
    const {
      id,
      type,
      options,
    } = selectedEffect;

    let missingAsset = false;

    if (type === 'audio') {
      missingAsset = options.src === '';
    } else if (type === 'background') {
      if (selectedEffect.kind === 'image') {
        missingAsset = !options.image?.src;
      } else if (selectedEffect.kind === 'video') {
        missingAsset = !options.video?.src;
      } else if (selectedEffect.kind === 'component') {
        missingAsset = !options.component;
      }
    } else if (type === 'frame' && selectedEffect.kind === 'component') {
      missingAsset = !options.component;
    }

    panel = (
      <>
        <EffectScope effect={selectedEffect} onChange={onUpdateScope} />

        <details>
          <summary>
            Дополнительные настройки
          </summary>

          <label>
            UUID эффекта
            <input readOnly={true} value={id} />
          </label>

          <button type="button" onClick={() => void navigator.clipboard.writeText(id)}>
            Скопировать UUID
          </button>
        </details>

        {missingAsset && (
          <p role="status">
            Ассет не выбран
          </p>
        )}

        {content}
      </>
    );
  }

  let browserTitle = 'Эффекты страницы';
  let browserDescription = 'Эффекты текущей страницы';

  if (category) {
    const categoryDefinition = getCategoryDefinition(category);

    browserTitle = categoryDefinition.label;
    browserDescription = categoryDefinition.description;

    const groupDefinition = categoryDefinition.groups.find((categoryCur) => {
      return categoryCur.value === group;
    });

    if (groupDefinition) {
      browserTitle = groupDefinition.label;
      browserDescription = `Эффекты типа ${groupDefinition.label} в категории ${categoryDefinition.label}`;
    }
  }

  let title = browserTitle;
  let description = browserDescription;

  if (selectedEffect) {
    title = settingsTitle;
    description = settingsDescription;
  }

  const handleToggleCollapsed = () => {
    void onBeforeCollapse().then((saved) => {
      if (saved) {
        toggleCollapsed();
      }
    });
  };

  const showBackButton = Boolean(selectedEffect || category) && !isCollapsed;

  let activeLoadingMessage: string | null = null;

  if (isSavingStyles) {
    activeLoadingMessage = 'Подождите, пока изменения сохраняются...';
  } else if (!isCollapsed) {
    activeLoadingMessage = loadingMessage;
  }

  const isLoading = Boolean(activeLoadingMessage);

  return createPortal(
    <Rnd
      className={styles.Dialog}
      dragHandleClassName={styles.Header}
      role="dialog"
      aria-label="Эффекты страницы"
      aria-modal={false}
      data-active-book-effects-ui
      bounds="window"
      {...rndOptions}

      onDragStop={handleDragStop}
      onResizeStop={handleResizeStop}
    >
      <Header
        title={title}
        description={description}
        isCollapsed={isCollapsed}
        showBackButton={showBackButton}

        onBack={handleBack}
        onToggleCollapsed={handleToggleCollapsed}
        onClose={onClose}
      />

      {!isCollapsed && (
        <PanelBody
          content={panel}
          notice={notice}
          isLoading={isLoading}
        />
      )}

      {styleSaveError && (
        <p className={styles.SaveError} role="alert">
          {styleSaveError}
        </p>
      )}

      {activeLoadingMessage && (
        <div className={styles.LoadingOverlay} role="status" aria-live="polite">
          <span className={styles.LoadingSpinner} aria-hidden="true" />

          <span>
            {activeLoadingMessage}
          </span>
        </div>
      )}
    </Rnd>,
    document.body,
  );
};
