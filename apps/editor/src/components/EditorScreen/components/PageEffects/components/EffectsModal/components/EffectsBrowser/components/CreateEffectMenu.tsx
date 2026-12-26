import { CommandPopover } from '@components/EditorScreen/components/CommandPopover/CommandPopover';

import { EFFECT_CATEGORIES } from '../../../constants';

import type { EffectsBrowserProps } from '../@types';

type Folder = {
  id: string;
  label: string;
};

type CreateEffectMenuProps = {
  folder?: Folder;
  onOpenView: EffectsBrowserProps['onOpenView'];
};

export const CreateEffectMenu = ({ folder, onOpenView }: CreateEffectMenuProps) => {
  let label = '+ Эффект в корне';
  let accessibleLabel = 'Создать эффект в корне';

  if (folder) {
    label = '+ Эффект';
    accessibleLabel = `Создать эффект в папке ${folder.label}`;
  }

  return (
    <CommandPopover label={label} accessibleLabel={accessibleLabel}>
      {EFFECT_CATEGORIES.map(({ value, label }) => {
        const handleCreateEffect = () => {
          onOpenView({
            kind: 'createEffect',
            category: value,
            folderId: folder?.id,
          });
        };

        return (
          <button key={value} type="button" onClick={handleCreateEffect}>
            {label}
          </button>
        );
      })}
    </CommandPopover>
  );
};
