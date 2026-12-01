import {
  type ChangeEvent,
  type MouseEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { EffectFolder } from '@active-book/types';

import type { CatalogAccess } from '@components/EditorScreen/book/effectCatalog';

import type { ScopeMode } from '../@types';

import { Button, Select } from '../../EffectControls';
import { ScopeRangeInput } from './ScopeRangeInput';

import { useScopeInput } from '../hooks';
import { formatScope, prepareFolderScope } from '../utils';

type FolderScopeProps = {
  catalog: CatalogAccess;
  folder: EffectFolder;
  pageIds: string[];
  onDone: () => void;
};

export const FolderScope = ({
  catalog,
  folder,
  pageIds,
  onDone,
}: FolderScopeProps) => {
  const [mode, setMode] = useState<ScopeMode>('append');
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const cancelRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (pending) {
      cancelRef.current?.focus();
    }
  }, [pending]);

  const scope = useScopeInput(pageIds);
  const selectedIds = scope.read(pageIds);
  const folderId = folder.id;

  const preview = selectedIds && prepareFolderScope(
    {
      effects: catalog.effects,
      effectFolders: catalog.effectFolders,
      revision: 0,
      pageIds,
    },
    {
      folderId,
      pageIds: selectedIds,
      mode,
    },
  );

  const apply = () => {
    const current = catalog.read();

    if (!current) {
      onDone();

      return;
    }

    const latestIds = scope.read(current.pageIds);

    if (!latestIds) {
      setPending(null);
      setNotice('Проверьте номера страниц перед применением');

      return;
    }

    const proposal = prepareFolderScope(current, {
      folderId,
      pageIds: latestIds,
      mode,
    });

    if (!proposal) {
      onDone();

      return;
    }

    if (!proposal.changed) {
      setPending(null);
      setNotice('Области действия уже соответствуют выбранному действию');

      return;
    }

    const requiresConfirmation = mode === 'replace' && pending !== proposal.signature;

    if (requiresConfirmation) {
      if (pending) {
        setNotice('Состав папки или назначения изменились. Проверьте обновлённые данные');
      } else {
        setNotice('');
      }

      setPending(proposal.signature);

      return;
    }

    const catalogWritten = catalog.write(proposal.data, proposal.revision);

    if (catalogWritten) {
      setPending(null);

      onDone();
    }
  };

  const input = {
    ...scope,
    change: (value: string) => {
      scope.change(value);

      setPending(null);
      setNotice('');
    },
    reset: () => {
      scope.reset();

      setPending(null);
      setNotice('');
    },
  };

  let action = 'Применить к папке';

  if (pending) {
    action = 'Подтвердить замену назначений';
  }

  let selectedPagesLabel = 'Без страниц';

  if (selectedIds?.length) {
    selectedPagesLabel = formatScope(pageIds, selectedIds);
  }

  const actionButtonDisabled = scope.invalid || scope.stale;

  const handleSelectScopeModeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const nextMode = e.currentTarget.value;

    if (nextMode !== 'append' && nextMode !== 'replace') {
      return;
    }

    setMode(nextMode);
    setPending(null);
    setNotice('');
  };

  const handleActionButtonClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail < 2) {
      apply();
    }
  };

  return (
    <div>
      <p>
        Папка "{folder.name}".
        Действие охватывает все эффекты папки, включая скрытые фильтрами
      </p>

      <ScopeRangeInput scope={input} />

      <label>
        <span>
          Способ назначения
        </span>

        <Select value={mode} onChange={handleSelectScopeModeChange}>
          <option value="append">
            Дополнить
          </option>

          <option value="replace">
            Заменить
          </option>
        </Select>
      </label>

      {preview && (
        <p>
          Эффектов в папке: {preview.count}.
          Изменятся назначения: {preview.changed}.
          Выбранные страницы — {selectedPagesLabel}
        </p>
      )}

      {mode === 'replace' && (
        <p>
          Прежние назначения будут заменены выбранными страницами
        </p>
      )}

      {mode === 'replace' && selectedIds?.length === 0 && (
        <p>
          Эффекты сохранятся в произведении без назначенных страниц
        </p>
      )}

      {notice && (
        <p role="status">
          {notice}
        </p>
      )}

      {pending && (
        <Button
          ref={cancelRef}
          type="button"
          onClick={() => setPending(null)}
        >
          Отмена замены
        </Button>
      )}

      <Button
        type="button"
        disabled={actionButtonDisabled}
        onClick={handleActionButtonClick}
      >
        {action}
      </Button>
    </div>
  );
};
