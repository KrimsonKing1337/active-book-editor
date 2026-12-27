import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { Selection } from '@tiptap/pm/state';

import { NodeSelection } from '@tiptap/pm/state';

import type { BookStoryWindowNode } from '@active-book/types';

export const documentReplacement = 'activeBook:replacePageDocument';
export const windowRemoval = 'activeBook:removeWindow';

export const selectedStoryWindow = ({ $from, $to }: Selection): ProseMirrorNode | undefined => {
  const hasTopLevelNodes = $from.depth >= 1 && $to.depth >= 1;

  if (!hasTopLevelNodes) {
    return;
  }

  const isSameTopLevelNode = $from.before(1) === $to.before(1);

  if (!isSameTopLevelNode) {
    return;
  }

  const window = $from.node(1);

  if (window.type.name === 'storyWindow') {
    return window;
  }
};

export const getWindowBlockInsertionPosition = (selection: Selection): number | undefined => {
  const isSelection = selection instanceof NodeSelection;
  const isSelected = selectedStoryWindow(selection);

  if (isSelection && isSelected) {
    return selection.to;
  }
};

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
