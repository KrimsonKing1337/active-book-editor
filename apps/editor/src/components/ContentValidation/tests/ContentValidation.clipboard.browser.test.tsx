import { Editor } from '@tiptap/core';
import { EditorContent } from '@tiptap/react';
import { closeHistory } from '@tiptap/pm/history';
import { cleanup, render } from '@testing-library/react';
import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';

import { paragraphStart, rangeDocument } from '@root/tests/fixtures/carousel-ranges';

import { editorExtensions } from '../../EditorScreen/utils';

let editor: Editor;
const errors = vi.fn();

beforeEach(() => {
  editor = new Editor({
    extensions: editorExtensions,
    content: rangeDocument,
    onContentError: errors,
  });
  render(<EditorContent editor={editor} />);
  const position = paragraphStart(editor.state.doc, 'Alpha') + 6;

  editor.commands.insertContentAt(position, [
    { type: 'paragraph', content: [{ type: 'text', text: 'Extra' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Tail' }] },
  ]);
  editor.view.dispatch(closeHistory(editor.state.tr));
});

afterEach(() => {
  cleanup();
  editor.destroy();
  vi.restoreAllMocks();
  errors.mockClear();
});

const copyBlocks = () => {
  const from = paragraphStart(editor.state.doc, 'Alpha');
  const to = paragraphStart(editor.state.doc, 'Extra') + 5;

  editor.commands.setTextSelection({ from, to });
  const clip = editor.view.serializeForClipboard(editor.state.selection.content());
  const dataTransfer = new DataTransfer();

  dataTransfer.setData('text/html', clip.dom.innerHTML);
  dataTransfer.setData('text/plain', clip.text);

  return { clip, dataTransfer };
};

test('pastes multiple copied slide blocks using the real ProseMirror open-slice HTML', () => {
  const before = editor.getJSON();
  const { dataTransfer } = copyBlocks();
  const position = editor.state.doc.child(0).nodeSize;

  editor.commands.selectCarouselSlide(position, 1);
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData: dataTransfer,
    bubbles: true,
    cancelable: true,
  }));
  expect(errors).not.toHaveBeenCalled();
  expect(editor.state.doc.child(1).child(0).textContent).toBe('AlphaExtraTail');
  expect(editor.state.doc.child(1).child(1).textContent).toBe('AlphaExtraBravo');
  const changed = editor.getJSON();

  editor.commands.undo();
  expect(editor.getJSON()).toEqual(before);
  editor.commands.redo();
  expect(editor.getJSON()).toEqual(changed);
});

test('moves multiple slide blocks using the real ProseMirror drag slice and HTML', () => {
  const before = editor.getJSON();
  const { clip, dataTransfer } = copyBlocks();
  const position = paragraphStart(editor.state.doc, 'Tail') + 4;
  const bounds = editor.view.coordsAtPos(position);

  editor.view.dragging = { slice: clip.slice, move: true };
  editor.view.dom.dispatchEvent(new DragEvent('drop', {
    dataTransfer,
    clientX: bounds.left + 1,
    clientY: (bounds.top + bounds.bottom) / 2,
    bubbles: true,
    cancelable: true,
  }));
  expect(errors).not.toHaveBeenCalled();
  expect(editor.state.doc.child(1).child(0).textContent).toBe('TailAlphaExtra');
  const changed = editor.getJSON();

  editor.commands.undo();
  expect(editor.getJSON()).toEqual(before);
  editor.commands.redo();
  expect(editor.getJSON()).toEqual(changed);
});

test.each(['carousel', 'segment'])('rejects %s hidden in a forged open-slide clipboard context', (type) => {
  const before = editor.getJSON();
  const clipboardData = new DataTransfer();
  const html = '<section data-type="carouselSlide" data-pm-slice="2 2 []">'
    + `<section data-type="${type}"><section data-type="carouselSlide"><p>Forbidden</p>`
    + '</section></section></section>';

  clipboardData.setData('text/html', html);
  editor.commands.setTextSelection(1);
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }));
  expect(editor.getJSON()).toEqual(before);
  expect(errors).toHaveBeenCalledOnce();
});

test('does not accept open-slide clipboard metadata as document HTML in insertContentAt', () => {
  const before = editor.getJSON();
  const { clip } = copyBlocks();

  expect(editor.commands.insertContentAt(1, clip.dom.innerHTML)).toBe(false);
  expect(editor.getJSON()).toEqual(before);
});

test('copies segment settings and formatted text and rejects nesting the copied segment', () => {
  const segment = {
    type: 'segment',
    attrs: {
      id: 'plain-id',
      label: 'Часть главы',
      showLabel: true,
    },
    content: [
      { type: 'paragraph', content: [
        {
          type: 'text',
          text: 'Bold',
          marks: [{ type: 'bold' }],
        },
      ] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Tail' }] },
    ],
  };

  editor.commands.setContent({
    type: 'doc',
    content: [segment],
  });
  const doc = editor.state.doc;
  const segmentNode = doc.child(0);
  const from = 2;
  const tail = paragraphStart(doc, 'Tail');

  editor.commands.setTextSelection({ from, to: from + 4 });

  const text = editor.view.serializeForClipboard(editor.state.selection.content());
  const clipboardData = new DataTransfer();

  clipboardData.setData('text/html', text.dom.innerHTML);
  editor.commands.setTextSelection(tail);
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }));
  expect(editor.state.doc.child(0).child(1).firstChild?.marks[0]?.type.name).toBe('bold');
  expect(editor.state.doc.child(0).child(1).textContent).toBe('BoldTail');
  expect(errors).not.toHaveBeenCalled();

  const before = editor.getJSON();
  const wholeSegment = editor.view.serializeForClipboard(doc.slice(0, segmentNode.nodeSize));

  clipboardData.setData('text/html', wholeSegment.dom.innerHTML);
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }));
  expect(editor.getJSON()).toEqual(before);
  expect(errors).toHaveBeenCalledOnce();

  errors.mockClear();
  editor.commands.clearContent();
  editor.commands.selectAll();
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }));
  expect(errors).not.toHaveBeenCalled();
  expect(editor.getJSON().content?.[0]).toMatchObject(segment);
});

test('pastes an existing component inside a segment and rejects a segment inside its carousel', () => {
  editor.commands.setContent({
    type: 'doc',
    content: [
      {
        type: 'segment',
        attrs: { id: 'plain-id', label: 'Часть главы' },
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Текст' }] }],
      },
    ],
  });
  const clipboardData = new DataTransfer();

  clipboardData.setData('text/html', '<active-book-component name="Counter"></active-book-component>');
  editor.commands.setTextSelection(2);
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }));

  const segment = editor.state.doc.firstChild;

  expect(segment?.type.name).toBe('segment');
  expect(segment?.firstChild?.type.name).toBe('coreComponent');
  expect(errors).not.toHaveBeenCalled();

  const before = editor.getJSON();
  const nested = '<section data-type="carousel"><section data-type="carouselSlide">'
    + '<section data-type="segment" data-segment-id="inner" data-segment-label="Nested"><p>Text</p></section>'
    + '</section></section>';

  clipboardData.setData('text/html', nested);
  editor.view.dom.dispatchEvent(new ClipboardEvent('paste', {
    clipboardData,
    bubbles: true,
    cancelable: true,
  }));
  expect(editor.getJSON()).toEqual(before);
  expect(errors).toHaveBeenCalledOnce();
});

test('rejects JSON insertion and document replacement with a segment inside a nested carousel', () => {
  const segment = {
    type: 'segment',
    attrs: { id: 'a', label: 'Outer' },
    content: [{ type: 'paragraph' }],
  };
  const nested = {
    type: 'carousel',
    content: [{ type: 'carouselSlide', content: [{ ...segment, attrs: { id: 'b', label: 'Inner' } }] }],
  };
  const valid = {
    ...nested,
    content: [{ type: 'carouselSlide', content: [{ type: 'paragraph' }] }],
  };

  expect(editor.commands.setContent({
    type: 'doc',
    content: [{ ...segment, content: [valid] }],
  })).toBe(true);
  editor.commands.setTextSelection(4);

  const before = editor.getJSON();
  expect(editor.commands.insertContent(segment)).toBe(false);
  expect(editor.commands.setContent({
    type: 'doc',
    content: [{ ...segment, content: [nested] }],
  })).toBe(false);
  expect(editor.getJSON()).toEqual(before);
  expect(errors).toHaveBeenCalledTimes(2);
});
