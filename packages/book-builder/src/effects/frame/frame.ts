import type { CSSProperties } from 'react';

import type { JsonObject } from '@active-book/types';

import type { FrameShadowItem, FrameTextItem } from '@active-book/core/hooks/effects/frame';

import type { BackgroundComponentReference } from '../background';
import type { FilterOperation } from '../style';
import type { VisualLayout } from '../@types';

import { resolveStyle } from '../style';
type StyleFilters = {
  styleFilters?: FilterOperation[];
};

export type StyledFrameShadow = FrameShadowItem & StyleFilters;
export type StyledFrameText = FrameTextItem & StyleFilters;

export const frameEffectKinds = [
  'shadow',
  'text',
  'component',
] as const;

export type FrameEffectKind = (typeof frameEffectKinds)[number];

export type FrameOptions = {
  custom?: JsonObject;
  componentKey?: string | number;
  style?: CSSProperties;
  styleFilters?: FilterOperation[];
  shadow?: StyledFrameShadow;
  text?: StyledFrameText;
  component?: BackgroundComponentReference;
};

export type FrameEffect = VisualLayout & {
  id: string;
  type: 'frame';
  kind: FrameEffectKind;
  name: string;
  options: FrameOptions;
};

type StyledItem = {
  style?: CSSProperties;
  styleFilters?: FilterOperation[];
};

const resolveItemStyle = <T extends StyledItem>(item: T) => {
  const {
    styleFilters,
    style,
    ...itemOptions
  } = item;

  const resolvedStyle = resolveStyle(style, styleFilters);

  return {
    ...itemOptions,
    style: resolvedStyle,
  };
};

export const resolveFrameOptions = (options: FrameOptions) => {
  const {
    shadow,
    text,
    style,
    styleFilters,
  } = options;

  const resolvedShadow = shadow ? resolveItemStyle(shadow) : undefined;
  const resolvedText = text ? resolveItemStyle(text) : undefined;
  const resolvedStyle = resolveStyle(style, styleFilters);

  return {
    shadow: resolvedShadow,
    text: resolvedText,
    style: resolvedStyle,
  };
};
