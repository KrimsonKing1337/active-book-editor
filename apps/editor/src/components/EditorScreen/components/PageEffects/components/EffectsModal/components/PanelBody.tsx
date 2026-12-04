import {
  type ReactNode,
  type Ref,
  type RefObject,
  type UIEventHandler,

  useLayoutEffect,
  useRef,
} from 'react';

import { focusIfAvailable } from '@components/EditorScreen/utils/focus';

import styles from '../EffectsModal.module.scss';

type PanelBodyProps = {
  content: ReactNode;
  notice: string;
  loadingMessage: string | null;
  hidden: boolean;
  scrollRef: Ref<HTMLDivElement>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  settingsActivation: object;
  onScroll: UIEventHandler<HTMLDivElement>;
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
  const isLoading = Boolean(loadingMessage);
  const contentRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<{
    target: Element;
    activation: object;
  } | null>(null);

  useLayoutEffect(() => {
    const body = contentRef.current;
    const heading = headingRef.current;

    if (!body) {
      return;
    }

    if (hidden || pendingFocus.current?.activation !== settingsActivation) {
      pendingFocus.current = null;
    }

    // Move focus before inert excludes the active control from keyboard navigation.
    const active = document.activeElement;
    const isLocking = isLoading && !body.inert;

    if (isLocking && !hidden && active && body.contains(active)) {
      if (focusIfAvailable(heading)) {
        pendingFocus.current = { target: active, activation: settingsActivation };
      }
    }

    body.inert = isLoading;

    if (!isLoading) {
      const previous = pendingFocus.current;
      pendingFocus.current = null;

      if (previous && document.activeElement === heading && body.contains(previous.target)) {
        focusIfAvailable(previous.target);
      }

      return;
    }

    if (heading && pendingFocus.current) {
      const abandonFocus = () => {
        pendingFocus.current = null;
      };

      heading.addEventListener('blur', abandonFocus);

      return () => heading.removeEventListener('blur', abandonFocus);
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
