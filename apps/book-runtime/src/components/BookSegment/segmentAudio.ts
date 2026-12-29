import type { AudioEffect, BookAudioController } from '@active-book/types';

import type { SegmentActivity } from '@active-book/core/components';

type Playback = Pick<BookAudioController, 'play' | 'stop'> & {
  pendingFadeOut?: Promise<boolean> | null;
};

type AudioTarget = {
  playback: Playback;
  effect: AudioEffect<number>;
};

type SegmentPlayback = AudioTarget & {
  activity: SegmentActivity;
};

export const createSegmentAudio = (readPlayback: (id: string) => Playback | undefined) => {
  let stopping: Promise<void> | undefined;
  let playing: SegmentPlayback | undefined;

  const halt = async ({ playback, effect }: AudioTarget) => {
    // When leaving an effect's range, BookAudio can already own the retirement fade.
    const pendingFade = playback.pendingFadeOut;

    if (pendingFade && readPlayback(effect.id) !== playback) {
      const completed = await pendingFade;

      if (completed) {
        return;
      }
    }

    await playback.stop(effect.fadeOut);

    // A scheduled Core stop can take over while the manual stop is awaiting its fade.
    await playback.pendingFadeOut;
  };

  const stop = (target: AudioTarget) => {
    const operation = halt(target);

    stopping = operation;

    const clear = () => {
      if (stopping === operation) {
        stopping = undefined;
      }
    };

    void operation.then(clear, clear);

    return operation;
  };

  const enter = async (activity: SegmentActivity, effect: AudioEffect<number>) => {
    const { signal } = activity;

    while (stopping && !signal.aborted) {
      await stopping;
    }

    if (signal.aborted) {
      return;
    }

    const playback = readPlayback(effect.id);

    if (!playback) {
      return;
    }

    const target = { playback, effect };

    // The catalog instance may retain its position or a voice from a previous page.
    await stop(target);

    if (signal.aborted || readPlayback(effect.id) !== playback) {
      return;
    }

    playing = { ...target, activity };

    await playback.play(effect.fadeIn);
  };

  const exit = (activity: SegmentActivity) => {
    if (playing?.activity !== activity) {
      return;
    }

    const target = playing;

    playing = undefined;

    return stop(target);
  };

  return { enter, exit };
};
