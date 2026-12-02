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
  parseScope,
  PANEL_GEOMETRY_KEY,
} from './utils';

export const usePanelGeometry = () => {
  const [geometry, setGeometry] = useState(getSavedGeometry);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useLayoutEffect(() => {
    const handleViewportResize = () => {
      setGeometry(fitPanelToViewport);
    };

    window.addEventListener('resize', handleViewportResize);

    return () => {
      window.removeEventListener('resize', handleViewportResize);
    };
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
    pageCount: pageIds.length,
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

type SettingsActivationIdentity = {
  effectId: string | undefined;
  scope: string;
  isCollapsed: boolean;
};

type SettingsActivationLoading = {
  identity: SettingsActivationIdentity;
  message: string;
};

export const useSettingsActivation = ({
  effectId,
  scope,
  isCollapsed,
  onUpdate,
}: SettingsActivationOptions) => {
  // Токен активации сохраняется при обычных рендерах, но меняется при смене эффекта,
  // режима холста или сворачивании. Даже повторное открытие того же эффекта получает
  // новую ссылку: поздние callbacks прежней формы не могут обновить новую форму.
  const identity = useMemo<SettingsActivationIdentity>(() => {
    return {
      effectId,
      scope,
      isCollapsed,
    };
  }, [
    effectId,
    scope,
    isCollapsed,
  ]);

  const [loading, setLoading] = useState<SettingsActivationLoading | null>(null);
  const active = useRef<SettingsActivationIdentity | null>(null);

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
    const isActive = active.current === identity;
    const isSameEffect = id === identity.effectId;

    if (!isActive || !isSameEffect) {
      return;
    }

    onUpdate(id, updated);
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
