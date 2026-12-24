import type { Editor } from '@tiptap/core';

import type { BookTextAlignment } from '@active-book/types';

import { isTextAlignment } from '@active-book/book-builder/content/textBlocks';

import { type TextBlockKind, allowsHeading } from './blockCommands';
import { readListSelection, selectedTextBlocks } from './blockSelection';

export const readBlockFormatting = (editor: Editor) => {
  const { state } = editor;

  const blocks = selectedTextBlocks(state);

  if (!blocks.length) {
    return null;
  }

  const kinds = new Set<TextBlockKind>();
  const alignments = new Set<BookTextAlignment | ''>();

  for (const { node } of blocks) {
    if (node.type.name === 'paragraph') {
      kinds.add('paragraph');
    } else if (node.attrs.level === 1) {
      kinds.add('h1');
    } else {
      kinds.add('h2');
    }

    const alignment = node.attrs.textAlign;

    if (isTextAlignment(alignment)) {
      alignments.add(alignment);
    } else {
      alignments.add('');
    }
  }

  const [kind] = kinds;
  const [alignment] = alignments;

  let selectedKind: TextBlockKind | 'mixed' = 'mixed';
  let selectedAlignment: BookTextAlignment | '' | 'mixed' = 'mixed';

  if (kinds.size === 1 && kind) {
    selectedKind = kind;
  }

  if (alignments.size === 1 && alignment !== undefined) {
    selectedAlignment = alignment;
  }

  const list = readListSelection(state);
  const canHeading = blocks.every(({ pos }) => allowsHeading(state, pos));
  const can = editor.can();

  return {
    kind: selectedKind,
    alignment: selectedAlignment,
    list,
    canHeading,
    canSink: Boolean(list?.kind) && can.sinkListItem('listItem'),
    canLift: Boolean(list?.kind) && can.liftListItem('listItem'),
  };
};
