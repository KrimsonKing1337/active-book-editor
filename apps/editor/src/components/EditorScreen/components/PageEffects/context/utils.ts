import type {
  BackgroundEffectDraft,
  EditorEffectDraft,
  FrameEffectDraft,
} from '../@types';

import type {
  BackgroundPreviewKeyParams,
  BackgroundStylePreviews,
  FrameStylePreviewKeyParams,
  FrameStylePreviews,
} from './@types';

type ApplyPendingStylePreviewsParams = {
  effects: EditorEffectDraft[];
  backgroundPreviews: BackgroundStylePreviews;
  framePreviews: FrameStylePreviews;
};

export const getFramePreviewKey = (effectId: string, itemId: string): string => {
  return JSON.stringify([effectId, itemId]);
};

export const getFrameStylePreviewKey = ({
  effectId,
  kind,
  itemId,
}: FrameStylePreviewKeyParams): string => {
  return JSON.stringify([
    effectId,
    kind,
    itemId,
  ]);
};

export const getBackgroundPreviewKey = ({
  effectId,
  layer,
  mediaId = null,
}: BackgroundPreviewKeyParams): string => {
  return JSON.stringify([
    effectId,
    layer,
    mediaId,
  ]);
};

const applyFrameStylePreviews = (
  effect: FrameEffectDraft,
  previews: FrameStylePreviews,
): FrameEffectDraft => {
  const { shadow, text } = effect.options;

  const shadowKey = shadow && getFrameStylePreviewKey({
    effectId: effect.id,
    kind: 'shadow',
    itemId: shadow.id,
  });

  const textKey = text && getFrameStylePreviewKey({
    effectId: effect.id,
    kind: 'text',
    itemId: text.id,
  });

  const componentKey = getFrameStylePreviewKey({
    effectId: effect.id,
    kind: 'component',
    itemId: effect.id,
  });

  let shadowStyle = undefined;

  if (shadowKey) {
    shadowStyle = previews[shadowKey];
  }
  let textStyle = undefined;

  if (textKey) {
    textStyle = previews[textKey];
  }
  const componentStyle = previews[componentKey];

  if (!shadowStyle && !textStyle && !componentStyle) {
    return effect;
  }

  let updatedShadow = shadow;
  let updatedText = text;

  if (shadowStyle && shadow) {
    updatedShadow = {
      ...shadow,
      style: shadowStyle,
    };
  }

  if (textStyle && text) {
    updatedText = {
      ...text,
      style: textStyle,
    };
  }
  const updatedStyle = componentStyle ?? effect.options.style;

  const options = {
    ...effect.options,
    shadow: updatedShadow,
    text: updatedText,
    style: updatedStyle,
  };

  return {
    ...effect,
    options,
  };
};

const applyBackgroundStylePreviews = (
  effect: BackgroundEffectDraft,
  previews: BackgroundStylePreviews,
): BackgroundEffectDraft => {
  const {
    image,
    video,
    shadow,
  } = effect.options;

  const backgroundKey = getBackgroundPreviewKey({
    effectId: effect.id,
    layer: 'background',
  });

  const imageKey = image && getBackgroundPreviewKey({
    effectId: effect.id,
    layer: 'image',
    mediaId: image.id,
  });

  const videoKey = video && getBackgroundPreviewKey({
    effectId: effect.id,
    layer: 'video',
    mediaId: video.id,
  });

  const shadowKey = getBackgroundPreviewKey({
    effectId: effect.id,
    layer: 'shadow',
  });

  const backgroundStyle = previews[backgroundKey];
  let imageStyle = undefined;

  if (imageKey) {
    imageStyle = previews[imageKey];
  }
  let videoStyle = undefined;

  if (videoKey) {
    videoStyle = previews[videoKey];
  }
  const shadowStyle = previews[shadowKey];

  if (!backgroundStyle
    && !imageStyle
    && !videoStyle
    && !shadowStyle) {
    return effect;
  }

  const updatedStyle = backgroundStyle ?? effect.options.style;

  let updatedImage = image;
  let updatedVideo = video;
  let updatedShadow = shadow;

  if (imageStyle && image) {
    updatedImage = {
      ...image,
      style: imageStyle,
    };
  }

  if (videoStyle && video) {
    updatedVideo = {
      ...video,
      style: videoStyle,
    };
  }

  if (shadowStyle && shadow) {
    updatedShadow = {
      ...shadow,
      style: shadowStyle,
    };
  }

  const options = {
    ...effect.options,

    style: updatedStyle,
    image: updatedImage,
    video: updatedVideo,
    shadow: updatedShadow,
  };

  return {
    ...effect,
    options,
  };
};

export const applyPendingStylePreviews = ({
  effects,
  backgroundPreviews,
  framePreviews,
}: ApplyPendingStylePreviewsParams): EditorEffectDraft[] => {
  return effects.map((effectCur) => {
    if (effectCur.type === 'frame') {
      return applyFrameStylePreviews(effectCur, framePreviews);
    }

    if (effectCur.type === 'background') {
      return applyBackgroundStylePreviews(effectCur, backgroundPreviews);
    }

    return effectCur;
  });
};
