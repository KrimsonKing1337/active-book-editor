import { Schema } from '@tiptap/pm/model';
import {
  AllSelection,
  EditorState,
  NodeSelection,
  TextSelection,
} from '@tiptap/pm/state';
import { expect, test } from 'vitest';

import { canInsertSegment, readSelectedSegmentId } from '../commands';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    text: { group: 'inline' },
    image: { group: 'block' },
    segment: {
      group: 'block',
      content: 'paragraph+',
      attrs: { id: {} },
    },
  },
});

const paragraph = schema.nodes.paragraph.create(null, schema.text('Text'));
const image = schema.nodes.image.create();
const segment = schema.nodes.segment.create({ id: 'section' }, paragraph);
const doc = schema.nodes.doc.create(null, [
  image,
  segment,
  paragraph,
]);

test('handles a selected top-level media node without resolving non-existent ancestors', () => {
  const selection = NodeSelection.create(doc, 0);
  const state = EditorState.create({ doc, selection });

  expect(readSelectedSegmentId(state)).toBeUndefined();
  expect(canInsertSegment(state)).toBe(true);
});

test('handles selection of the entire document at root boundaries', () => {
  const selection = new AllSelection(doc);
  const state = EditorState.create({ doc, selection });

  expect(readSelectedSegmentId(state)).toBeUndefined();
  expect(canInsertSegment(state)).toBe(true);
});

test('recognizes a selected segment and a cursor within its text', () => {
  const selectedNode = NodeSelection.create(doc, image.nodeSize);
  const nodeState = EditorState.create({ doc, selection: selectedNode });

  const selectedText = TextSelection.create(doc, image.nodeSize + 2);
  const textState = EditorState.create({ doc, selection: selectedText });

  expect(readSelectedSegmentId(nodeState)).toBe('section');
  expect(canInsertSegment(nodeState)).toBe(true);
  expect(readSelectedSegmentId(textState)).toBe('section');
  expect(canInsertSegment(textState)).toBe(false);
});
