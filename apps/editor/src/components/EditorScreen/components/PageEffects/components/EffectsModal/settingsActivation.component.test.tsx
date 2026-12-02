import { StrictMode } from 'react';

import { act, renderHook } from '@testing-library/react';

import {
  expect,
  test,
  vi,
} from 'vitest';

import { createVibrationEffect } from '../../utils';

import { useSettingsActivation } from './hooks';

test('a late import can neither clear the next loading message nor write settings', () => {
  const update = vi.fn();
  const draft = createVibrationEffect();
  const {
    result,
    rerender,
    unmount,
  } = renderHook(({ effectId, scope }) => useSettingsActivation({
    effectId,
    scope,
    isCollapsed: false,
    onUpdate: update,
  }), {
    wrapper: StrictMode,
    initialProps: { effectId: draft.id, scope: 'page' },
  });

  const former = result.current;
  act(() => former.reportLoading(true, 'Old import'));
  expect(result.current.loadingMessage).toBe('Old import');

  rerender({ effectId: draft.id, scope: 'stand' });
  expect(result.current.loadingMessage).toBeNull();

  act(() => {
    result.current.reportLoading(true, 'Current import');
    former.reportLoading(false);
    former.update(draft.id, draft);
  });
  expect(result.current.loadingMessage).toBe('Current import');
  expect(update).not.toHaveBeenCalled();

  const stand = result.current;
  rerender({ effectId: 'other', scope: 'page' });
  act(() => stand.reportLoading(true, 'Late import'));
  expect(result.current.loadingMessage).toBeNull();

  rerender({ effectId: draft.id, scope: 'page' });
  act(() => {
    former.update(draft.id, draft);
    result.current.update(draft.id, draft);
  });
  expect(update).toHaveBeenCalledExactlyOnceWith(draft.id, draft);

  const reopened = result.current;
  unmount();
  act(() => reopened.update(draft.id, draft));
  expect(update).toHaveBeenCalledTimes(1);
});

test('ordinary renders retain the activation but collapsing invalidates it', () => {
  const draft = createVibrationEffect();
  const onUpdate = vi.fn();
  const { result, rerender } = renderHook(({ isCollapsed }) => useSettingsActivation({
    effectId: draft.id,
    scope: 'stand',
    isCollapsed,
    onUpdate,
  }), {
    wrapper: StrictMode,
    initialProps: { isCollapsed: false },
  });

  const former = result.current;
  act(() => former.reportLoading(true, 'Import'));
  rerender({ isCollapsed: false });
  expect(result.current.loadingMessage).toBe('Import');

  rerender({ isCollapsed: true });
  expect(result.current.loadingMessage).toBeNull();
  rerender({ isCollapsed: false });

  act(() => {
    result.current.reportLoading(true, 'New import');
    former.reportLoading(false);
    former.update(draft.id, draft);
  });
  expect(result.current.loadingMessage).toBe('New import');
  expect(onUpdate).not.toHaveBeenCalled();
});
