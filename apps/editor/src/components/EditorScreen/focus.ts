export const isAvailableFocusTarget = (element: Element | null): element is HTMLElement => {
  if (!(element instanceof HTMLElement) || !element.isConnected) {
    return false;
  }

  if (element.matches(':disabled') || element.closest('[inert], [hidden], [aria-hidden="true"]')) {
    return false;
  }

  return element.checkVisibility?.({ visibilityProperty: true }) !== false;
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
