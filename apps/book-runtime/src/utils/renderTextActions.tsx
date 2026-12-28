import type { ReactNode } from 'react';

import type {
  AudioEffect,
  BookInlineNode,
  BookTextActionAttributes,
  BookTextActionMark,
} from '@active-book/types';

import { useAudioController } from '@active-book/core/hooks/effects';

import { InteractiveText } from '@active-book/core/components';

type RenderTextActionsOptions = {
  content: BookInlineNode[];
  children: ReactNode[];
  audioEffects?: ReadonlyMap<string, AudioEffect<number>>;
  openWindow?: (id: string) => void;
};

type TextActionTriggerProps = {
  action: BookTextActionAttributes;
  children: ReactNode;
  audioEffect?: AudioEffect<number>;
  openWindow?: (id: string) => void;
};

const TextActionTrigger = ({
  action,
  children,
  audioEffect,
  openWindow,
}: TextActionTriggerProps) => {
  const isWindow = action.type === 'openWindow';
  const audioId = isWindow ? '' : action.effectId;
  const controller = useAudioController(audioId);

  const handleClick = () => {
    if (action.type === 'openWindow') {
      openWindow?.(action.windowId);

      return;
    }

    // Audio ownership and cancellation stay with Core, including while a fade is in progress.
    switch (action.command) {
      case 'play':
        void controller.play(audioEffect?.fadeIn);

        break;
      case 'pause':
        void controller.pause(audioEffect?.fadeOut);

        break;
      case 'stop':
        void controller.stop(audioEffect?.fadeOut);

        break;
    }
  };

  return (
    <InteractiveText aria-haspopup={isWindow ? 'dialog' : undefined} onClick={handleClick}>
      {children}
    </InteractiveText>
  );
};

const getAction = ({ marks }: BookInlineNode): BookTextActionMark | undefined => {
  return marks?.find((markCur) => {
    return markCur.type === 'textAction';
  });
};

export const renderTextActions = ({
  content,
  children,
  audioEffects,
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

    const { id } = action.attrs;

    let phraseEnd = index + 1;

    while (phraseEnd < content.length) {
      const nextAction = getAction(content[phraseEnd]);

      if (nextAction?.attrs.id !== id) {
        break;
      }

      phraseEnd += 1;
    }

    const audioEffect = action.attrs.type === 'audio' ? audioEffects?.get(action.attrs.effectId) : undefined;

    result.push(
      <TextActionTrigger
        key={`action:${id}`}
        action={action.attrs}
        audioEffect={audioEffect}
        openWindow={openWindow}
      >
        {children.slice(index, phraseEnd)}
      </TextActionTrigger>,
    );

    index = phraseEnd;
  }

  return result;
};
