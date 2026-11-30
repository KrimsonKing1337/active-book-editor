import { isContentAssetPath } from '../content/media';
import { isRecord } from '../effects/utils';

export const isVisualMediaSource = (src: string, media: 'image' | 'video'): boolean => {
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

export const readVisualSource = (
  options: {
    definitionId: string;
    params: Record<string, unknown>
  },
  address: string,
): {
  media: 'image' | 'video';
  src: string
} | undefined => {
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
