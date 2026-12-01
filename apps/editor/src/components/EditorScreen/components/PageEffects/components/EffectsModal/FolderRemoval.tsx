import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { EffectFolder } from '@active-book/types';

import type { CatalogAccess, CatalogData } from '@components/EditorScreen/book/effectCatalog';

import { Button } from '../EffectControls';

import { deleteFolder, folderMembers } from './catalogOperations';

type FolderRemovalProps = {
  catalog: CatalogAccess;
  folder: EffectFolder;
  onDone: () => void;
};

const signature = (data: CatalogData, folder: EffectFolder) => {
  const memberIds = folderMembers(data, folder.id).map(({ id }) => id).sort();

  return JSON.stringify([folder.name, memberIds]);
};

export const FolderRemoval = ({
  catalog,
  folder,
  onDone,
}: FolderRemovalProps) => {
  const [pending, setPending] = useState<{
    signature: string;
    withEffects: boolean
  } | null>(null);
  const [notice, setNotice] = useState('');

  const cancelRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (pending) {
      cancelRef.current?.focus();
    }
  }, [pending]);
  const count = folderMembers(catalog, folder.id).length;

  const select = (withEffects: boolean) => {
    const current = catalog.read();
    const latest = current?.effectFolders.find(({ id }) => id === folder.id);

    if (current && latest) {
      setNotice('');
      setPending({ withEffects, signature: signature(current, latest) });
    }
  };

  const confirm = () => {
    if (!pending) {
      return;
    }

    const current = catalog.read();
    const latest = current?.effectFolders.find(({ id }) => id === folder.id);

    if (!current || !latest) {
      onDone();

      return;
    }

    const latestSignature = signature(current, latest);

    if (latestSignature !== pending.signature) {
      setPending({ ...pending, signature: latestSignature });
      setNotice('Состав или название папки изменились. Подтвердите обновлённое действие');

      return;
    }

    const result = deleteFolder(current, { id: folder.id, withEffects: pending.withEffects });

    if (catalog.write(result, current.revision)) {
      setPending(null);
      onDone();
    }
  };

  let consequence = 'Эффекты сохранятся и переместятся в корень каталога';

  if (pending?.withEffects) {
    consequence = 'Эффекты папки будут удалены из произведения';
  }

  return (
    <div>
      <p>Папка "{folder.name}", эффектов: {count}. Учитываются и скрытые фильтрами эффекты</p>

      {!pending && (
        <>
          <Button type="button" onClick={() => select(false)}>Удалить только папку</Button>

          <Button type="button" variant="danger" onClick={() => select(true)}>
            Удалить папку вместе с эффектами
          </Button>
        </>
      )}

      {pending && (
        <>
          <p>{consequence}</p>
          {notice && <p role="status">{notice}</p>}
          <Button ref={cancelRef} type="button" onClick={() => setPending(null)}>Отмена</Button>

          <Button
            type="button"
            variant="danger"
            onClick={(event) => {
              if (event.detail < 2) {
                confirm();
              }
            }}
          >
            Подтвердить удаление папки
          </Button>
        </>
      )}
    </div>
  );
};
