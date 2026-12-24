import styles from '../TextFormatting.module.scss';

const markTools = [
  {
    mark: 'bold',
    label: 'Полужирный',
    short: 'Ж',
    shortcut: 'Control+B Meta+B',
  },
  {
    mark: 'italic',
    label: 'Курсив',
    short: 'К',
    shortcut: 'Control+I Meta+I',
  },
  {
    mark: 'underline',
    label: 'Подчёркнутый',
    short: 'П',
    shortcut: 'Control+U Meta+U',
  },
  {
    mark: 'strike',
    label: 'Зачёркнутый',
    short: 'З',
    shortcut: 'Control+Shift+S Meta+Shift+S',
  },
] as const;

export type BasicMark = typeof markTools[number]['mark'];

type MarkButtonsProps = {
  pressed: Record<BasicMark, boolean | 'mixed'>;
  onToggle: (mark: BasicMark) => void;
};

export const MarkButtons = ({ pressed, onToggle }: MarkButtonsProps) => (
  <div className={styles.Marks} role="group" aria-label="Начертание">
    {markTools.map(({
      mark,
      label,
      short,
      shortcut,
    }) => (
      <button
        key={mark}
        type="button"
        data-mark={mark}
        aria-label={label}
        aria-keyshortcuts={shortcut}
        aria-pressed={pressed[mark]}
        title={label}
        onClick={() => onToggle(mark)}
      >
        {short}
      </button>
    ))}
  </div>
);
