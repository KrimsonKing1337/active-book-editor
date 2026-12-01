import type { AuthoredEffect } from '@active-book/types';

import { backgroundDefinitionId, frameDefinitionId } from '@active-book/book-builder/visualEffects';

export const duplicateAuthoredEffect = (source: AuthoredEffect): AuthoredEffect => {
  const copy = structuredClone({
    ...source,
    id: crypto.randomUUID(),
    name: `${source.name} (копия)`,
  });

  if (copy.kind !== 'visual') {
    return copy;
  }

  const { definitionId, params } = copy.options;
  const { kind } = params;

  if (typeof kind !== 'string') {
    return copy;
  }

  const isMedia = kind === 'image' || kind === 'video';
  const isFrameItem = kind === 'shadow' || kind === 'text';
  const hasBackgroundItem = definitionId === backgroundDefinitionId && isMedia;
  const hasFrameItem = definitionId === frameDefinitionId && isFrameItem;

  if (!hasBackgroundItem && !hasFrameItem) {
    return copy;
  }

  const item = params[kind];

  if (!item || typeof item !== 'object') {
    return copy;
  }

  if (Array.isArray(item)) {
    return copy;
  }

  if (Object.hasOwn(item, 'id')) {
    Object.assign(item, {
      id: crypto.randomUUID(),
    });
  }

  return copy;
};
