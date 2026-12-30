import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';

import { closeHistory } from '@tiptap/pm/history';
import { NodeRange } from '@tiptap/pm/model';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import { findWrapping } from '@tiptap/pm/transform';

import type { BookSegmentAttributes } from '@active-book/types';

import { assertSegmentAttributes } from '@active-book/book-builder/content/segments';

type SegmentPosition = {
  node: Node;
  pos: number;
  attrs: BookSegmentAttributes;
};

export const readSegments = (doc: Node): SegmentPosition[] => {
  const segments: SegmentPosition[] = [];

  doc.forEach((nodeCur, pos) => {
    if (nodeCur.type.name !== 'segment') {
      return;
    }

    const attrs = nodeCur.attrs;

    assertSegmentAttributes(attrs, 'segment.attrs');

    segments.push({
      node: nodeCur,
      pos,
      attrs,
    });
  });

  return segments;
};

export const readSelectedSegmentId = ({ selection }: EditorState): string | undefined => {
  const { $from, $to } = selection;

  if (selection instanceof NodeSelection && selection.node.type.name === 'segment') {
    return selection.node.attrs.id;
  }

  const hasTopLevelNodes = $from.depth >= 1 && $to.depth >= 1;

  if (!hasTopLevelNodes) {
    return;
  }

  const isSameTopLevelNode = $from.before(1) === $to.before(1);

  if (!isSameTopLevelNode) {
    return;
  }

  const rootBlock = $from.node(1);

  if (rootBlock.type.name === 'segment') {
    return rootBlock.attrs.id;
  }
};

const rangeAtRoot = ({ doc, selection }: EditorState) => {
  return selection.$from.blockRange(selection.$to, (node) => node === doc);
};

const readWrapping = (state: EditorState) => {
  const range = rangeAtRoot(state);

  if (!range) {
    return;
  }

  const blocks = state.doc.content.cut(range.start, range.end);

  if (!state.schema.nodes.segment.validContent(blocks)) {
    return;
  }

  return range;
};

export const canWrapSegment = (state: EditorState) => {
  return !!readWrapping(state);
};

const readInsertionPosition = ({ selection, doc }: EditorState) => {
  const { $from, $to } = selection;

  const segmentType = doc.type.schema.nodes.segment;
  const endpoints = [$from, $to];

  for (const endpointCur of endpoints) {
    if (endpointCur.depth === 0) {
      continue;
    }

    const type = endpointCur.node(1).type;
    const matchesSegmentContent = segmentType.contentMatch.matchType(type);

    if (!matchesSegmentContent || type.name === 'carousel') {
      return;
    }
  }

  const position = $to.depth ? $to.after(1) : $to.pos;
  const previous = doc.resolve(position).nodeBefore;

  if (previous?.type.name === 'storyWindow') {
    return;
  }

  return position;
};

export const canInsertSegment = (state: EditorState) => {
  return readInsertionPosition(state) !== undefined;
};

const createSegmentAttributes = (): BookSegmentAttributes => ({
  id: crypto.randomUUID(),
  label: 'Новый сегмент',
});

export const insertSegment = ({
  state,
  view,
  isEditable,
}: Editor): void => {
  const position = readInsertionPosition(state);

  if (!isEditable || position === undefined) {
    return;
  }

  const attrs = createSegmentAttributes();
  const paragraph = state.schema.nodes.paragraph.create();
  const segment = state.schema.nodes.segment.createChecked(attrs, paragraph);
  const transaction = closeHistory(state.tr).insert(position, segment);

  const selection = Selection.near(transaction.doc.resolve(position + 1), 1);
  transaction.setSelection(selection);

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};

export const wrapSegment = ({
  state,
  view,
  isEditable,
}: Editor): void => {
  const range = readWrapping(state);

  if (!isEditable || !range) {
    return;
  }

  const attrs = createSegmentAttributes();
  const wrapping = findWrapping(range, state.schema.nodes.segment, attrs);

  if (!wrapping) {
    return;
  }

  view.dispatch(closeHistory(state.tr).wrap(range, wrapping).scrollIntoView());
  view.focus();
};

type SegmentUpdate = {
  id: string;
  changes: Partial<Omit<BookSegmentAttributes, 'id'>>;
};

export const updateSegment = (editor: Editor, { id, changes }: SegmentUpdate) => {
  const { state, view } = editor;

  const segments = readSegments(state.doc);
  const selected = segments.find(({ attrs }) => attrs.id === id);

  if (!editor.isEditable || !selected) {
    return;
  }

  const attrs = {
    ...selected.attrs,
    ...changes,
  };

  assertSegmentAttributes(attrs, 'segment.attrs');

  if (JSON.stringify(attrs) === JSON.stringify(selected.attrs)) {
    return;
  }

  const transaction = closeHistory(state.tr);

  if (changes.isInitial) {
    for (const previousCur of segments) {
      if (previousCur.attrs.id !== id && previousCur.attrs.isInitial) {
        transaction.setNodeAttribute(previousCur.pos, 'isInitial', false);
      }
    }
  }

  transaction.setNodeMarkup(selected.pos, undefined, attrs, selected.node.marks);

  view.dispatch(transaction);
};

export const unwrapSegment = (editor: Editor, id: string): void => {
  const { state, view } = editor;

  const segment = readSegments(state.doc).find(({ attrs }) => {
    return attrs.id === id;
  });

  if (!editor.isEditable || !segment) {
    return;
  }

  const open = state.doc.resolve(segment.pos + 1);
  const close = state.doc.resolve(segment.pos + segment.node.nodeSize - 1);

  const range = new NodeRange(open, close, 1);
  const index = open.index(0);

  if (!state.doc.canReplace(index, index + 1, segment.node.content)) {
    return;
  }

  // This explicit lift is allowed to cross the segment's otherwise isolating boundary.
  view.dispatch(closeHistory(state.tr).lift(range, 0).scrollIntoView());
  view.focus();
};

export const deleteSegment = (editor: Editor, id: string): void => {
  const { state, view } = editor;

  const segment = readSegments(state.doc).find(({ attrs }) => {
    return attrs.id === id;
  });

  if (!editor.isEditable || !segment) {
    return;
  }

  const hasOtherContent = state.doc.content.content.some((node) => {
    return node.type.name !== 'storyWindow' && node !== segment.node;
  });

  const end = segment.pos + segment.node.nodeSize;
  const transaction = closeHistory(state.tr);

  if (hasOtherContent) {
    transaction.delete(segment.pos, end);
  } else {
    transaction.replaceWith(segment.pos, end, state.schema.nodes.paragraph.create());
  }

  transaction.setSelection(Selection.near(transaction.doc.resolve(segment.pos), -1));

  view.dispatch(transaction.scrollIntoView());
  view.focus();
};
