import type { AuthoredVisualEffect, VisualEffectRegistration } from '@active-book/types';

import {
  compileVisualEffect,
  draftToVisual,
  visualNeedsAsset,
} from '@active-book/book-builder/visualEffects';

import type { EditableEffect } from '../PageEffects/context/drafts';
import type { usePageEffects, useBackgroundStylePreviews } from '../PageEffects/context';

import { resolveBackgroundPreview } from './resolveBackgroundPreview';
import { resolveFramePreview } from './resolveFramePreview';

type VisualStyles = Pick<
  ReturnType<typeof usePageEffects>,
  'frameItemPreviews' | 'frameStylePreviews'
> & {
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

    return draftToVisual({
      draft: { ...draft, options },
      pageIds: effect.pageIds,
      previous: effect,
    });
  }

  if (draft?.type === 'background') {
    const options = resolveBackgroundPreview({ effect: draft, stylePreviews: backgroundStyles });

    return draftToVisual({
      draft: { ...draft, options },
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
  return [compileVisualEffect(effect, { type: 'page', page })];
};
