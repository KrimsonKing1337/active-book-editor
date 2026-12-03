import type { PanelBounds, PanelGeometry } from '../@types';

export const PANEL_GEOMETRY_KEY = 'activeBook-editor:effectsPanelGeometry';

const gutter = 16;
const collapsedHeight = 60;

export const readPanelBounds = (): PanelBounds => {
  const toolbar = document.querySelector('[data-editor-toolbar]');
  const toolbarBottom = toolbar?.getBoundingClientRect().bottom ?? 0;
  const left = Math.min(gutter, Math.floor(window.innerWidth / 4));
  const bottomGap = Math.min(gutter, Math.max(0, window.innerHeight - collapsedHeight));
  const lastSafeTop = Math.max(0, window.innerHeight - bottomGap - collapsedHeight);
  const top = Math.min(Math.max(gutter, Math.ceil(toolbarBottom) + 8), lastSafeTop);
  const width = Math.max(1, window.innerWidth - 2 * left);
  const height = Math.max(1, window.innerHeight - top - bottomGap);

  return {
    left,
    top,
    width,
    height,
  };
};

export const getSavedGeometry = (bounds: PanelBounds): PanelGeometry => {
  const pageElement = document.querySelector('#story-viewport');
  const pageBounds = pageElement?.getBoundingClientRect();

  let preferredX = bounds.left + bounds.width - 500;

  if (pageBounds) {
    preferredX = pageBounds.right + 20;
  }

  const fallback = {
    x: preferredX,
    y: bounds.top,
    width: 500,
    height: 680,
  };

  try {
    const raw = localStorage.getItem(PANEL_GEOMETRY_KEY);
    if (!raw) {
      return fallback;
    }

    const value: unknown = JSON.parse(raw);

    if (!value || typeof value !== 'object') {
      return fallback;
    }

    if (!('x' in value) || !('y' in value) || !('width' in value) || !('height' in value)) {
      return fallback;
    }

    const {
      x,
      y,
      width,
      height,
    } = value;
    if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(width) || !isFiniteNumber(height)) {
      return fallback;
    }

    return {
      x,
      y,
      width,
      height,
    };
  } catch {
    return fallback;
  }
};

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value);
};

type PanelOptions = {
  geometry: PanelGeometry;
  bounds: PanelBounds;
  isCollapsed: boolean;
};

export const getRndOptions = ({
  geometry,
  bounds,
  isCollapsed,
}: PanelOptions) => {
  const minWidth = Math.min(320, bounds.width);
  let minHeight = Math.min(240, bounds.height);
  let height = Math.min(bounds.height, Math.max(minHeight, geometry.height));

  if (isCollapsed) {
    minHeight = Math.min(collapsedHeight, bounds.height);
    height = minHeight;
  }

  const width = Math.min(bounds.width, Math.max(minWidth, geometry.width));
  const x = Math.max(0, Math.min(geometry.x - bounds.left, bounds.width - width));
  const y = Math.max(0, Math.min(geometry.y - bounds.top, bounds.height - height));

  return {
    cancel: 'button, input, textarea, select, summary, label',
    size: { width, height },
    position: { x, y },
    minWidth,
    minHeight,
    maxWidth: bounds.width,
    maxHeight: bounds.height,
    enableResizing: !isCollapsed,
  };
};
