import type { AudioEffect, BookAudioController } from '@active-book/types';

import type { SegmentActivity } from '@active-book/core/components';

type Playback = Pick<BookAudioController, 'play' | 'stop'> & {
  pendingFadeOut?: Promise<boolean> | null;
};

type AudioTarget = {
  playback: Playback;
  effect: AudioEffect<number>;
};

type SegmentPlayback = {
  activity: SegmentActivity;
  targets: AudioTarget[];
};

export const createSegmentAudio = (
  audioEffects: readonly AudioEffect<number>[],
  readPlayback: (id: string) => Playback | undefined,
) => {
  const catalog = new Map(audioEffects.map((effectCur) => [effectCur.id, effectCur]));

  let stopping: Promise<void> | undefined;
  let playing: SegmentPlayback | undefined;

  const hasEffect = (id: string) => catalog.has(id);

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

  const haltAll = async (targets: AudioTarget[]) => {
    const results = await Promise.allSettled(targets.map(halt));

    for (const resultCur of results) {
      if (resultCur.status === 'rejected') {
        throw resultCur.reason;
      }
    }
  };

  const stop = (targets: AudioTarget[]) => {
    const operation = haltAll(targets);

    stopping = operation;

    const clear = () => {
      if (stopping === operation) {
        stopping = undefined;
      }
    };

    void operation.then(clear, clear);

    return operation;
  };

  const enter = async (activity: SegmentActivity, effectIds: readonly string[]) => {
    const { signal } = activity;

    if (!effectIds.length) {
      return;
    }

    while (stopping && !signal.aborted) {
      await stopping;
    }

    if (signal.aborted) {
      return;
    }

    const targets: AudioTarget[] = [];

    for (const idCur of effectIds) {
      const effect = catalog.get(idCur);

      if (!effect) {
        continue;
      }

      const playback = readPlayback(idCur);

      if (playback) {
        targets.push({ playback, effect });
      }
    }

    // A catalog instance may retain its position or a voice from a previous page.
    await stop(targets);

    if (signal.aborted) {
      return;
    }

    const current = targets.filter(({ playback, effect }) => {
      return readPlayback(effect.id) === playback;
    });

    playing = { targets: current, activity };

    const fadingPromises = current.map(async ({ playback, effect }) => {
      if (!signal.aborted) {
        await playback.play(effect.fadeIn);
      }
    });

    await Promise.all(fadingPromises);
  };

  const exit = (activity: SegmentActivity) => {
    if (playing?.activity !== activity) {
      return;
    }

    const { targets } = playing;

    playing = undefined;

    return stop(targets);
  };

  return {
    hasEffect,
    enter,
    exit,
  };
};
