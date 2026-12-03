export const isAvailableFocusTarget = (element: Element | null): element is HTMLElement => {
  if (!(element instanceof HTMLElement) || !element.isConnected) {
    return false;
  }

  const isDisabled = element.matches(':disabled');
  const hiddenAncestor = element.closest('[inert], [hidden], [aria-hidden="true"]');

  if (isDisabled || hiddenAncestor) {
    return false;
  }

  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility({ visibilityProperty: true });
  }

  const hasLayout = element.getClientRects().length > 0;
  const { visibility } = getComputedStyle(element);

  return hasLayout && visibility === 'visible';
};

export const focusIfAvailable = (element: Element | null): boolean => {
  if (!isAvailableFocusTarget(element)) {
    return false;
  }

  element.focus({ preventScroll: true });

  return document.activeElement === element;
};

export const focusEditorPage = () => {
  const page = document.querySelector('[data-editor-toolbar] [aria-current="page"]');

  if (!focusIfAvailable(page)) {
    focusIfAvailable(document.getElementById('story-viewport'));
  }
};
