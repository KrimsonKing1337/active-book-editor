import type { ReactNode } from 'react';

import { CommandPopover } from '@components/EditorScreen/components/CommandPopover/CommandPopover';

import type { EffectsBrowserProps } from '../@types';

import { CreateEffectMenu } from './CreateEffectMenu';

import styles from '../EffectsBrowser.module.scss';

type EffectFolderRowProps = {
  id: string;
  label: string;
  isExpanded: boolean;
  children: ReactNode;

  onToggle: () => void;
  onOpenView: EffectsBrowserProps['onOpenView'];
};

export const EffectFolderRow = ({
  id,
  label,
  isExpanded,
  children,

  onToggle,
  onOpenView,
}: EffectFolderRowProps) => (
  <li className={styles.Folder}>
    <div className={styles.FolderHeader}>
      <button
        className={styles.FolderName}
        type="button"
        aria-expanded={isExpanded}
        onClick={onToggle}
      >
        {label}
      </button>

      <div className={styles.FolderActions}>
        <CreateEffectMenu folder={{ id, label }} onOpenView={onOpenView} />

        <CommandPopover label="Действия" accessibleLabel={`Действия папки ${label}`} alignEnd={true}>
          <button type="button" onClick={() => onOpenView({ kind: 'folderName', folderId: id })}>
            Переименовать
          </button>

          <button type="button" onClick={() => onOpenView({ kind: 'folderScope', folderId: id })}>
            Назначить страницы
          </button>

          <button type="button" onClick={() => onOpenView({ kind: 'folderRemoval', folderId: id })}>
            Удалить папку
          </button>
        </CommandPopover>
      </div>
    </div>

    {isExpanded && (
      <ul className={styles.FolderBody}>
        {children}
      </ul>
    )}
  </li>
);
