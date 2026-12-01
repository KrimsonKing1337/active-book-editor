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
  const sorted = [...folders].sort((a, b) => compareByName('ascending', [a, b]));

  return (
    <label>
      Папка эффекта
      <Select value={folderId ?? ''} onChange={(event) => onChange(event.currentTarget.value || undefined)}>
        <option value="">Корень каталога</option>

        {sorted.map((folder) => (
          <option key={folder.id} value={folder.id}>{folderLabel(folder, folders)}</option>
        ))}
      </Select>
    </label>
  );
};
