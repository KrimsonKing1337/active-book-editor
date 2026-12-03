import { Editor } from '@tiptap/core';

export const workspaceEditor = (): Editor => {
  const textbox = document.querySelector('[role="textbox"][aria-label="Текст страницы"]');

  if (!textbox || !('editor' in textbox) || !(textbox.editor instanceof Editor)) {
    throw new Error('Expected the real workspace TipTap editor');
  }

  return textbox.editor;
};
