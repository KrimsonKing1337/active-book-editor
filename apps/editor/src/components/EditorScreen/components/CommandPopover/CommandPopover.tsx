import {
  type MouseEvent,
  type ReactNode,
  type ToggleEvent,

  useId,
  useRef,
} from 'react';

import classNames from 'classnames';

import { focusIfAvailable } from '../../utils/focus';

import styles from './CommandPopover.module.scss';

type CommandPopoverProps = {
  label: string;
  accessibleLabel?: string;
  children: ReactNode;
  alignEnd?: boolean;
  keepOpenOnClick?: boolean;
};

export const CommandPopover = ({
  label,
  accessibleLabel,
  children,
  alignEnd = false,
  keepOpenOnClick = false,
}: CommandPopoverProps) => {
  const panelId = useId();
  const triggerId = useId();

  const triggerRef = useRef<HTMLButtonElement>(null);

  const panelClassNames = classNames(styles.Panel, {
    [styles.alignEnd]: alignEnd,
  });

  const handleToggle = (e: ToggleEvent<HTMLDivElement>) => {
    if (e.newState === 'open') {
      const target = e.currentTarget;
      const buttonElement = target.querySelector<HTMLButtonElement>('button:enabled');

      buttonElement?.focus();
    }
  };

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (keepOpenOnClick || !(e.target instanceof Element)) {
      return;
    }

    const command = e.target.closest('button:enabled');
    const panel = e.currentTarget;

    if (!command || !panel.matches(':popover-open')) {
      return;
    }

    const hadFocus = panel.contains(document.activeElement);

    panel.hidePopover();

    if (hadFocus && document.activeElement === document.body) {
      focusIfAvailable(triggerRef.current);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        className={styles.Trigger}
        type="button"
        aria-label={accessibleLabel}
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
