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

  doc.forEach((nodeCur, pos) => {
    if (nodeCur.type.name === 'storyWindow') {
      const attrs = nodeCur.attrs as BookStoryWindowNode['attrs'];

      windows.push({
        node: nodeCur,
        pos,
        attrs,
      });
    }
  });

  return windows;
};
