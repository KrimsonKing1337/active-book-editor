import { type RefObject, useLayoutEffect } from 'react';

import {
  focusEditorPage,
  focusIfAvailable,
  isAvailableFocusTarget,
} from '../focus';

export const useModalFocus = (
  dialogRef: RefObject<HTMLDialogElement | null>,
  initialFocus: RefObject<HTMLElement | null>,
) => {
  useLayoutEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    const opener = document.activeElement;

    dialog.showModal();
    focusIfAvailable(initialFocus.current);

    return () => {
      dialog.close();

      queueMicrotask(() => {
        if (dialog.open || document.querySelector('dialog:modal')) {
          return;
        }

        // Native dialog usually restores focus. Use a fallback after the page changes and removes the opener.
        const active = document.activeElement;

        const nativeFocusIsValid = active !== document.body
          && active !== document.documentElement
          && !dialog.contains(active)
          && isAvailableFocusTarget(active);

        if (nativeFocusIsValid) {
          return;
        }

        if (opener === document.body || opener === document.documentElement || !focusIfAvailable(opener)) {
          focusEditorPage();
        }
      });
    };
  }, [dialogRef, initialFocus]);
};
