import type { Node, ResolvedPos } from '@tiptap/pm/model';
import { type EditorState, NodeSelection } from '@tiptap/pm/state';

import { validateRange } from '@components/ContentValidation/utils/validateRange';

export type ListKind = 'bulletList' | 'orderedList';

type SelectedBlock = {
  node: Node;
  pos: number;
};

const isTextBlock = (node: Node) => {
  return node.type.name === 'paragraph' || node.type.name === 'heading';
};

const canFormatSelection = (state: EditorState): boolean => {
  if (state.selection instanceof NodeSelection) {
    return false;
  }

  try {
    validateRange(state.doc, state.selection);

    return true;
  } catch {
    return false;
  }
};

export const selectedTextBlocks = (state: EditorState): SelectedBlock[] => {
  if (!canFormatSelection(state)) {
    return [];
  }

  const { from, to } = state.selection;

  const blocks: SelectedBlock[] = [];

  state.doc.nodesBetween(from, to, (node, pos) => {
    if (isTextBlock(node)) {
      blocks.push({ node, pos });

      return false;
    }

    return true;
  });

  return blocks;
};

const listKind = (node: Node | null): ListKind | undefined => {
  const kind = node?.type.name;

  if (kind === 'bulletList' || kind === 'orderedList') {
    return kind;
  }
};

const nearestList = (position: ResolvedPos) => {
  for (let depth = position.depth; depth > 0; depth -= 1) {
    const kind = listKind(position.node(depth));
    const pos = position.before(depth);

    if (kind) {
      return { kind, pos };
    }
  }
};

export type ListSelection = {
  kind?: ListKind
};

/** A list command applies to sibling text blocks or a selection within one list. */
export const readListSelection = (state: EditorState): ListSelection | null => {
  if (!canFormatSelection(state)) {
    return null;
  }

  const { selection, doc } = state;
  const { $from, $to } = selection;

  const firstList = nearestList($from);
  const lastList = nearestList($to);

  if (firstList || lastList) {
    if (firstList && lastList?.pos === firstList.pos) {
      return {
        kind: firstList.kind,
      };
    }

    return null;
  }

  const soleList = listKind(doc.firstChild);
  const wholeDocument = selection.from === 0 && selection.to === doc.content.size;

  if (wholeDocument && doc.childCount === 1 && soleList) {
    return {
      kind: soleList,
    };
  }

  const range = $from.blockRange($to);

  if (!range || range.startIndex === range.endIndex) {
    return null;
  }

  for (let index = range.startIndex; index < range.endIndex; index += 1) {
    if (!isTextBlock(range.parent.child(index))) {
      return null;
    }
  }

  return {};
};
