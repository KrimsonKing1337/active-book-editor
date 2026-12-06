import {
  type ReactNode,
  type Ref,
  type RefObject,
  type UIEventHandler,

  useLayoutEffect,
  useRef,
} from 'react';

import { focusIfAvailable } from '@components/EditorScreen/utils/focus';

import type { SettingsActivationIdentity } from '../@types';

import styles from '../EffectsModal.module.scss';

type PanelBodyProps = {
  content: ReactNode;
  notice: string;
  loadingMessage: string | null;
  hidden: boolean;
  scrollRef: Ref<HTMLDivElement>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  settingsActivation: SettingsActivationIdentity;
  onScroll: UIEventHandler<HTMLDivElement>;
};

type PendingFocusRestore = {
  target: Element;
  activation: SettingsActivationIdentity;
};

export const PanelBody = ({
  content,
  notice,
  loadingMessage,
  hidden,
  scrollRef,
  headingRef,
  settingsActivation,
  onScroll,
}: PanelBodyProps) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const pendingFocusRestore = useRef<PendingFocusRestore | null>(null);

  const isLoading = Boolean(loadingMessage);

  useLayoutEffect(() => {
    const contentElement = contentRef.current;
    const heading = headingRef.current;

    if (!contentElement) {
      return;
    }

    const isSameSettingsActivation = pendingFocusRestore.current?.activation === settingsActivation;

    if (hidden || !isSameSettingsActivation) {
      pendingFocusRestore.current = null;
    }

    // Move focus before inert excludes the active control from keyboard navigation.
    const isStartingLock = isLoading && !contentElement.inert;

    const activeElement = document.activeElement;
    const isFocusInsideContent = activeElement !== null && contentElement.contains(activeElement);

    if (isStartingLock && !hidden && isFocusInsideContent) {
      if (focusIfAvailable(heading)) {
        pendingFocusRestore.current = {
          target: activeElement,
          activation: settingsActivation,
        };
      }
    }

    contentElement.inert = isLoading;

    if (!isLoading) {
      const focusToRestore = pendingFocusRestore.current;

      pendingFocusRestore.current = null;

      if (!focusToRestore) {
        return;
      }

      const isHeadingFocused = document.activeElement === heading;
      const isTargetInsideContent = contentElement.contains(focusToRestore.target);

      if (isHeadingFocused && isTargetInsideContent) {
        focusIfAvailable(focusToRestore.target);
      }

      return;
    }

    if (heading && pendingFocusRestore.current) {
      const handleHeadingBlur = () => {
        pendingFocusRestore.current = null;
      };

      heading.addEventListener('blur', handleHeadingBlur);

      return () => {
        heading.removeEventListener('blur', handleHeadingBlur);
      };
    }
  }, [
    headingRef,
    hidden,
    isLoading,
    settingsActivation,
  ]);

  return (
    <div
      ref={scrollRef}
      className={styles.PanelBody}
      data-effects-panel-body=""
      hidden={hidden}
      onScroll={onScroll}
    >
      <div ref={contentRef} className={styles.Content}>
        {content}
      </div>

      {notice && (
        <p className={styles.Notice} inert={isLoading}>
          {notice}
        </p>
      )}

      {loadingMessage && (
        <div className={styles.LoadingOverlay} role="status" aria-live="polite">
          <span className={styles.LoadingSpinner} aria-hidden="true" />

          <span>
            {loadingMessage}
          </span>
        </div>
      )}
    </div>
  );
};
