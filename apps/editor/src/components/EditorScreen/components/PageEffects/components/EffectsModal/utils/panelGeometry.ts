import type { PanelBounds, PanelGeometry } from '../@types';

export const PANEL_GEOMETRY_KEY = 'activeBook-editor:effectsPanelGeometry';

const gutter = 16;
const collapsedHeight = 60;

const panelDragCancelSelectors = [
  'button',
  'input',
  'textarea',
  'select',
  'summary',
  'label',
];

export const readPanelBounds = (): PanelBounds => {
  const toolbar = document.querySelector('[data-editor-toolbar]');
  const toolbarBottom = toolbar?.getBoundingClientRect().bottom ?? 0;
  const { innerWidth, innerHeight } = window;

  const left = Math.min(gutter, Math.floor(innerWidth / 4));
  const heightAboveCollapsedPanel = Math.max(0, innerHeight - collapsedHeight);
  const bottomGap = Math.min(gutter, heightAboveCollapsedPanel);
  const lastSafeTop = Math.max(0, innerHeight - bottomGap - collapsedHeight);
  const preferredTop = Math.max(gutter, Math.ceil(toolbarBottom) + 8);
  const top = Math.min(preferredTop, lastSafeTop);

  const width = Math.max(1, innerWidth - 2 * left);
  const height = Math.max(1, innerHeight - top - bottomGap);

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

    if (value === null || typeof value !== 'object') {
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

    return {
      x,
      y,
      width,
      height,
    };
  } catch {
    // Invalid or unavailable saved geometry must not prevent the panel from opening.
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
  let preferredMinHeight = 240;
  let preferredHeight = geometry.height;

  if (isCollapsed) {
    preferredMinHeight = collapsedHeight;
    preferredHeight = collapsedHeight;
  }

  const minWidth = Math.min(320, bounds.width);
  const minHeight = Math.min(preferredMinHeight, bounds.height);
  const width = Math.min(bounds.width, Math.max(minWidth, geometry.width));
  const height = Math.min(bounds.height, Math.max(minHeight, preferredHeight));

  const relativeX = geometry.x - bounds.left;
  const relativeY = geometry.y - bounds.top;
  const maxX = bounds.width - width;
  const maxY = bounds.height - height;
  const x = Math.max(0, Math.min(relativeX, maxX));
  const y = Math.max(0, Math.min(relativeY, maxY));

  const cancelSelectors = panelDragCancelSelectors.join(', ');

  return {
    cancel: cancelSelectors,
    size: { width, height },
    position: { x, y },
    minWidth,
    minHeight,
    maxWidth: bounds.width,
    maxHeight: bounds.height,
    enableResizing: !isCollapsed,
  };
};
