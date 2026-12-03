import { CommandPopover } from '@components/EditorScreen/components/CommandPopover/CommandPopover';

import { EFFECT_CATEGORIES } from '../../constants';

import type { EffectsBrowserProps } from './@types';

type CreateEffectMenuProps = {
  folder?: {
    id: string;
    label: string;
  };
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
      {EFFECT_CATEGORIES.map(({ value, label: categoryLabel }) => (
        <button
          key={value}
          type="button"
          onClick={() => onOpenView({
            kind: 'createEffect',
            category: value,
            folderId: folder?.id,
          })}
        >
          {categoryLabel}
        </button>
      ))}
    </CommandPopover>
  );
};
