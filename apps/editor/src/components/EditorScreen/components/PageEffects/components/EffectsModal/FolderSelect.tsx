import type { EffectFolder } from '@active-book/types';

import { Select } from '../EffectControls';

import { compareByName } from './catalog';

type FolderSelectProps = {
  folders: EffectFolder[];
  folderId?: string;
  onChange: (id: string | undefined) => void;
};

export const folderLabel = (folder: EffectFolder, folders: EffectFolder[]) => {
  const duplicates = folders.some(({ id, name }) => id !== folder.id && name === folder.name);

  if (duplicates) {
    return `${folder.name} · ${folder.id}`;
  }

  return folder.name;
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
