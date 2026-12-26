import type { CSSProperties } from 'react';

import type { JsonObject } from '@active-book/types';

import type {
  BackgroundEffectMediaOptions,
  BackgroundEffectVideoOptions,
  BackgroundEffectShadowOptions,
} from '@active-book/core/hooks/effects/background';

import type { VisualLayout } from '../@types';

import { type FilterOperation, resolveStyle } from '../style';

export type BackgroundComponentReference = {
  package: string;
  name: string;
};

export type StyledBackgroundMedia = BackgroundEffectMediaOptions & {
  styleFilters?: FilterOperation[];
};

export type StyledBackgroundVideo = BackgroundEffectVideoOptions & {
  styleFilters?: FilterOperation[];
};

export type StyledBackgroundShadow = BackgroundEffectShadowOptions & {
  styleFilters?: FilterOperation[];
};

export const backgroundEffectKinds = [
  'background',
  'image',
  'video',
  'shadow',
  'component',
] as const;

export type BackgroundEffectKind = (typeof backgroundEffectKinds)[number];

export type BackgroundOptions = {
  custom?: JsonObject;
  componentKey?: string | number;
  style?: CSSProperties;
  styleFilters?: FilterOperation[];
  image?: StyledBackgroundMedia;
  video?: StyledBackgroundVideo;
  shadow?: StyledBackgroundShadow;
  component?: BackgroundComponentReference;
};

export type BackgroundEffect = VisualLayout & {
  id: string;
  type: 'background';
  kind: BackgroundEffectKind;
  name: string;
  options: BackgroundOptions;
};

type StyledLayer = {
  style?: CSSProperties;
  styleFilters?: FilterOperation[];
};

const resolveLayerStyle = <T extends StyledLayer>(layer: T) => {
  const {
    styleFilters,
    style,
    ...layerOptions
  } = layer;

  const resolvedStyle = resolveStyle(style, styleFilters);

  return {
    ...layerOptions,
    style: resolvedStyle,
  };
};

export const resolveBackgroundOptions = (options: BackgroundOptions) => {
  const {
    style,
    styleFilters,
    image,
    video,
    shadow,
    ...rest
  } = options;

  const resolvedStyle = resolveStyle(style, styleFilters);
  let resolvedImage = undefined;

  if (image) {
    resolvedImage = resolveLayerStyle(image);
  }
  let resolvedVideo = undefined;

  if (video) {
    resolvedVideo = resolveLayerStyle(video);
  }
  let resolvedShadow = undefined;

  if (shadow) {
    resolvedShadow = resolveLayerStyle(shadow);
  }

  return {
    ...rest,
    style: resolvedStyle,
    image: resolvedImage,
    video: resolvedVideo,
    shadow: resolvedShadow,
  };
};
