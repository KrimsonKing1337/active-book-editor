import type {
  ReactNode,
  Ref,
  UIEventHandler,
} from 'react';

import styles from '../EffectsModal.module.scss';

type PanelBodyProps = {
  content: ReactNode;
  notice: string;
  loadingMessage: string | null;
  hidden: boolean;
  scrollRef: Ref<HTMLDivElement>;
  onScroll: UIEventHandler<HTMLDivElement>;
};

export const PanelBody = ({
  content,
  notice,
  loadingMessage,
  hidden,
  scrollRef,
  onScroll,
}: PanelBodyProps) => {
  const isLoading = Boolean(loadingMessage);

  return (
    <div
      ref={scrollRef}
      className={styles.PanelBody}
      hidden={hidden}
      onScroll={onScroll}
    >
      <div className={styles.Content} inert={isLoading}>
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
