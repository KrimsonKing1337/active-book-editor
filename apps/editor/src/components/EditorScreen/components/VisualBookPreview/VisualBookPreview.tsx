import {
  type SyntheticEvent,
  useState,
} from 'react';

import type { VisualEffectRegistration } from '@active-book/types';

import { AppWrapper } from '@active-book/core/components';

import {
  compileVisualEffects,
  getVisualCategory,
  missingVisualDefinitions,
  visualNeedsAsset,
} from '@active-book/book-builder/visualEffects';

import { useBackgroundStylePreviews, usePageEffects } from '../PageEffects/context';

import type { VisualBookPreviewProps } from './@types';
import { PreviewRegistrations } from './components';
import { compileIsolatedPreview, resolveVisualPreview } from './utils';
import { useVisualAssets } from './useVisualAssets';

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
  const page = book.pages.findIndex(({ id }) => id === pageId) + 1;

  let compiled: VisualEffectRegistration[] = [];
  let assetIsMissing = false;

  if (isolatedEffect?.kind === 'visual') {
    const draft = allEffects.find(({ id }) => id === isolatedEffect?.id);
    const effect = resolveVisualPreview({
      effect: isolatedEffect,
      draft,
      ...styles,
    });

    assetIsMissing = visualNeedsAsset(effect.options);
    compiled = compileIsolatedPreview(effect, page);
  } else if (!isolatedEffect) {
    const visualDrafts = new Map(effects.map((effect) => [effect.id, effect]));
    const previewEffects = book.effects.map((effect) => {
      if (effect.kind !== 'visual') {
        return effect;
      }

      return resolveVisualPreview({
        effect,
        draft: visualDrafts.get(effect.id),
        ...styles,
      });
    });

    compiled = compileVisualEffects({ ...book, effects: previewEffects });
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
  }).map(({ effect }) => effect.id);

  let mediaKey = '';
  let message = '';

  if (isolatedPreview && isolatedEffect?.kind === 'visual') {
    mediaKey = JSON.stringify([
      isolatedPreview.number,
      registrations.map(({ effect }) => effect.params),
    ]);

    const missing = missingVisualDefinitions(compiled, definitions);

    if (assetIsMissing) {
      message = 'Ассет не выбран';
    } else if (missing.length) {
      message = `Не загружено определение эффекта: ${missing.join(', ')}`;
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

  return (
    <div className={previewStyles.PreviewContents} onErrorCapture={handleMediaError}>
      {message && <p className={previewStyles.PreviewNotice} role="status">{message}</p>}

      <AppWrapper
        bookKey={session}
        initialPageId={pageId}
        storyPages={storyPages}
        config={config}
        tableOfContents={[]}
        hiddenVisualEffects={hidden}
        selectedVisualEffectId={activeEffectId}
        editorTools={
          <>
            <PreviewRegistrations
              key={`registrations:${isolatedPreview?.number ?? 'page'}`}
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
