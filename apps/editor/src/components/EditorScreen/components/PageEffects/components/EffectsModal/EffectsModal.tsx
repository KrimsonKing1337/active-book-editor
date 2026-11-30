import { useCallback, useState } from 'react';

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
  onShowAllEffects,
  onUpdateScope,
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
    const loadingMessage = message ?? 'Загружаем файл...';

    setLoadingMessage(loading ? loadingMessage : null);
  }, []);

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
          onChange={(event) => onShowAllEffects(event.currentTarget.checked)}
        />
        Все эффекты книги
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

    onUpdateEffect,
    onDuplicateEffect,
    onDeleteEffect,
    onLoadingChange: handleLoadingChange,
    browserContent,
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

    const groupDefinition = categoryDefinition.groups.find((cur) => cur.value === group);

    if (groupDefinition) {
      browserTitle = groupDefinition.label;
      browserDescription = `Эффекты типа ${groupDefinition.label} в категории ${categoryDefinition.label}`;
    }
  }

  const title = selectedEffect ? settingsTitle : browserTitle;
  const description = selectedEffect ? settingsDescription : browserDescription;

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

  return createPortal(
    <Rnd
      className={styles.Dialog}
      role="dialog"
      aria-label="Эффекты страницы"
      aria-modal={false}
      data-active-book-effects-ui
      bounds="window"
      dragHandleClassName={styles.Header}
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
          isLoading={Boolean(activeLoadingMessage)}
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
          {activeLoadingMessage}
        </div>
      )}
    </Rnd>,
    document.body,
  );
};
