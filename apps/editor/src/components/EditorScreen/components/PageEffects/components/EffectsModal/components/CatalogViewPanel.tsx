import type { EffectFolder } from '@active-book/types';


import type { CatalogView, EffectsModalProps } from '../@types';

import { FolderName } from './FolderName';
import { FolderRemoval } from './FolderRemoval';
import { FolderScope } from './FolderScope';
import { Button } from '../../EffectControls';

import { getCategoryDefinition } from '../utils';

type CatalogViewPanelProps = {
  view: CatalogView;
  folder?: EffectFolder;
  catalog: EffectsModalProps['catalog'];
  onAddEffect: EffectsModalProps['onAddEffect'];
  pageIds: string[];
  onFolderSaved: (id: string, created: boolean) => void;
  onDone: () => void;
};

export const CatalogViewPanel = ({
  view,
  folder,
  catalog,
  onAddEffect,
  pageIds,
  onFolderSaved,
  onDone,
}: CatalogViewPanelProps) => {
  if (view.kind === 'createEffect') {
    const definition = getCategoryDefinition(view.category);

    return (
      <div>
        {folder && (
          <p>
            Папка "{folder.name}"
          </p>
        )}

        {definition.groups.map(({ value, addLabel }) => {
          const handleAddEffect = () => {
            const wasAdded = onAddEffect({
              category: view.category,
              kind: value,
              folderId: folder?.id,
            });

            if (wasAdded) {
              onDone();
            }
          };

          return (
            <Button
              key={value}
              type="button"
              onClick={handleAddEffect}
            >
              {addLabel}
            </Button>
          );
        })}
      </div>
    );
  }

  if (!folder) {
    return null;
  }

  if (view.kind === 'folderName') {
    return (
      <FolderName
        catalog={catalog}
        folder={folder}
        onSaved={onFolderSaved}
      />
    );
  }

  if (view.kind === 'folderScope') {
    return (
      <FolderScope
        catalog={catalog}
        folder={folder}
        pageIds={pageIds}
        onDone={onDone}
      />
    );
  }

  return (
    <FolderRemoval
      catalog={catalog}
      folder={folder}
      onDone={onDone}
    />
  );
};
