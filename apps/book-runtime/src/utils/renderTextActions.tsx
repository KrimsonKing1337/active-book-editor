import type { ReactNode } from 'react';

import type { BookInlineNode, BookTextActionMark } from '@active-book/types';

import { InteractiveText } from '@active-book/core/components';

type RenderTextActionsOptions = {
  content: BookInlineNode[];
  children: ReactNode[];
  openWindow: (id: string) => void;
};

const getAction = ({ marks }: BookInlineNode): BookTextActionMark | undefined => {
  return marks?.find((markCur) => {
    return markCur.type === 'textAction';
  });
};

export const renderTextActions = ({
  content,
  children,
  openWindow,
}: RenderTextActionsOptions): ReactNode[] => {
  const result: ReactNode[] = [];

  for (let index = 0; index < content.length;) {
    const action = getAction(content[index]);

    if (!action) {
      result.push(children[index]);

      index += 1;

      continue;
    }

    const { id, windowId } = action.attrs;

    let end = index + 1;

    const actionEnd = getAction(content[end]);

    while (end < content.length && actionEnd?.attrs.id === id) {
      end += 1;
    }

    result.push(
      <InteractiveText
        key={index}
        aria-haspopup="dialog"
        onClick={() => openWindow(windowId)}
      >
        {children.slice(index, end)}
      </InteractiveText>,
    );

    index = end;
  }

  return result;
};
