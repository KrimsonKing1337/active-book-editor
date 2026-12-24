import { useEffect } from 'react';

export const useSaveShortcut = (handleSaveProject: () => Promise<void>): void => {
  useEffect(() => {
    const handleSaveShortcut = (e: KeyboardEvent) => {
      const isModifier = e.ctrlKey || e.metaKey;
      const isS = e.code === 'KeyS';
      const isSaveShortcut = isModifier && isS && !e.shiftKey && !e.altKey;

      if (!isSaveShortcut) {
        return;
      }

      e.preventDefault();

      void handleSaveProject();
    };

    window.addEventListener('keydown', handleSaveShortcut);

    return () => {
      window.removeEventListener('keydown', handleSaveShortcut);
    };
  }, [handleSaveProject]);
};
