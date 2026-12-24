import type { BookContentDocument, BookContentNode } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { assertMediaAttributes } from './media';
import { type TextPresetReference, assertMarks } from './marks';
import { assertTextBlockAttributes } from './textBlocks';
import { fail } from './utils';

export { isContentLinkAllowed } from './marks';

type NodeLocation =
  | 'block'
  | 'inline'
  | 'slide'
  | 'slideBlock'
  | 'listItem'
  | 'listParagraph'
  | 'listItemBlock'
  | 'any';

type AssertNodeOptions = {
  path: string;
  location: NodeLocation;
  onPreset?: TextPresetReference;
};

const assertNode = (value: unknown, options: AssertNodeOptions): void => {
  const {
    path,
    location,
    onPreset,
  } = options;

  if (!isRecord(value) || typeof value.type !== 'string') {
    fail(path, 'expected a node with a type');
  }

  const { type } = value;

  const isInline = type === 'text' || type === 'hardBreak';
  const isMedia = type === 'image' || type === 'video';
  const isTextBlock = type === 'paragraph' || type === 'heading';
  const isList = type === 'bulletList' || type === 'orderedList';
  const isListItem = type === 'listItem';
  const isRestrictedBlock = isTextBlock || isList;
  const isOrdinaryBlock = isRestrictedBlock || type === 'coreComponent' || isMedia;
  const isBlock = isOrdinaryBlock || type === 'carousel';
  const isSlide = type === 'carouselSlide';

  if (location === 'slideBlock' && (type === 'carousel' || type === 'segment')) {
    fail(path, `node "${type}" is not allowed inside carouselSlide`);
  }

  if (!isInline && !isBlock && !isSlide && !isListItem) {
    fail(path, `unknown node "${type}"`);
  }

  const wrongInline = location === 'inline' && !isInline;
  const wrongBlock = location === 'block' && !isBlock;
  const wrongSlide = location === 'slide' && !isSlide;
  const wrongSlideBlock = location === 'slideBlock' && !isOrdinaryBlock;
  const wrongListItem = location === 'listItem' && !isListItem;
  const wrongListParagraph = location === 'listParagraph' && type !== 'paragraph';
  const wrongListItemBlock = location === 'listItemBlock' && !isRestrictedBlock;

  const isWrongLocation = wrongInline || wrongBlock || wrongSlide || wrongSlideBlock ||
    wrongListItem || wrongListParagraph || wrongListItemBlock;

  if (isWrongLocation) {
    fail(path, `node "${type}" is not allowed in ${location} content`);
  }

  if (isInline) {
    const valueTextIsValid = typeof value.text === 'string' && value.text.length !== 0;

    if (type === 'text' && !valueTextIsValid) {
      fail(`${path}.text`, 'expected nonempty text');
    }

    if (value.content !== undefined) {
      fail(`${path}.content`, `node "${type}" cannot contain children`);
    }

    assertMarks(value.marks, { path: `${path}.marks`, onPreset });

    return;
  }

  if (value.marks !== undefined) {
    fail(`${path}.marks`, 'block nodes cannot have marks');
  }

  if (type === 'image' || type === 'video') {
    assertMediaAttributes(value.attrs, { type, path: `${path}.attrs` });

    if (value.content !== undefined) {
      fail(`${path}.content`, `${type} is atomic`);
    }

    return;
  }

  if (isRestrictedBlock || isListItem) {
    assertTextBlockAttributes(value.attrs, { type, path: `${path}.attrs` });
  }

  if (type === 'carousel' || isSlide || isList || isListItem) {
    if (!Array.isArray(value.content) || value.content.length === 0) {
      fail(`${path}.content`, `node "${type}" requires nonempty content`);
    }

    for (const [index, child] of value.content.entries()) {
      const nodePath = `${path}.content[${index}]`;
      let childLocation: NodeLocation = 'slideBlock';

      if (type === 'carousel') {
        childLocation = 'slide';
      } else if (isList) {
        childLocation = 'listItem';
      } else if (isListItem) {
        childLocation = 'listItemBlock';

        if (index === 0) {
          childLocation = 'listParagraph';
        }
      }

      assertNode(child, {
        path: nodePath,
        location: childLocation,
        onPreset,
      });
    }

    return;
  }

  if (type === 'coreComponent') {
    const attrs = value.attrs;

    if (!isRecord(attrs) || typeof attrs.name !== 'string' || !attrs.name.trim()) {
      fail(`${path}.attrs.name`, 'expected a component name');
    }

    if (attrs.package !== undefined && attrs.package !== null && typeof attrs.package !== 'string') {
      fail(`${path}.attrs.package`, 'expected a package name or null');
    }

    if (value.content !== undefined) {
      fail(`${path}.content`, 'coreComponent is atomic');
    }

    return;
  }

  if (value.content === undefined) {
    return;
  }

  if (!Array.isArray(value.content)) {
    fail(`${path}.content`, 'expected an array');
  }

  for (const [index, child] of value.content.entries()) {
    assertNode(child, {
      path: `${path}.content[${index}]`,
      location: 'inline',
      onPreset,
    });
  }
};

export function assertContentNode(value: unknown, path = 'node'): asserts value is BookContentNode {
  assertNode(value, { path, location: 'any' });
}

type AssertDocumentOptions = {
  path: string;
  onPreset: TextPresetReference;
};

export function assertContentDocument(
  value: unknown,
  options: string | AssertDocumentOptions = 'document',
): asserts value is BookContentDocument {
  let path: string;
  let onPreset: TextPresetReference | undefined;

  if (typeof options === 'string') {
    path = options;
  } else {
    path = options.path;
    onPreset = options.onPreset;
  }

  if (!isRecord(value) || value.type !== 'doc') {
    fail(path, 'expected a doc node');
  }

  if (value.attrs !== undefined && !isRecord(value.attrs)) {
    fail(`${path}.attrs`, 'expected an attributes object');
  }

  if (!Array.isArray(value.content) || value.content.length === 0) {
    fail(`${path}.content`, 'expected at least one block');
  }

  for (const [index, child] of value.content.entries()) {
    assertNode(child, {
      path: `${path}.content[${index}]`,
      location: 'block',
      onPreset,
    });
  }
}
