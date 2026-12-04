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

type PendingFocus = {
  target: Element;
  activation: object;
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
  const pendingFocus = useRef<PendingFocus | null>(null);

  const isLoading = Boolean(loadingMessage);

  useLayoutEffect(() => {
    const body = contentRef.current;
    const heading = headingRef.current;

    if (!body) {
      return;
    }

    const pendingFocusIsSettings= pendingFocus.current?.activation === settingsActivation;

    if (hidden || !pendingFocusIsSettings) {
      pendingFocus.current = null;
    }

    // Move focus before inert excludes the active control from keyboard navigation.
    const isLocking = isLoading && !body.inert;

    const activeElement = document.activeElement;
    const isAvailable = activeElement && body.contains(activeElement);

    if (isLocking && !hidden && isAvailable) {
      if (focusIfAvailable(heading)) {
        pendingFocus.current = {
          target: activeElement,
          activation: settingsActivation,
        };
      }
    }

    body.inert = isLoading;

    if (!isLoading) {
      const previous = pendingFocus.current;

      const isHeading = document.activeElement === heading;
      const isAvailable = previous && body.contains(previous.target);

      pendingFocus.current = null;

      if (isHeading && isAvailable) {
        focusIfAvailable(previous.target);
      }

      return;
    }

    if (heading && pendingFocus.current) {
      const abandonFocus = () => {
        pendingFocus.current = null;
      };

      heading.addEventListener('blur', abandonFocus);

      return () => {
        heading.removeEventListener('blur', abandonFocus);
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
