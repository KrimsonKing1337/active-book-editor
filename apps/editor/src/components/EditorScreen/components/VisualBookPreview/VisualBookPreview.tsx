import { type SyntheticEvent, useState } from 'react';

import type { VisualEffectRegistration } from '@active-book/types';

import { AppWrapper } from '@active-book/core/components';

import { getBookTheme } from '@active-book/book-builder/book';

import {
  compileVisualEffects,
  getVisualCategory,
  missingVisualDefinitions,
  visualNeedsAsset,
} from '@active-book/book-builder/visualEffects';

import { useBackgroundStylePreviews, usePageEffects } from '../PageEffects/context';

import type { VisualBookPreviewProps } from './@types';

import { useVisualAssets } from './useVisualAssets';
import { PreviewRegistrations } from './components';
import { compileIsolatedPreview, resolveVisualPreview } from './utils';

import previewStyles from '../../EditorScreen.module.scss';

export const VisualBookPreview = ({
  book,
  pageId,
  session,
  config,
  definitions,
  showBackgrounds,
  showFrameEffects,
  editorTools,
  isolatedPreview,
  children,
}: VisualBookPreviewProps) => {
  const {
    effects,
    allEffects,
    frameItemPreviews,
    frameStylePreviews,
    activeEffectId,
  } = usePageEffects();

  const backgroundStyles = useBackgroundStylePreviews();

  const [failedMedia, setFailedMedia] = useState('');

  const isolatedEffect = isolatedPreview?.effect;

  const styles = {
    frameItemPreviews,
    frameStylePreviews,
    backgroundStyles,
  };

  const pageIndex = book.pages.findIndex(({ id }) => id === pageId);
  const page = pageIndex + 1;

  let compiled: VisualEffectRegistration[] = [];
  let assetIsMissing = false;

  if (isolatedEffect?.kind === 'visual') {
    const draft = allEffects.find(({ id }) => {
      return id === isolatedEffect?.id;
    });

    const effect = resolveVisualPreview({
      effect: isolatedEffect,
      draft,
      ...styles,
    });

    assetIsMissing = visualNeedsAsset(effect.options);
    compiled = compileIsolatedPreview(effect, page);
  } else if (!isolatedEffect) {
    const visualDrafts = new Map(effects.map((cur) => [cur.id, cur]));

    const previewEffects = book.effects.map((effectCur) => {
      if (effectCur.kind !== 'visual') {
        return effectCur;
      }

      const draft = visualDrafts.get(effectCur.id);

      return resolveVisualPreview({
        effect: effectCur,
        draft,
        ...styles,
      });
    });

    compiled = compileVisualEffects({
      ...book,
      effects: previewEffects,
    });
  }

  const { registrations, errors } = useVisualAssets(compiled);

  const hidden = registrations.filter(({ effect }) => {
    if (isolatedEffect) {
      return false;
    }

    const category = getVisualCategory(effect.definitionId);

    if (category === 'background') {
      return !showBackgrounds;
    }

    return !showFrameEffects;
  });

  const hiddenIds = hidden.map(({ effect }) => effect.id);

  let mediaKey = '';
  let message = '';

  if (isolatedPreview && isolatedEffect?.kind === 'visual') {
    const params = registrations.map(({ effect }) => {
      return effect.params;
    });

    mediaKey = JSON.stringify([
      isolatedPreview.number,
      params,
    ]);

    const missing = missingVisualDefinitions(compiled, definitions);
    const missingAsString = missing.join(', ');

    if (assetIsMissing) {
      message = 'Ассет не выбран';
    } else if (missing.length) {
      message = `Не загружено определение эффекта: ${missingAsString}`;
    } else if (errors.size) {
      message = [...errors.values()].join('\n');
    } else if (failedMedia === mediaKey) {
      message = 'Не удалось загрузить медиа эффекта';
    }
  }

  const handleMediaError = ({ target }: SyntheticEvent) => {
    if (!mediaKey || !(target instanceof Element) || !target.isConnected) {
      return;
    }

    const surface = target.closest('[data-effect-id]');

    if (surface?.getAttribute('data-effect-id') === isolatedEffect?.id) {
      setFailedMedia(mediaKey);
    }
  };

  const storyPages = book.pages.map((pageCur) => {
    let content = null;

    if (pageCur.id === pageId) {
      content = children;
    }

    return { id: pageCur.id, content };
  });

  const previewKey = isolatedPreview?.number ?? 'page';
  const previewTheme = book.appearance && getBookTheme(book.appearance);

  return (
    <div className={previewStyles.PreviewContents} onErrorCapture={handleMediaError}>
      {message && (
        <p className={previewStyles.PreviewNotice} role="status">
          {message}
        </p>
      )}

      <AppWrapper
        bookKey={session}
        initialPageId={pageId}
        storyPages={storyPages}
        config={config}
        previewTheme={previewTheme}
        tableOfContents={[]}
        hiddenVisualEffects={hiddenIds}
        selectedVisualEffectId={activeEffectId}
        editorTools={
          <>
            <PreviewRegistrations
              key={`registrations:${previewKey}`}
              pageCount={book.pages.length}
              registrations={registrations}
              definitions={definitions}
            />

            {editorTools}
          </>
        }
      />
    </div>
  );
};
