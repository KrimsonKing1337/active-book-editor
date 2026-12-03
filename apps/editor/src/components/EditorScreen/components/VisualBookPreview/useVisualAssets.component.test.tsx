import { renderHook } from '@testing-library/react';

import {
  expect,
  test,
  vi,
} from 'vitest';

import type { AuthoredVisualEffect } from '@active-book/types';

import { compileVisualEffect } from '@active-book/book-builder/visualEffects';

import { useVisualAssets } from './useVisualAssets';

vi.mock('@project/assets', () => ({
  useProjectAssetUrls: () => ({
    urls: new Map([['assets/image.png', 'blob:preview']]),
    errors: new Map(),
  }),
}));

test('projects source strings without coercing opaque custom parameter objects', () => {
  const effect: AuthoredVisualEffect = {
    id: crypto.randomUUID(),
    kind: 'visual',
    name: 'Custom renderer',
    pageIds: [],
    options: {
      definitionId: 'custom.frame/@fixture/visual/widget',
      params: {
        native: { toString: 'renderer-owned', valueOf: 12 },
        image: { src: 'assets/image.png' },
      },
      placement: { region: 'storyViewport' },
      depth: { plane: 'aboveNarrative' },
    },
  };
  const registration = compileVisualEffect(effect, { type: 'page', page: 1 });
  const { result } = renderHook(() => useVisualAssets([registration]));

  expect(result.current.registrations[0].effect.params).toMatchObject({
    native: { toString: 'renderer-owned', valueOf: 12 },
    image: { src: 'blob:preview' },
  });
  expect(effect.options.params.image).toEqual({ src: 'assets/image.png' });
});
