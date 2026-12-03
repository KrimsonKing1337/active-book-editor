import {
  type MouseEvent,
  type ReactNode,
  type ToggleEvent,
  useId,
} from 'react';

import classNames from 'classnames';

import styles from './CommandPopover.module.scss';

type CommandPopoverProps = {
  label: string;
  children: ReactNode;
  alignEnd?: boolean;
  keepOpenOnClick?: boolean;
};

export const CommandPopover = ({
  label,
  children,
  alignEnd = false,
  keepOpenOnClick = false,
}: CommandPopoverProps) => {
  const panelId = useId();
  const triggerId = useId();
  const panelClassNames = classNames(styles.Panel, {
    [styles.alignEnd]: alignEnd,
  });

  const handleToggle = (event: ToggleEvent<HTMLDivElement>) => {
    if (event.newState === 'open') {
      event.currentTarget.querySelector<HTMLButtonElement>('button:enabled')?.focus();
    }
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (keepOpenOnClick || !(event.target instanceof Element)) {
      return;
    }

    const command = event.target.closest('button:enabled');
    const panel = event.currentTarget;

    if (command && panel.matches(':popover-open')) {
      panel.hidePopover();
    }
  };

  return (
    <>
      <button
        id={triggerId}
        className={styles.Trigger}
        type="button"
        popoverTarget={panelId}
      >
        {label}
      </button>

      <div
        id={panelId}
        className={panelClassNames}
        popover="auto"
        role="group"
        aria-labelledby={triggerId}
        onToggle={handleToggle}
        onClickCapture={handleClick}
      >
        {children}
      </div>
    </>
  );
};
