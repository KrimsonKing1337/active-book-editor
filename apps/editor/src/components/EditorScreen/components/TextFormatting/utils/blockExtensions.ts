import {
  BulletList,
  ListItem,
  OrderedList,
} from '@tiptap/extension-list';
import { TextAlign } from '@tiptap/extension-text-align';

import { textAlignments } from '@active-book/book-builder/content/textBlocks';

import { toggleTextList } from './blockCommands';

export const blockExtensions = [
  BulletList.extend({
    group: 'block list slideBlock',

    addCommands() {
      return { toggleBulletList: () => toggleTextList('bulletList') };
    },
  }).configure({ keepMarks: true, HTMLAttributes: { 'data-active-book-list': '' } }),
  OrderedList.extend({
    group: 'block list slideBlock',

    addCommands() {
      return { toggleOrderedList: () => toggleTextList('orderedList') };
    },
  }).configure({ keepMarks: true, HTMLAttributes: { 'data-active-book-list': '' } }),
  ListItem.extend({ content: 'paragraph (paragraph | heading | bulletList | orderedList)*' }),
  TextAlign.configure({ types: ['paragraph', 'heading'], alignments: [...textAlignments] }),
];
