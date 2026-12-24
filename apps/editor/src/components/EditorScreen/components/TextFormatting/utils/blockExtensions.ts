import {
  BulletList,
  ListItem,
  OrderedList,
} from '@tiptap/extension-list';

import { TextAlign } from '@tiptap/extension-text-align';

import { textAlignments } from '@active-book/book-builder/content/textBlocks';

import { toggleTextList } from './blockCommands';

const listOptions = {
  keepMarks: true,
  HTMLAttributes: {
    'data-active-book-list': '',
  },
};

const bulletList = BulletList.extend({
  group: 'block list slideBlock',

  addCommands() {
    return {
      toggleBulletList: () => toggleTextList('bulletList'),
    };
  },
}).configure(listOptions);

const orderedList = OrderedList.extend({
  group: 'block list slideBlock',

  addCommands() {
    return {
      toggleOrderedList: () => toggleTextList('orderedList'),
    };
  },
}).configure(listOptions);

const listItem = ListItem.extend({
  content: 'paragraph (paragraph | heading | bulletList | orderedList)*',
});

const textAlign = TextAlign.configure({
  types: ['paragraph', 'heading'],
  alignments: [...textAlignments],
});

export const blockExtensions = [
  bulletList,
  orderedList,
  listItem,
  textAlign,
];
