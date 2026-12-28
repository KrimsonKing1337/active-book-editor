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

    if (action?.attrs.type !== 'openWindow') {
      result.push(children[index]);

      index += 1;

      continue;
    }

    const { id, windowId } = action.attrs;

    let phraseEnd = index + 1;

    while (phraseEnd < content.length) {
      const nextAction = getAction(content[phraseEnd]);

      if (nextAction?.attrs.id !== id) {
        break;
      }

      phraseEnd += 1;
    }

    result.push(
      <InteractiveText
        key={index}
        aria-haspopup="dialog"
        onClick={() => openWindow(windowId)}
      >
        {children.slice(index, phraseEnd)}
      </InteractiveText>,
    );

    index = phraseEnd;
  }

  return result;
};
