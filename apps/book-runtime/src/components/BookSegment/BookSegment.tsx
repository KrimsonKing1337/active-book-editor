import {
  type PropsWithChildren,
  createContext,
  useContext,
  useState,
} from 'react';

import type { AudioEffect, BookSegmentAttributes } from '@active-book/types';

import { store } from '@active-book/core/store';

import { type SegmentActivity, Segment } from '@active-book/core/components';

import { createSegmentAudio } from './segmentAudio';

const SegmentAudioContext = createContext<ReturnType<typeof createSegmentAudio> | null>(null);

export const SegmentAudioProvider = ({ children }: PropsWithChildren) => {
  const [audio] = useState(
    () => createSegmentAudio((id) => {
      return store.getState().audioEffects.audioInstances[id] ?? undefined;
    }),
  );

  return (
    <SegmentAudioContext value={audio}>
      {children}
    </SegmentAudioContext>
  );
};

type BookSegmentProps = PropsWithChildren & {
  attrs: BookSegmentAttributes;
  effect?: AudioEffect<number>;
};

export const BookSegment = ({
  attrs,
  children,
  effect,
}: BookSegmentProps) => {
  const audio = useContext(SegmentAudioContext);

  const handleEnter = (activity: SegmentActivity) => {
    if (effect) {
      return audio?.enter(activity, effect);
    }
  };

  return (
    <Segment
      id={attrs.id}
      label={attrs.label}
      onEnter={handleEnter}
      onExit={audio?.exit}
    >
      {children}
    </Segment>
  );
};
