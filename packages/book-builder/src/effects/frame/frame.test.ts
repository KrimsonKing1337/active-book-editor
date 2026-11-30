import assert from 'node:assert/strict';

import { test } from 'vitest';

import type { FrameSide } from '@active-book/core/hooks/effects/frame';

import { resolveFrameOptions } from './frame';

test('resolves custom frame layer styles on the wrapper', () => {
  const result = resolveFrameOptions({
    style: {
      zIndex: 7,
      opacity: 0.8,
    },
    styleFilters: [
      {
        id: 'blur-one',
        property: 'backdropFilter',
        function: 'blur',
        value: '3px',
      },
    ],
  });

  assert.equal(result.style.zIndex, 7);
  assert.equal(result.style.opacity, 0.8);
  assert.equal(result.style.backdropFilter, 'blur(3px)');
});

test('resolves filters on one frame effect at a time', () => {
  const shadow = {
    id: 'shadow',
    sides: ['top', 'bottom'] as FrameSide[],
    style: {
      color: '#ff0000',
      zIndex: 4,
    },
    styleFilters: [
      {
        id: 'blur',
        property: 'filter' as const,
        function: 'blur' as const,
        value: '5px',
      },
    ],
  };

  const text = {
    id: 'text',
    leftText: 'Left',
    rightText: 'Right',
    style: {
      color: '#ffffff',
      zIndex: 3,
    },
    styleFilters: [
      {
        id: 'fade',
        property: 'filter' as const,
        function: 'opacity' as const,
        value: '50%',
      },
    ],
  };

  const result = resolveFrameOptions({
    shadow,
    text,
  });

  assert.deepEqual(result.shadow, {
    id: 'shadow',
    sides: ['top', 'bottom'],
    style: {
      color: '#ff0000',
      zIndex: 4,
      filter: 'blur(5px)',
    },
  });

  assert.equal(result.text?.style.filter, 'opacity(50%)');
  assert.deepEqual(shadow.style, {
    color: '#ff0000',
    zIndex: 4,
  });
});
