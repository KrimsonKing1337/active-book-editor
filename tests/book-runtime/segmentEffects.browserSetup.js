(() => {
  const { navigator, AudioBufferSourceNode } = globalThis;

  let grantCamera;

  const camera = new Promise((resolve) => {
    grantCamera = resolve;
  });
  const trace = {
    voices: [],
    motors: [],
    torch: [],
    cameras: 0,
    releasedTracks: 0,
    grantCamera: () => grantCamera(),
  };

  globalThis.segmentTrace = trace;
  Object.defineProperty(navigator, 'vibrate', {
    value: (duration) => {
      trace.motors.push(duration);

      return true;
    },
  });
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
    value: async () => {
      trace.cameras += 1;
      await camera;

      let enabled = false;

      const track = {
        readyState: 'live',
        getCapabilities: () => ({ torch: true }),
        getSettings: () => ({ torch: enabled }),
        applyConstraints: ({ advanced }) => {
          enabled = advanced[0].torch;
          trace.torch.push(enabled);
        },
        stop: () => {
          trace.releasedTracks += 1;
          track.readyState = 'ended';
        },
      };

      return { getTracks: () => [track], getVideoTracks: () => [track] };
    },
  });

  const tracked = new WeakMap();
  const { start, stop } = AudioBufferSourceNode.prototype;

  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.loop) {
      const [, offset = 0] = args;
      const voice = { stopped: false, offset };

      tracked.set(this, voice);
      trace.voices.push(voice);
    }

    return start.apply(this, args);
  };

  AudioBufferSourceNode.prototype.stop = function (...args) {
    const voice = tracked.get(this);

    if (voice) {
      voice.stopped = true;
    }

    return stop.apply(this, args);
  };
})();
