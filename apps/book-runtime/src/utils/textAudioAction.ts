import type {
  AudioEffect,
  BookAudioCommand,
  BookAudioController,
} from '@active-book/types';

import { store } from '@active-book/core/store';
import { mainSelectors } from '@active-book/core/store/main';

type AudioPlayback = Pick<BookAudioController, BookAudioCommand>;

type TextAudioActionOptions = {
  command: BookAudioCommand;
  effect?: AudioEffect<number>;
};

// Multiple phrases can control the same audio instance.
const pendingRestarts = new WeakMap<AudioPlayback, object>();

export const runTextAudioAction = async (audio: AudioPlayback, { command, effect }: TextAudioActionOptions) => {
  if (command !== 'play') {
    pendingRestarts.delete(audio);

    await audio[command](effect?.fadeOut);

    return;
  }

  const restart = {};
  const visitId = mainSelectors.visitId(store.getState());

  pendingRestarts.set(audio, restart);

  // Stop immediately, and wait for Core if the previous start still holds the playback lock.
  await audio.stop();

  if (pendingRestarts.get(audio) !== restart) {
    return;
  }

  pendingRestarts.delete(audio);

  if (mainSelectors.visitId(store.getState()) !== visitId) {
    return;
  }

  await audio.play(effect?.fadeIn);
};
