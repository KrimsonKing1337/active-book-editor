import {
  expect,
  test,
  vi,
} from 'vitest';

import { mainSelectors } from '@active-book/core/store/main';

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

test('only the latest pending restart can start the shared audio instance', async () => {
  const pending: Array<() => void> = [];
  const audio = {
    play: vi.fn(),
    pause: vi.fn(),
    stop: vi.fn(() => new Promise<void>((resolve) => {
      pending.push(resolve);
    })),
  };

  const first = runTextAudioAction(audio, { command: 'play' });
  const second = runTextAudioAction(audio, { command: 'play' });

  pending[1]();
  await second;
  const latestStarted = audio.play.mock.calls.length;

  pending[0]();
  await first;

  expect(latestStarted).toBe(1);
  expect(audio.play).toHaveBeenCalledTimes(1);
});

test('does not restart an audio instance after the initiating page visit ends', async () => {
  const visit = vi.spyOn(mainSelectors, 'visitId').mockReturnValueOnce(1).mockReturnValueOnce(2);
  const audio = {
    play: vi.fn(),
    pause: vi.fn(),
    stop: vi.fn(),
  };

  try {
    await runTextAudioAction(audio, { command: 'play' });

    expect(audio.play).not.toHaveBeenCalled();
  } finally {
    visit.mockRestore();
  }
});
