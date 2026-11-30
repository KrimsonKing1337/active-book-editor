import assert from 'node:assert/strict';

import { test } from 'vitest';

import { resolveBackgroundOptions } from './background';

test('resolves filters on the selected layer without changing media settings', () => {
  const operation = {
    id: 'blur',
    property: 'filter' as const,
    function: 'blur' as const,
    value: '12px',
  };

  const image = {
    id: 'img',
    src: 'assets/tree.webp',
    styleFilters: [operation],
  };

  const video = {
    id: 'vid',
    src: 'assets/fog.webm',
    loop: false,
  };

  const backdropOperation = {
    ...operation,
    property: 'backdropFilter' as const,
  };

  const shadow = {
    show: true,
    styleFilters: [backdropOperation],
  };

  const style = {
    backgroundColor: '#222',
  };

  const options = resolveBackgroundOptions({
    image,
    video,
    shadow,
    style,
  });

  assert.equal(options.image?.style.filter, 'blur(12px)');
  assert.equal(options.image?.src, image.src);
  assert.equal(options.video?.loop, false);
  assert.equal(options.shadow?.style.backdropFilter, 'blur(12px)');
  assert.equal(options.style.backgroundColor, '#222');
});
