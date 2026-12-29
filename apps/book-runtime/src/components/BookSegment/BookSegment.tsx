import {
  type PropsWithChildren,
  useContext,
  useRef,
} from 'react';

import type { AudioEffect, BookSegmentAttributes } from '@active-book/types';

import { useHardwarePlaybackLookup } from '@active-book/core/hooks/effects';

import { type SegmentActivity, Segment } from '@active-book/core/components/Segment';

import { useVisualEffects } from '@active-book/core/controllers/visualEffects';

import { SegmentEffectsContext } from './SegmentEffectsReader';

type BookSegmentProps = PropsWithChildren & {
  attrs: BookSegmentAttributes;
};

type SegmentPlayback = {
  activity: SegmentActivity;
  stops: (() => void)[];
};

export const BookSegment = ({ attrs, children }: BookSegmentProps) => {
  const effects = useContext(SegmentEffectsContext);

  const visuals = useVisualEffects();
  const readHardware = useHardwarePlaybackLookup();
  const current = useRef<SegmentPlayback | null>(null);

  const handleEnter = async (activity: SegmentActivity) => {
    if (!effects || !attrs.effectIds?.length) {
      return;
    }

    const audio: AudioEffect<number>[] = [];
    const visible = new Set<string>();
    const stops: (() => void)[] = [];
    const pending: Promise<void>[] = [];

    current.current = { activity, stops };

    for (const idCur of attrs.effectIds) {
      if (activity.signal.aborted) {
        break;
      }

      const audioEffect = effects.audioEffects.get(idCur);

      if (audioEffect) {
        audio.push(audioEffect);

        continue;
      }

      if (effects.visualIds.has(idCur)) {
        visible.add(idCur);
      }

      const playback = effects.hardwareIds.has(idCur)
        ? readHardware(idCur)
        : visuals.getController(idCur)?.playback;

      if (playback) {
        stops.push(() => playback.stop());

        const play = async () => {
          await playback.play();
        };

        pending.push(play());
      }
    }

    if (!activity.signal.aborted) {
      if (visible.size) {
        stops.push(effects.showVisuals(activity, visible));
      }

      pending.push(effects.audio.enter(activity, audio));
    }

    await Promise.all(pending);
  };

  const handleExit = async (activity: SegmentActivity) => {
    const playback = current.current;

    if (playback?.activity !== activity) {
      return;
    }

    current.current = null;

    const stopAudio = effects?.audio.exit(activity);
    const stopOthers = playback.stops.map(async (stopCur) => stopCur());

    await Promise.all([stopAudio, ...stopOthers]);
  };

  return (
    <Segment
      id={attrs.id}
      label={attrs.label}
      onEnter={handleEnter}
      onExit={handleExit}
    >
      {children}
    </Segment>
  );
};
