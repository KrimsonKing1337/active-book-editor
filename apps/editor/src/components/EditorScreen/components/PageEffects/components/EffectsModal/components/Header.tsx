import type { Ref } from 'react';

import { Button } from '../../EffectControls';

import styles from '../EffectsModal.module.scss';

type HeaderProps = {
  headingRef: Ref<HTMLHeadingElement>;
  collapseRef: Ref<HTMLButtonElement>;

  title: string;
  description: string;
  isCollapsed: boolean;
  showBackButton: boolean;
  canPreview: boolean;
  isIsolated: boolean;

  onOpenPreview: () => void;
  onReturnToPage: () => void;
  onBack: () => void;
  onToggleCollapsed: () => void;
  onClose: () => void;
};

export const Header = ({
  headingRef,
  collapseRef,

  title,
  description,
  isCollapsed,
  showBackButton,
  canPreview,
  isIsolated,

  onOpenPreview,
  onReturnToPage,
  onBack,
  onToggleCollapsed,
  onClose,
}: HeaderProps) => {
  let collapseLabel = 'Свернуть окно';
  let collapseIcon = '−';

  if (isCollapsed) {
    collapseLabel = 'Развернуть окно';
    collapseIcon = '▢';
  }

  const showNavigation = !isCollapsed && showBackButton;

  return (
    <div className={styles.Header}>
      <div className={styles.Title}>
        <h2 ref={headingRef} title={title} tabIndex={-1}>
          {title}
        </h2>

        {!isCollapsed && description && (
          <p title={description}>
            {description}
          </p>
        )}
      </div>

      <div className={styles.WindowActions}>
        <Button
          ref={collapseRef}
          className={styles.Close}
          title={collapseLabel}
          aria-label={collapseLabel}
          aria-expanded={!isCollapsed}
          onClick={onToggleCollapsed}
        >
          {collapseIcon}
        </Button>

        <Button
          className={styles.Close}
          aria-label="Закрыть"
          title="Закрыть"
          onClick={onClose}
        >
          ×
        </Button>
      </div>

      {showNavigation && (
        <div className={styles.Navigation}>
          <Button onClick={onBack}>
            К каталогу
          </Button>

          {canPreview && !isIsolated && (
            <Button onClick={onOpenPreview}>
              Открыть стенд
            </Button>
          )}

          {isIsolated && (
            <Button onClick={onReturnToPage}>
              Вернуться к странице
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
