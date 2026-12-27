import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

import type { BookStoryWindowNode } from '@active-book/types';

export const documentReplacement = 'activeBook:replacePageDocument';
export const windowRemoval = 'activeBook:removeWindow';

export type WindowPosition = {
  node: ProseMirrorNode;
  pos: number;
  attrs: BookStoryWindowNode['attrs'];
};

export const getWindowPositions = (doc: ProseMirrorNode): WindowPosition[] => {
  if (doc.lastChild?.type.name !== 'storyWindow') {
    return [];
  }

  const windows: WindowPosition[] = [];

  doc.forEach((node, pos) => {
    if (node.type.name === 'storyWindow') {
      windows.push({
        node,
        pos,
        attrs: node.attrs as BookStoryWindowNode['attrs'],
      });
    }
  });

  return windows;
};
