const TICK_SECONDS = 0.022;

function makeTick(context) {
  const length = Math.round(context.sampleRate * TICK_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let frame = 0; frame < length; frame++) {
    const time = frame / context.sampleRate;
    const envelope = Math.min(1, time * 1250) * Math.exp(-time * 240);
    const tap = Math.sin(2 * Math.PI * 1610 * time) + 0.45 * Math.sin(2 * Math.PI * 940 * time);
    samples[frame] = 0.12 * envelope * tap;
  }
  return buffer;
}

export function createQuartzTick({ playNative, AudioContext } = {}) {
  let context;
  let buffer;
  let previousSecond;

  function play() {
    if (playNative) {
      try {
        playNative();
      } catch {
        // The display keeps running if the audio bridge is unavailable.
      }
    } else if (context?.state === "running" && buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    }
  }

  return {
    async activate() {
      if (playNative || !AudioContext) return;
      try {
        context ??= new AudioContext();
        buffer ??= makeTick(context);
        if (context.state !== "running") await context.resume();
      } catch {
        // Browser audio stays silent if the current session does not allow playback.
      }
    },
    sample(instantMs, eligible) {
      if (!eligible) {
        previousSecond = undefined;
        return;
      }
      const second = Math.floor(instantMs / 1000);
      const advanced = previousSecond !== undefined && second > previousSecond;
      previousSecond = second;
      if (advanced) play();
    },
    reset() {
      previousSecond = undefined;
    },
  };
}
