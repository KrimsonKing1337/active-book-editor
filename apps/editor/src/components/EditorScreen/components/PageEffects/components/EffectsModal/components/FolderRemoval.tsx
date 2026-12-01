import {
  type MouseEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { EffectFolder } from '@active-book/types';

import type { CatalogAccess, CatalogData } from '@components/EditorScreen/book/effectCatalog';

import { Button } from '../../EffectControls';

import { deleteFolder, folderMembers } from '../utils';

type FolderRemovalProps = {
  catalog: CatalogAccess;
  folder: EffectFolder;
  onDone: () => void;
};

type FolderRemovalPending = {
  signature: string;
  withEffects: boolean;
};

const getRemovalSignature = (data: CatalogData, folder: EffectFolder) => {
  const members = folderMembers(data, folder.id);
  const memberIds = members.map(({ id }) => id);

  memberIds.sort();

  return JSON.stringify([folder.name, memberIds]);
};

export const FolderRemoval = ({
  catalog,
  folder,
  onDone,
}: FolderRemovalProps) => {
  const [pending, setPending] = useState<FolderRemovalPending | null>(null);
  const [notice, setNotice] = useState('');

  const cancelRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (pending) {
      cancelRef.current?.focus();
    }
  }, [pending]);

  const members = folderMembers(catalog, folder.id);

  const select = (withEffects: boolean) => {
    const current = catalog.read();

    const latest = current?.effectFolders.find(({ id }) => {
      return id === folder.id;
    });

    if (current && latest) {
      const sig = getRemovalSignature(current, latest);

      setNotice('');
      setPending({ withEffects, signature: sig });
    }
  };

  const confirm = () => {
    if (!pending) {
      return;
    }

    const current = catalog.read();

    const latest = current?.effectFolders.find(({ id }) => {
      return id === folder.id;
    });

    if (!current || !latest) {
      onDone();

      return;
    }

    const latestSignature = getRemovalSignature(current, latest);

    if (latestSignature !== pending.signature) {
      setPending({
        ...pending,
        signature: latestSignature,
      });

      setNotice('Состав или название папки изменились. Подтвердите обновлённое действие');

      return;
    }

    const deleteFolderOptions = {
      id: folder.id,
      withEffects: pending.withEffects,
    };

    const result = deleteFolder(current, deleteFolderOptions);

    if (catalog.write(result, current.revision)) {
      setPending(null);

      onDone();
    }
  };

  const handleDeleteFolder = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail < 2) {
      confirm();
    }
  };

  let consequence = 'Эффекты сохранятся и переместятся в корень каталога';

  if (pending?.withEffects) {
    consequence = 'Эффекты папки будут удалены из произведения';
  }

  const label = `Папка "${folder.name}", эффектов: ${members.length}.`;

  return (
    <div>
      <p>
        {label}
        Учитываются и скрытые фильтрами эффекты
      </p>

      {!pending && (
        <>
          <Button type="button" onClick={() => select(false)}>
            Удалить только папку
          </Button>

          <Button type="button" variant="danger" onClick={() => select(true)}>
            Удалить папку вместе с эффектами
          </Button>
        </>
      )}

      {pending && (
        <>
          <p>
            {consequence}
          </p>

          {notice && (
            <p role="status">
              {notice}
            </p>
          )}

          <Button
            ref={cancelRef}
            type="button"
            onClick={() => setPending(null)}
          >
            Отмена
          </Button>

          <Button
            type="button"
            variant="danger"
            onClick={handleDeleteFolder}
          >
            Подтвердить удаление папки
          </Button>
        </>
      )}
    </div>
  );
};
