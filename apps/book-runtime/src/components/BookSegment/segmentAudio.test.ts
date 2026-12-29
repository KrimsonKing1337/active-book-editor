import {
  expect,
  test,
  vi,
} from 'vitest';

import type { AudioEffect } from '@active-book/types';

import { createSegmentAudio } from './segmentAudio';

const effect: AudioEffect<number> = {
  id: 'woods',
  src: '/tone.wav',
  lifetime: { type: 'range', range: [] },
  fadeIn: true,
  fadeOut: true,
};

const createActivity = (id: string) => {
  const controller = new AbortController();
  const activity = { id, signal: controller.signal };

  return { activity, abort: () => controller.abort() };
};

const deferredStop = () => {
  let finish!: () => void;

  const promise = new Promise<void>((resolve) => {
    finish = resolve;
  });

  return { promise, finish };
};

test('waits for the old stop, skips the intermediate effect and replays the shared effect', async () => {
  const fade = deferredStop();
  const audio = { stop: vi.fn<() => Promise<void>>(), play: vi.fn() };
  const skipped = { stop: vi.fn(), play: vi.fn() };
  const otherEffect = { ...effect, id: 'river' };

  audio.stop.mockResolvedValue(undefined);
  const player = createSegmentAudio((id) => id === effect.id ? audio : skipped);
  const a = createActivity('a');
  const b = createActivity('b');
  const c = createActivity('c');

  await player.enter(a.activity, [effect]);
  audio.stop.mockReturnValueOnce(fade.promise);

  a.abort();
  const exit = player.exit(a.activity);
  const enterB = player.enter(b.activity, [otherEffect]);
  b.abort();
  const enterC = player.enter(c.activity, [effect]);

  await Promise.resolve();
  expect(audio.play).toHaveBeenCalledExactlyOnceWith(true);
  expect(audio.stop).toHaveBeenLastCalledWith(true);

  fade.finish();
  await Promise.all([
    exit,
    enterB,
    enterC,
  ]);
  expect(skipped.stop).not.toHaveBeenCalled();
  expect(skipped.play).not.toHaveBeenCalled();
  expect(audio.play).toHaveBeenCalledTimes(2);
});

test('awaits the retired instance and ignores cleanup from the preceding visit on its successor', async () => {
  const previous = {
    stop: vi.fn(),
    play: vi.fn(),
    pendingFadeOut: Promise.resolve(false),
  };
  const replacement = {
    stop: vi.fn(),
    play: vi.fn(),
    pendingFadeOut: Promise.resolve(false),
  };

  let current = previous;

  const player = createSegmentAudio(() => current);
  const leaving = createActivity('leaving');
  const entering = createActivity('entering');

  await player.enter(leaving.activity, [effect]);
  current = replacement;
  leaving.abort();

  const fade = deferredStop();
  previous.pendingFadeOut = fade.promise.then(() => true);

  const exit = player.exit(leaving.activity);
  const enter = player.enter(entering.activity, [effect]);

  expect(previous.stop).toHaveBeenCalledExactlyOnceWith(true);
  expect(replacement.play).not.toHaveBeenCalled();

  fade.finish();
  await Promise.all([exit, enter]);
  await player.exit(leaving.activity);

  expect(replacement.stop).toHaveBeenCalledTimes(1);
  expect(replacement.play).toHaveBeenCalledExactlyOnceWith(true);
});

test('cancels the pending start when a visit ends during the initial stop', async () => {
  const stopped = deferredStop();
  const audio = { stop: vi.fn(() => stopped.promise), play: vi.fn() };
  const player = createSegmentAudio(() => audio);
  const leaving = createActivity('leaving');

  const enter = player.enter(leaving.activity, [effect]);

  leaving.abort();
  await player.exit(leaving.activity);
  stopped.finish();
  await enter;

  expect(audio.play).not.toHaveBeenCalled();
});

test('waits for a Core fade that takes over the outgoing stop', async () => {
  const fade = deferredStop();
  let pendingFadeOut: Promise<boolean> | undefined;
  const previous = {
    play: vi.fn(),
    stop: vi.fn(async () => {}),
    get pendingFadeOut() {
      return pendingFadeOut;
    },
  };
  const next = { play: vi.fn(), stop: vi.fn() };
  const nextEffect = { ...effect, id: 'river' };
  const player = createSegmentAudio((id) => id === effect.id ? previous : next);
  const leaving = createActivity('leaving');
  const entering = createActivity('entering');

  await player.enter(leaving.activity, [effect]);
  previous.stop.mockImplementationOnce(async () => {
    pendingFadeOut = fade.promise.then(() => true);
  });

  leaving.abort();
  const exit = player.exit(leaving.activity);
  const enter = player.enter(entering.activity, [nextEffect]);

  await Promise.resolve();
  expect(next.play).not.toHaveBeenCalled();

  fade.finish();
  await Promise.all([exit, enter]);
  expect(next.play).toHaveBeenCalledExactlyOnceWith(true);
});

test('stops the outgoing instance while its play operation is still pending', async () => {
  const started = deferredStop();
  const previous = { play: vi.fn(() => started.promise), stop: vi.fn() };
  const next = { play: vi.fn(), stop: vi.fn() };
  const nextEffect = { ...effect, id: 'river' };
  const player = createSegmentAudio((id) => id === effect.id ? previous : next);
  const leaving = createActivity('leaving');
  const entering = createActivity('entering');
  const enterPrevious = player.enter(leaving.activity, [effect]);

  await vi.waitFor(() => expect(previous.play).toHaveBeenCalledExactlyOnceWith(true));
  leaving.abort();

  const exit = player.exit(leaving.activity);
  await player.enter(entering.activity, [nextEffect]);

  expect(previous.stop).toHaveBeenCalledTimes(2);
  expect(next.play).toHaveBeenCalledExactlyOnceWith(true);

  started.finish();
  await Promise.all([exit, enterPrevious]);
});

test('waits for all outgoing fades before starting the next batch of audio effects', async () => {
  const lastFade = deferredStop();
  const rain = { ...effect, id: 'rain' };
  const leaves = { ...effect, id: 'leaves' };
  const forestPlayer = { play: vi.fn(), stop: vi.fn() };
  const rainPlayer = { play: vi.fn(), stop: vi.fn() };
  const leavesPlayer = { play: vi.fn(), stop: vi.fn() };
  const catalog = new Map([
    [effect.id, forestPlayer],
    [rain.id, rainPlayer],
    [leaves.id, leavesPlayer],
  ]);

  const player = createSegmentAudio((id) => catalog.get(id));
  const first = createActivity('first');
  const next = createActivity('next');

  await player.enter(first.activity, [effect, rain]);

  expect(forestPlayer.play).toHaveBeenCalledExactlyOnceWith(true);
  expect(rainPlayer.play).toHaveBeenCalledExactlyOnceWith(true);
  rainPlayer.stop.mockReturnValueOnce(lastFade.promise);

  first.abort();
  const exit = player.exit(first.activity);
  const enter = player.enter(next.activity, [leaves, effect]);

  expect(forestPlayer.stop).toHaveBeenCalledTimes(2);
  expect(rainPlayer.stop).toHaveBeenCalledTimes(2);
  expect(leavesPlayer.play).not.toHaveBeenCalled();

  lastFade.finish();
  await Promise.all([exit, enter]);

  expect(leavesPlayer.play).toHaveBeenCalledExactlyOnceWith(true);
  expect(forestPlayer.play).toHaveBeenCalledTimes(2);
  expect(rainPlayer.play).toHaveBeenCalledTimes(1);
});
