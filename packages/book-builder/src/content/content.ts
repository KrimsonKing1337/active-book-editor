import type { BookContentDocument, BookContentNode } from '@active-book/types';

import { isRecord } from '../effects/utils';

import { assertMediaAttributes } from './media';

import {
  type MarkedAction,
  type TextPresetReference,
  assertMarks,
} from './marks';

import {
  type TextActionReference,
  type TextActionRun,
  assertStoryWindowAttributes,
} from './storyWindows';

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
  | 'windowBlock'
  | 'any';

type AssertNodeOptions = {
  path: string;
  location: NodeLocation;
  insideWindow?: boolean;
  onPreset?: TextPresetReference;
  onAction?: TextActionReference;
};

const assertNode = (value: unknown, options: AssertNodeOptions): MarkedAction | undefined => {
  const {
    path,
    location,
    insideWindow,
    onPreset,
    onAction,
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

  if (type === 'storyWindow') {
    fail(path, 'storyWindow definitions are only allowed at the end of a page document');
  }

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
  const wrongWindowBlock = location === 'windowBlock' && !isBlock;

  const isWrongLocation = wrongInline || wrongBlock || wrongSlide || wrongSlideBlock ||
    wrongListItem || wrongListParagraph || wrongListItemBlock || wrongWindowBlock;

  if (isWrongLocation) {
    fail(path, `node "${type}" is not allowed in ${location} content`);
  }

  if (isInline) {
    const hasNonEmptyText = typeof value.text === 'string' && value.text.length !== 0;

    if (type === 'text' && !hasNonEmptyText) {
      fail(`${path}.text`, 'expected nonempty text');
    }

    if (value.content !== undefined) {
      fail(`${path}.content`, `node "${type}" cannot contain children`);
    }

    return assertMarks(value.marks, {
      path: `${path}.marks`,
      onPreset,
      allowAction: !insideWindow,
    });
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
        ...options,
        path: nodePath,
        location: childLocation,
      });
    }

    return;
  }

  if (type === 'coreComponent') {
    if (insideWindow) {
      fail(path, 'coreComponent is not allowed inside a story window');
    }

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

  let run: TextActionRun | undefined;

  const finishRun = () => {
    if (!run) {
      return;
    }

    if (!run.hasText) {
      fail(run.path, 'an interactive phrase requires non-whitespace text');
    }

    onAction?.(run);
  };

  for (const [index, child] of value.content.entries()) {
    const inlinePath = `${path}.content[${index}]`;

    const action = assertNode(child, {
      ...options,
      path: inlinePath,
      location: 'inline',
    });

    if (!action) {
      finishRun();

      run = undefined;

      continue;
    }

    const text = isRecord(child) && child.type === 'text' ? child.text : undefined;
    const hasText = typeof text === 'string' && !!text.trim();

    if (run?.attrs.id === action.attrs.id) {
      const previous = run.attrs;
      const current = action.attrs;
      const areWindowActions = previous.type === 'openWindow' && current.type === 'openWindow';

      if (areWindowActions && previous.windowId !== current.windowId) {
        fail(`${action.path}.attrs.windowId`, `conflicting targets for interactive phrase "${run.attrs.id}"`);
      }

      run.hasText ||= hasText;
    } else {
      finishRun();
      run = { ...action, hasText };
    }
  }

  finishRun();
};

export function assertContentNode(value: unknown, path = 'node'): asserts value is BookContentNode {
  assertNode(value, { path, location: 'any' });
}

type AssertDocumentOptions = {
  path: string;
  onPreset?: TextPresetReference;
  onWindowReference?: (windowId: string) => void;
};

export function assertContentDocument(
  value: unknown,
  options: string | AssertDocumentOptions = 'document',
): asserts value is BookContentDocument {
  let path: string;
  let onPreset: TextPresetReference | undefined;
  let onWindowReference: AssertDocumentOptions['onWindowReference'];

  if (typeof options === 'string') {
    path = options;
  } else {
    path = options.path;
    onPreset = options.onPreset;
    onWindowReference = options.onWindowReference;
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

  const windowIds = new Set<string>();
  const actions = new Map<string, TextActionRun>();

  const onAction: TextActionReference = (run) => {
    const { id } = run.attrs;

    if (actions.has(id)) {
      fail(`${run.path}.attrs.id`, `interactive phrase "${id}" must be contiguous within one text block`);
    }

    actions.set(id, run);
  };

  for (const [index, child] of value.content.entries()) {
    const childPath = `${path}.content[${index}]`;

    if (isRecord(child) && child.type === 'storyWindow') {
      if (index === 0) {
        fail(childPath, 'story window definitions must follow at least one visible page block');
      }

      assertStoryWindowAttributes(child.attrs, `${childPath}.attrs`);

      const { id } = child.attrs;

      if (windowIds.has(id)) {
        fail(`${childPath}.attrs.id`, `duplicate story window "${id}"`);
      }

      windowIds.add(id);

      for (const key of Object.keys(child)) {
        if (key !== 'type' && key !== 'attrs' && key !== 'content') {
          fail(`${childPath}.${key}`, 'unknown storyWindow field');
        }
      }

      if (!Array.isArray(child.content) || !child.content.length) {
        fail(`${childPath}.content`, 'story window requires at least one block');
      }

      for (const [blockIndex, block] of child.content.entries()) {
        const path = `${childPath}.content[${blockIndex}]`;

        assertNode(block, {
          path,
          location: 'windowBlock',
          onPreset,
          insideWindow: true,
        });
      }

      continue;
    }

    if (windowIds.size) {
      fail(childPath, 'visible page blocks cannot follow story window definitions');
    }

    assertNode(child, {
      path: childPath,
      location: 'block',
      onPreset,
      onAction,
    });
  }

  for (const { attrs, path: actionPath } of actions.values()) {
    if (attrs.type !== 'openWindow') {
      continue;
    }

    if (!windowIds.has(attrs.windowId)) {
      fail(`${actionPath}.attrs.windowId`, `unknown story window "${attrs.windowId}" on this page`);
    }

    onWindowReference?.(attrs.windowId);
  }
}
