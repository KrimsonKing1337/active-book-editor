import { useState } from 'react';

import type { EffectFolder } from '@active-book/types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import { Button, TextInput } from '../EffectControls';

import { upsertFolder } from './catalogOperations';

type FolderNameProps = {
  catalog: CatalogAccess;
  folder?: EffectFolder;
  onSaved: (id: string, created: boolean) => void;
};

export const FolderName = ({
  catalog,
  folder,
  onSaved,
}: FolderNameProps) => {
  const [name, setName] = useState(folder?.name ?? '');
  const [error, setError] = useState('');

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        const current = catalog.read();
        const trimmed = name.trim();

        if (!current || !trimmed) {
          return;
        }

        if (folder && !current.effectFolders.some(({ id }) => id === folder.id)) {
          setError('Папка больше недоступна');

          return;
        }

        const id = folder?.id ?? crypto.randomUUID();
        const next = upsertFolder(current, { id, name: trimmed });

        if (catalog.write(next, current.revision)) {
          onSaved(id, !folder);
        }
      }}
    >
      <label>
        Название папки
        <TextInput value={name} onChange={(event) => setName(event.currentTarget.value)} />
      </label>

      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={!name.trim()}>Сохранить папку</Button>
    </form>
  );
};
