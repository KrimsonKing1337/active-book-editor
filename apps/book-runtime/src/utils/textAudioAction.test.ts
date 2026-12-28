import {
  expect,
  test,
  vi,
} from 'vitest';

import { runTextAudioAction } from './textAudioAction';

test.each(['pause', 'stop'] as const)('%s cancels a restart waiting for the previous voice', async (command) => {
  let finishStop!: () => void;

  const stopping = new Promise<void>((resolve) => {
    finishStop = resolve;
  });

  const audio = {
    play: vi.fn(),
    pause: vi.fn(),
    stop: vi.fn(() => stopping),
  };

  const restarting = runTextAudioAction(audio, { command: 'play' });
  const halting = runTextAudioAction(audio, { command });

  finishStop();

  await restarting;
  await halting;

  expect(audio.play).not.toHaveBeenCalled();
});
