import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type {
  EffectsModalProps,
  PanelGeometry,
  Position,
  ScopeDraft,
} from './@types';

import {
  fitPanelToViewport,
  getSavedGeometry,
  getRndOptions,
  PANEL_GEOMETRY_KEY,
  parseScope,
} from './utils';

export const usePanelGeometry = () => {
  const [geometry, setGeometry] = useState(getSavedGeometry);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useLayoutEffect(() => {
    const handleViewportResize = () => setGeometry(fitPanelToViewport);

    window.addEventListener('resize', handleViewportResize);

    return () => window.removeEventListener('resize', handleViewportResize);
  }, []);

  const saveGeometry = (next: PanelGeometry) => {
    setGeometry(next);

    localStorage.setItem(PANEL_GEOMETRY_KEY, JSON.stringify(next));
  };

  const handleDragStop = (_event: unknown, position: Position) => {
    saveGeometry({
      ...geometry,
      x: position.x,
      y: position.y,
    });
  };

  const handleResizeStop = (
    _event: unknown,
    _direction: unknown,
    element: HTMLElement,
    _delta: unknown,
    position: Position,
    // Контакт RND требует более двух аргументов
    // eslint-disable-next-line max-params
  ) => {
    saveGeometry({
      x: position.x,
      y: position.y,
      width: element.offsetWidth,
      height: element.offsetHeight,
    });
  };

  const toggleCollapsed = () => {
    setIsCollapsed((cur) => !cur);
  };

  const rndOptions = getRndOptions(geometry, isCollapsed);

  return {
    isCollapsed,
    rndOptions,
    toggleCollapsed,
    handleDragStop,
    handleResizeStop,
  };
};

export const useScopeInput = (pageIds: readonly string[], initialValue = '') => {
  const [draft, setDraft] = useState<ScopeDraft | null>(null);

  const order = JSON.stringify(pageIds);
  const value = draft?.value ?? initialValue;
  const stale = Boolean(draft && draft.order !== order);

  const parsedScope = parseScope(value, pageIds);

  const invalid = parsedScope === null;

  const reset = () => {
    setDraft(null);
  };

  const change = (next: string) => {
    setDraft({ value: next, order });
  };

  const read = (latestPageIds: readonly string[]) => {
    const orderSafe = draft?.order ?? order;

    if (orderSafe !== JSON.stringify(latestPageIds)) {
      return null;
    }

    return parseScope(value, latestPageIds);
  };

  return {
    value,
    stale,
    invalid,
    reset,
    change,
    read,
  };
};

type SettingsActivationOptions = {
  effectId?: string;
  scope: string;
  isCollapsed: boolean;
  onUpdate: EffectsModalProps['onUpdateEffect'];
};

export const useSettingsActivation = ({
  effectId,
  scope,
  isCollapsed,
  onUpdate,
}: SettingsActivationOptions) => {
  const identity = useMemo(() => ({
    effectId,
    scope,
    isCollapsed,
  }), [
    effectId,
    scope,
    isCollapsed,
  ]);
  const active = useRef<typeof identity | null>(null);
  const [loading, setLoading] = useState<{
    identity: typeof identity;
    message: string
  } | null>(null);

  useLayoutEffect(() => {
    active.current = identity;

    return () => {
      active.current = null;
    };
  }, [identity]);

  const reportLoading = useCallback((pending: boolean, message?: string) => {
    if (active.current !== identity) {
      return;
    }

    if (pending) {
      setLoading({ identity, message: message ?? 'Загружаем файл...' });
    } else {
      setLoading(null);
    }
  }, [identity]);

  const update: EffectsModalProps['onUpdateEffect'] = (id, updated) => {
    if (active.current === identity && id === identity.effectId) {
      onUpdate(id, updated);
    }
  };

  let loadingMessage = null;

  if (loading?.identity === identity) {
    loadingMessage = loading.message;
  }

  return {
    loadingMessage,
    reportLoading,
    update,
  };
};
