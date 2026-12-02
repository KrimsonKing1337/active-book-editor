import type { FrameEffectDraft } from '../PageEffects/@types';

import {
  type FrameItemPreviews,
  type FrameStylePreviews,
  getFramePreviewKey,
  getFrameStylePreviewKey,
} from '../PageEffects/context';

type ResolveFrameInstanceOptionsParams = {
  effect: FrameEffectDraft;
  previews: FrameItemPreviews;
  stylePreviews: FrameStylePreviews;
};

export const resolveFramePreview = ({
  effect,
  previews,
  stylePreviews,
}: ResolveFrameInstanceOptionsParams) => {
  const { shadow, text } = effect.options;

  let previewShadow;

  if (shadow) {
    const framePreviewKey = getFramePreviewKey(effect.id, shadow.id);
    const preview = previews[framePreviewKey];

    const styleKey = getFrameStylePreviewKey({
      effectId: effect.id,
      kind: 'shadow',
      itemId: shadow.id,
    });

    const style = stylePreviews[styleKey] ?? shadow.style;
    const hidden = preview?.hidden ?? shadow.hidden;
    const playState = preview?.playState ?? shadow.animation?.playState;

    const animation = {
      ...shadow.animation,
      playState,
    };

    previewShadow = {
      ...shadow,
      style,
      hidden,
      animation,
    };
  }

  let previewText;

  if (text) {
    const framePreviewKey = getFramePreviewKey(effect.id, text.id);
    const preview = previews[framePreviewKey];

    const styleKey = getFrameStylePreviewKey({
      effectId: effect.id,
      kind: 'text',
      itemId: text.id,
    });

    const style = stylePreviews[styleKey] ?? text.style;
    const hidden = preview?.hidden ?? text.hidden;
    const playState = preview?.playState ?? text.animation?.playState;

    const animation = {
      ...text.animation,
      playState,
    };

    previewText = {
      ...text,
      style,
      hidden,
      animation,
    };
  }

  const componentStyleKey = getFrameStylePreviewKey({
    effectId: effect.id,
    kind: 'component',
    itemId: effect.id,
  });

  const style = stylePreviews[componentStyleKey] ?? effect.options.style;

  return {
    ...effect.options,
    shadow: previewShadow,
    text: previewText,
    style,
  };
};
