import type { PropsWithChildren, ReactNode } from 'react';

import type { VisualEffectDefinition } from '@active-book/types';

import type { Config } from '@active-book/core/@types';

import { AppWrapper } from '@active-book/core/components';

import {
  compileVisualEffects,
  draftToVisual,
  getVisualCategory,
} from '@active-book/book-builder/visualEffects';

import type { BookDocument } from '@active-book/book-builder/book';

import { useBackgroundStylePreviews, usePageEffects } from '../PageEffects/context';

import { resolveFramePreview } from './resolveFramePreview';
import { resolveBackgroundPreview } from './resolveBackgroundPreview';

import { useVisualAssets } from './useVisualAssets';

type VisualBookPreviewProps = PropsWithChildren & {
  book: BookDocument;
  pageId: string;
  session: number;
  config: Config;
  definitions: VisualEffectDefinition[];
  showBackgrounds: boolean;
  showFrameEffects: boolean;
  editorTools: ReactNode;
};

export const VisualBookPreview = ({
  book,
  pageId,
  session,
  config,
  definitions,
  showBackgrounds,
  showFrameEffects,
  editorTools,
  children,
}: VisualBookPreviewProps) => {
  const {
    effects,
    frameItemPreviews,
    frameStylePreviews,
    activeEffectId,
  } = usePageEffects();

  const backgroundStyles = useBackgroundStylePreviews();

  const visualDrafts = effects.map((effectCur) => {
    return [effectCur.id, effectCur] as const;
  });

  const visualDraftsMap = new Map(visualDrafts);

  const previewEffects = book.effects.map((effectCur) => {
    if (effectCur.kind !== 'visual') {
      return effectCur;
    }

    const draft = visualDraftsMap.get(effectCur.id);

    if (draft?.type === 'frame') {
      const options = resolveFramePreview({
        effect: draft,
        previews: frameItemPreviews,
        stylePreviews: frameStylePreviews,
      });

      return draftToVisual({
        draft: {
          ...draft,
          options,
        },
        pageIds: effectCur.pageIds,
        previous: effectCur,
      });
    }

    if (draft?.type === 'background') {
      const options = resolveBackgroundPreview({
        effect: draft,
        stylePreviews: backgroundStyles,
      });

      return draftToVisual({
        draft: {
          ...draft,
          options,
        },
        pageIds: effectCur.pageIds,
        previous: effectCur,
      });
    }

    return effectCur;
  });

  const previewBook = {
    ...book,
    effects: previewEffects,
  };

  const compiledVisualEffects = compileVisualEffects(previewBook);
  const registrations = useVisualAssets(compiledVisualEffects);

  const hiddenRegistrations = registrations.filter((registrationCur) => {
    const category = getVisualCategory(registrationCur.effect.definitionId);

    if (category === 'background') {
      return !showBackgrounds;
    }

    return !showFrameEffects;
  });

  const hidden = hiddenRegistrations.map((registrationCur) => {
    return registrationCur.effect.id;
  });

  const storyPages = book.pages.map((pageCur) => {
    const content = pageCur.id === pageId ? children : null;

    return {
      id: pageCur.id,
      content,
    };
  });

  return (
    <AppWrapper
      bookKey={session}
      initialPageId={pageId}
      storyPages={storyPages}
      config={config}
      tableOfContents={[]}
      registrations={registrations}
      definitions={definitions}
      hiddenVisualEffects={hidden}
      selectedVisualEffectId={activeEffectId}
      editorTools={editorTools}
    />
  );
};
