import {
  type ChangeEvent,
  type SubmitEvent,
  useState,
} from 'react';

import type { EffectFolder } from '@active-book/types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import { Button, TextInput } from '../../EffectControls';

import { upsertFolder } from '../utils';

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

  const handleFormSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    const current = catalog.read();
    const trimmedName = name.trim();

    if (!current || !trimmedName) {
      return;
    }

    if (folder) {
      const theSameFolder = current.effectFolders.some(({ id }) => {
        return id === folder.id;
      });

      if (!theSameFolder) {
        setError('Папка больше недоступна');

        return;
      }
    }

    const id = folder?.id ?? crypto.randomUUID();
    const next = upsertFolder(current, { id, name: trimmedName });

    if (catalog.write(next, current.revision)) {
      onSaved(id, !folder);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setName(e.currentTarget.value);
  };

  const saveButtonDisabled = !name.trim();

  return (
    <form onSubmit={handleFormSubmit}>
      <label>
        <span>
          Название папки
        </span>

        <TextInput value={name} onChange={handleInputChange} />
      </label>

      {error && (
        <p role="alert">
          {error}
        </p>
      )}

      <Button type="submit" disabled={saveButtonDisabled}>
        Сохранить папку
      </Button>
    </form>
  );
};
