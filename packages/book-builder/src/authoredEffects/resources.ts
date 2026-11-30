import { isContentAssetPath } from '../content';
import { isRecord } from '../effects/utils';

type Media = 'image' | 'video';

export const isVisualMediaSource = (src: string, media: Media): boolean => {
  if (src === '') {
    return true;
  }

  if (src.startsWith(`data:${media}/`)) {
    return /,./s.test(src);
  }

  if (!/^https?:\/\//i.test(src)) {
    return isContentAssetPath(src);
  }

  try {
    return Boolean(new URL(src).hostname);
  } catch {
    return false;
  }
};

export type ReadVisualSourceOptions = {
  definitionId: string;
  params: Record<string, unknown>
};

export type ReadVisualSourceReturns = {
  media: 'image' | 'video';
  src: string
};

export const readVisualSource = (
  options: ReadVisualSourceOptions,
  address: string,
): ReadVisualSourceReturns | undefined => {
  const { definitionId, params } = options;

  const media = params.kind;

  if (definitionId !== 'builtin.background' || (media !== 'image' && media !== 'video')) {
    return;
  }

  const item = params[media];
  const field = `${address}.params.${media}`;

  if (item === undefined) {
    return { media, src: '' };
  }

  if (!isRecord(item)) {
    throw new Error(`${field}: expected media options`);
  }

  let src = item.src;

  if (src === undefined) {
    src = '';
  }

  if (typeof src !== 'string') {
    throw new Error(`${field}.src: expected a string`);
  }

  if (!isVisualMediaSource(src, media)) {
    throw new Error(`${field}.src: expected an assets/ path, HTTP(S) URL or ${media} data URL`);
  }

  return { media, src };
};
