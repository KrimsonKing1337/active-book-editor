import type { CSSProperties } from 'react';

import type { PanelGeometry } from '../@types';

export const PANEL_GEOMETRY_KEY = 'activeBook-editor:effectsPanelGeometry';

const getMinimumWidth = () => {
  const width = window.innerWidth - 32;

  return Math.min(320, Math.max(240, width));
};

const getDefaultGeometry = (): PanelGeometry => {
  const storyViewportElement = document.querySelector('#story-viewport');
  const toolbarElement = document.querySelector('[data-editor-toolbar]');

  const pageBounds = storyViewportElement?.getBoundingClientRect();
  const toolbarBottom = toolbarElement?.getBoundingClientRect().bottom ?? 0;

  const innerWidth = window.innerWidth - 32;

  const width = Math.min(500, Math.max(240, innerWidth));
  const y = Math.max(32, Math.min(toolbarBottom + 8, window.innerHeight - 60));

  const availableHeight = window.innerHeight - y - 16;
  const height = Math.min(680, Math.max(240, availableHeight));

  let preferredX = window.innerWidth - width - 20;

  if (pageBounds) {
    preferredX = pageBounds.right + 20;
  }

  const x = Math.max(16, Math.min(window.innerWidth - width - 16, preferredX));

  return {
    x,
    y,
    width,
    height,
  };
};

export const fitPanelToViewport = (geometry: PanelGeometry): PanelGeometry => {
  const availableWidth = Math.max(240, window.innerWidth - 32);
  const availableHeight = Math.max(240, window.innerHeight - 32);

  const width = Math.min(Math.max(getMinimumWidth(), geometry.width), availableWidth);
  const height = Math.min(Math.max(240, geometry.height), availableHeight);

  const x = Math.max(16, Math.min(geometry.x, window.innerWidth - width - 16));
  const y = Math.max(16, Math.min(geometry.y, window.innerHeight - 60));

  return {
    x,
    y,
    width,
    height,
  };
};

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value);
};

export const getSavedGeometry = (): PanelGeometry => {
  const fallback = getDefaultGeometry();

  try {
    const raw = localStorage.getItem(PANEL_GEOMETRY_KEY);

    if (!raw) {
      return fallback;
    }

    const value: unknown = JSON.parse(raw);

    if (!value || typeof value !== 'object') {
      return fallback;
    }

    if (!('x' in value) || !('y' in value)) {
      return fallback;
    }

    if (!('width' in value) || !('height' in value)) {
      return fallback;
    }

    const {
      x,
      y,
      width,
      height,
    } = value;

    if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
      return fallback;
    }

    if (!isFiniteNumber(width) || !isFiniteNumber(height)) {
      return fallback;
    }

    return fitPanelToViewport({
      x,
      y,
      width,
      height,
    });
  } catch {
    // Invalid saved geometry must not prevent the effects panel from opening.
    return fallback;
  }
};

export const getRndOptions = (geometry: PanelGeometry, isCollapsed: boolean) => {
  const panelDragCancelSelectors = [
    'button',
    'input',
    'textarea',
    'select',
    'summary',
    'label',
  ];

  let panelHeight = geometry.height;
  let panelMinHeight = 240;

  if (isCollapsed) {
    panelHeight = 60;
    panelMinHeight = 60;
  }

  const panelSize = {
    width: geometry.width,
    height: panelHeight,
  };

  const panelPosition = {
    x: geometry.x,
    y: geometry.y,
  };

  const panelMinWidth = getMinimumWidth();
  const panelMaxWidth = Math.max(240, window.innerWidth - 32);
  const panelMaxHeight = Math.max(240, window.innerHeight - 32);

  const panelStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    zIndex: 1000,
  };

  const cancelSelectors = panelDragCancelSelectors.join(',');

  return {
    cancel: cancelSelectors,
    size: panelSize,
    position: panelPosition,
    minWidth: panelMinWidth,
    minHeight: panelMinHeight,
    maxWidth: panelMaxWidth,
    maxHeight: panelMaxHeight,
    enableResizing: !isCollapsed,
    style: panelStyle,
  };
};
