import type {
  ReactNode,
  Ref,
  UIEventHandler,
} from 'react';

import styles from '../../EffectsModal.module.scss';

type PanelBodyProps = {
  content: ReactNode;
  notice: string;
  isLoading: boolean;
  hidden: boolean;
  scrollRef: Ref<HTMLDivElement>;
  onScroll: UIEventHandler<HTMLDivElement>;
};

export const PanelBody = ({
  content,
  notice,
  isLoading,
  hidden,
  scrollRef,
  onScroll,
}: PanelBodyProps) => {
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
    </div>
  );
};
