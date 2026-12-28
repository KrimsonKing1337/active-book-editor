import { type ReactNode, isValidElement } from 'react';

import {
  expect,
  test,
  vi,
} from 'vitest';

import type {
  BookInlineNode,
  BookTextActionAttributes,
  BookTextActionMark,
} from '@active-book/types';

import { renderTextActions } from './renderTextActions';

vi.mock('@active-book/core/components', () => ({ InteractiveText: 'span' }));
vi.mock('@active-book/core/hooks/effects', () => ({ useAudioController: vi.fn() }));

const firstAction: BookTextActionMark = {
  type: 'textAction',
  attrs: {
    id: '0',
    type: 'openWindow',
    windowId: 'window-1',
  },
};

const secondAction: BookTextActionMark = {
  type: 'textAction',
  attrs: {
    id: 'second',
    type: 'openWindow',
    windowId: 'window-2',
  },
};

type ActionElementProps = {
  children: ReactNode[];
  action: BookTextActionAttributes;
};

test('groups only consecutive fragments of the same action and preserves ordinary text', () => {
  const content: BookInlineNode[] = [
    {
      type: 'text',
      text: 'First',
      marks: [{ type: 'bold' }, firstAction],
    },
    {
      type: 'text',
      text: ' phrase',
      marks: [firstAction],
    },
    {
      type: 'text',
      text: 'Second',
      marks: [secondAction],
    },
    { type: 'text', text: ' plain text' },
  ];

  const children = [
    'First',
    ' phrase',
    'Second',
    ' plain text',
  ];

  const openWindow = vi.fn();
  const result = renderTextActions({
    content,
    children,
    openWindow,
  });
  const [
    first,
    second,
    plainText,
  ] = result;

  expect(result).toHaveLength(3);
  expect(plainText).toBe(' plain text');

  if (!isValidElement<ActionElementProps>(first) || !isValidElement<ActionElementProps>(second)) {
    throw new Error('Expected two interactive phrases');
  }

  expect(first.key).toBe('action:0');
  expect(first.props.children).toEqual(['First', ' phrase']);
  expect(second.props.children).toEqual(['Second']);
  expect(first.props.action).toEqual(firstAction.attrs);
  expect(second.props.action).toEqual(secondAction.attrs);
});

test('renders a single action at the end of a block', () => {
  const content: BookInlineNode[] = [
    { type: 'text', text: 'Plain ' },
    {
      type: 'text',
      text: 'trigger',
      marks: [firstAction],
    },
  ];

  const children = ['Plain ', 'trigger'];
  const result = renderTextActions({
    content,
    children,
    openWindow: vi.fn(),
  });
  const [plainText, trigger] = result;

  expect(result).toHaveLength(2);
  expect(plainText).toBe('Plain ');

  if (!isValidElement<ActionElementProps>(trigger)) {
    throw new Error('Expected an interactive phrase');
  }

  expect(trigger.props.children).toEqual(['trigger']);
});
