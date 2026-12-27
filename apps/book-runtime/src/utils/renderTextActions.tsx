import type { ReactNode } from 'react';

import type { BookInlineNode, BookTextActionMark } from '@active-book/types';

import { InteractiveText } from '@active-book/core/components';

type RenderTextActionsOptions = {
  content: BookInlineNode[];
  children: ReactNode[];
  openWindow: (id: string) => void;
};

const getAction = ({ marks }: BookInlineNode): BookTextActionMark | undefined => {
  return marks?.find((mark) => mark.type === 'textAction');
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

    while (end < content.length && getAction(content[end])?.attrs.id === id) {
      end += 1;
    }

    const handleOpen = () => openWindow(windowId);

    result.push(
      <InteractiveText key={index} aria-haspopup="dialog" onClick={handleOpen}>
        {children.slice(index, end)}
      </InteractiveText>,
    );

    index = end;
  }

  return result;
};
