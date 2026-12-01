import type { ChangeEvent } from 'react';

import type { EffectFolder } from '@active-book/types';

import { Select } from '../../EffectControls';

import { compareByName, folderLabel } from '../utils';

type FolderSelectProps = {
  folders: EffectFolder[];
  folderId?: string;
  onChange: (id: string | undefined) => void;
};

export const FolderSelect = ({
  folders,
  folderId,
  onChange,
}: FolderSelectProps) => {
  const sorted = [...folders].sort((a, b) => {
    return compareByName('ascending', [a, b]);
  });

  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const value = e.currentTarget.value || undefined;

    onChange(value);
  };

  return (
    <label>
      <span>
        Папка эффекта
      </span>

      <Select value={folderId ?? ''} onChange={handleChange}>
        <option value="">
          Корень каталога
        </option>

        {sorted.map((folderCur) => {
          const label = folderLabel(folderCur, folders);

          return (
            <option key={folderCur.id} value={folderCur.id}>
              {label}
            </option>
          );
        })}
      </Select>
    </label>
  );
};
