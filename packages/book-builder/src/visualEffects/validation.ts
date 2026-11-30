import type {
  AuthoredVisualOptions,
  JsonObject,
  VisualLength,
} from '@active-book/types';

import { copyVisualData } from '@active-book/core/controllers/visualEffects/utils';

import { backgroundEffectKinds, frameEffectKinds } from '../effects';
import { isRecord } from '../effects/utils';

import {
  FRAME_SIDES,
  VISUAL_ANCHORS,
  VISUAL_PLANES,
  VISUAL_REGIONS,
  TEXT_SIDES,
} from './constants';

import { getVisualCategory, getVisualComponentId } from './definitions';

const regions = new Set<string>(VISUAL_REGIONS);
const anchors = new Set<string>(VISUAL_ANCHORS);
const sides = new Set<string>(FRAME_SIDES);
const planes = new Set<string>(VISUAL_PLANES);

const backgroundKinds = new Set<string>(backgroundEffectKinds);
const frameKinds = new Set<string>(frameEffectKinds);

const isAllowedString = (value: unknown, allowed: ReadonlySet<string>): boolean => {
  if (typeof value !== 'string') {
    return false;
  }

  return allowed.has(value);
};

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value);
};

const isValidLength = (value: unknown): value is VisualLength => {
  if (!isRecord(value)) {
    return false;
  }

  const isValidNumber = isFiniteNumber(value.value);
  const isValidUnit = value.unit === 'px' || value.unit === '%';

  return isValidNumber && isValidUnit;
};

const isNonnegativeLength = (value: unknown): boolean => {
  if (!isValidLength(value)) {
    return false;
  }

  return value.value >= 0;
};

const isValidFrameWidth = (value: unknown): boolean => {
  if (isNonnegativeLength(value)) {
    return true;
  }

  if (!isRecord(value)) {
    return false;
  }

  const keys = Object.keys(value);

  if (keys.length !== FRAME_SIDES.length) {
    return false;
  }

  const hasOnlySides = keys.every((key) => sides.has(key));

  if (!hasOnlySides) {
    return false;
  }

  return FRAME_SIDES.every((side) => isNonnegativeLength(value[side]));
};

const isValidPoint = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  const hasValidX = isValidLength(value.x);
  const hasValidY = isValidLength(value.y);

  return hasValidX && hasValidY;
};

const isValidSize = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  const hasValidWidth = isNonnegativeLength(value.width);
  const hasValidHeight = isNonnegativeLength(value.height);

  return hasValidWidth && hasValidHeight;
};

const isValidPlacement = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  const {
    region,
    anchor,
    origin,
    offset,
    size,
    scale,
    rotate,
  } = value;

  if ('coordinates' in value) {
    return false;
  }

  if (!isAllowedString(region, regions)) {
    return false;
  }

  if (anchor !== undefined && !isAllowedString(anchor, anchors)) {
    return false;
  }

  if (origin !== undefined && !isAllowedString(origin, anchors)) {
    return false;
  }

  if (offset !== undefined && !isValidPoint(offset)) {
    return false;
  }

  if (size !== undefined && !isValidSize(size)) {
    return false;
  }

  if (scale !== undefined && !isFiniteNumber(scale)) {
    return false;
  }

  if (rotate !== undefined && !isFiniteNumber(rotate)) {
    return false;
  }

  return true;
};

const isValidMask = (value: unknown): boolean => {
  if (value === undefined) {
    return true;
  }

  if (!isRecord(value)) {
    return false;
  }

  if (value.type === 'circle') {
    const hasValidCenter = isValidPoint(value.center);
    const hasValidRadius = isNonnegativeLength(value.radius);

    return hasValidCenter && hasValidRadius;
  }

  if (value.type !== 'polygon') {
    return false;
  }

  if (!Array.isArray(value.points)) {
    return false;
  }

  const hasEnoughPoints = value.points.length >= 3;
  const hasValidPoints = value.points.every(isValidPoint);

  return hasEnoughPoints && hasValidPoints;
};

const isValidVisibility = (value: unknown): boolean => {
  if (value === undefined) {
    return true;
  }

  if (!isRecord(value)) {
    return false;
  }

  if ('region' in value) {
    return false;
  }

  if (!isValidMask(value.mask)) {
    return false;
  }

  if (value.frameWidth !== undefined && !isValidFrameWidth(value.frameWidth)) {
    return false;
  }

  if (value.sides === undefined) {
    return true;
  }

  if (!Array.isArray(value.sides)) {
    return false;
  }

  return value.sides.every((side) => isAllowedString(side, sides));
};

const isValidDepth = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  const hasValidPlane = isAllowedString(value.plane, planes);

  if (!hasValidPlane) {
    return false;
  }

  if (value.order === undefined) {
    return true;
  }

  return typeof value.order === 'number' && Number.isInteger(value.order);
};

const isValidEffectKind = (definitionId: string, kind: unknown): boolean => {
  const category = getVisualCategory(definitionId);

  if (definitionId.startsWith('custom.')) {
    return true;
  }

  let allowedKinds = frameKinds;

  if (category === 'background') {
    allowedKinds = backgroundKinds;
  }

  return isAllowedString(kind, allowedKinds);
};

const isValidAutoPlay = (value: unknown): boolean => {
  if (value === undefined || value === 'never') {
    return true;
  }

  return value === 'onRangeEnter' || value === 'onPageEnter';
};

const assertBuiltinItems = (params: Record<string, unknown>, address: string) => {
  const { kind } = params;

  if (kind !== 'image' && kind !== 'video' && kind !== 'shadow' && kind !== 'text') {
    return;
  }

  const item = params[kind];
  const field = `${address}.params.${kind}`;

  if ((kind === 'image' || kind === 'video') && item === undefined) {
    return;
  }

  if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim()) {
    throw new Error(`${field}.id: expected a nonempty internal item ID`);
  }

  if (kind === 'text') {
    for (const sideCur of TEXT_SIDES) {
      if (typeof item[sideCur] !== 'string') {
        throw new Error(`${field}.${sideCur}: expected text`);
      }
    }
  }
};

export function assertVisualOptions(value: unknown, address: string): asserts value is AuthoredVisualOptions {
  if (!isRecord(value)) {
    throw new Error(`${address}: expected visual options`);
  }

  const fields = new Set([
    'definitionId',
    'autoPlay',
    'params',
    'placement',
    'visibility',
    'depth',
  ]);

  for (const keyCur of Object.keys(value)) {
    if (!fields.has(keyCur)) {
      throw new Error(`${address}.${keyCur}: unknown visual field`);
    }
  }

  const {
    definitionId,
    autoPlay,
    params,
    placement,
    visibility,
    depth,
  } = value;

  if (typeof definitionId !== 'string') {
    throw new Error(`${address}.definitionId: expected a definition ID`);
  }

  try {
    getVisualCategory(definitionId);
  } catch (cause) {
    throw new Error(`${address}.definitionId: unknown definition "${definitionId}"`, { cause });
  }

  const paramsError = `${address}.params: invalid parameters for "${definitionId}"`;

  if (!isRecord(params)) {
    throw new Error(paramsError);
  }

  if (!isValidEffectKind(definitionId, params.kind)) {
    throw new Error(paramsError);
  }

  if (definitionId.startsWith('custom.')) {
    const component = getVisualComponentId(definitionId);
    const separator = component?.lastIndexOf('/') ?? -1;

    if (!component || separator < 1 || separator === component.length - 1) {
      throw new Error(`${address}.definitionId: expected a custom package and component name`);
    }
  } else if (definitionId === 'builtin.frame' || params.kind !== 'shadow') {
    assertBuiltinItems(params, address);
  }

  if (!isValidAutoPlay(autoPlay)) {
    throw new Error(`${address}.autoPlay: invalid playback mode`);
  }

  if (!isValidPlacement(placement)) {
    throw new Error(`${address}.placement: invalid visual placement`);
  }

  if (!isValidVisibility(visibility)) {
    throw new Error(`${address}.visibility: invalid visual visibility`);
  }

  if (!isValidDepth(depth)) {
    throw new Error(`${address}.depth: invalid visual depth`);
  }

  const isBackgroundVideo = definitionId === 'builtin.background' && params.kind === 'video';

  if (isBackgroundVideo && isRecord(params.video)) {
    if (Object.hasOwn(params.video, 'autoPlay')) {
      throw new Error(`${address}.params.video.autoPlay: use options.autoPlay`);
    }
  }

  try {
    copyVisualData(params as JsonObject);
  } catch (cause) {
    throw new Error(`${address}.params: expected serializable JSON`, { cause });
  }
}
