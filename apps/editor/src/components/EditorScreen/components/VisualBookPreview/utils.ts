import type { AuthoredVisualEffect, VisualEffectRegistration } from '@active-book/types';

import {
  compileVisualEffect,
  draftToVisual,
  visualNeedsAsset,
} from '@active-book/book-builder/visualEffects';

import type {
  PageEffectsContextValue,
} from '@components/EditorScreen/components/PageEffects/context/@types';

import type { EditableEffect } from '../PageEffects/context/drafts';
import type { useBackgroundStylePreviews } from '../PageEffects/context';

import { resolveBackgroundPreview } from './resolveBackgroundPreview';
import { resolveFramePreview } from './resolveFramePreview';

type VisualStyles = Pick<PageEffectsContextValue, 'frameItemPreviews' | 'frameStylePreviews'> & {
  backgroundStyles: ReturnType<typeof useBackgroundStylePreviews>;
};

type VisualPreviewOptions = VisualStyles & {
  effect: AuthoredVisualEffect;
  draft?: EditableEffect;
};

export const resolveVisualPreview = ({
  effect,
  draft,
  frameItemPreviews,
  frameStylePreviews,
  backgroundStyles,
}: VisualPreviewOptions): AuthoredVisualEffect => {
  if (draft?.type === 'frame') {
    const options = resolveFramePreview({
      effect: draft,
      previews: frameItemPreviews,
      stylePreviews: frameStylePreviews,
    });

    const draftValue = {
      ...draft,
      options,
    };

    return draftToVisual({
      draft: draftValue,
      pageIds: effect.pageIds,
      previous: effect,
    });
  }

  if (draft?.type === 'background') {
    const options = resolveBackgroundPreview({
      effect: draft,
      stylePreviews: backgroundStyles,
    });

    const draftValue = {
      ...draft,
      options,
    };

    return draftToVisual({
      draft: draftValue,
      pageIds: effect.pageIds,
      previous: effect,
    });
  }

  return effect;
};

export const compileIsolatedPreview = (
  effect: AuthoredVisualEffect,
  page: number,
): VisualEffectRegistration[] => {
  if (visualNeedsAsset(effect.options)) {
    return [];
  }

  // This lifetime binds the registration to the existing canvas position only.
  const preview = compileVisualEffect(effect, { type: 'page', page });

  return [preview];
};
