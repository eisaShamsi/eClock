const RETRY_DELAYS = [1_000, 4_000];

function recordingPayload(recording) {
  if (typeof recording === "string") return Promise.resolve({ recording });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const data = reader.result;
      resolve({ audio: data.slice(data.indexOf(",") + 1) });
    }, { once: true });
    reader.addEventListener("error", () => reject(reader.error), { once: true });
    reader.readAsDataURL(recording);
  });
}

export function createNativeAdhanAudio(send, eventTarget, onChange) {
  let nextToken = 0;
  let playback = null;
  let failed = false;

  eventTarget.addEventListener("eclockadhanended", ({ detail }) => {
    if (!playback || detail?.token !== playback.token) return;
    clearTimeout(playback.retryTimer);
    playback = null;
    failed = detail.failed === true;
    onChange();
  });

  function stop() {
    if (!playback) return;
    const { token } = playback;
    clearTimeout(playback.retryTimer);
    playback = null;
    Promise.resolve().then(() => send({ action: "stop", token })).catch(() => {});
  }

  function fail(pending) {
    if (playback !== pending) return;
    playback = null;
    failed = true;
    onChange();
  }

  async function start(pending, payload, attempt = 0) {
    if (playback !== pending) return;
    const { token, deadline } = pending;
    const now = Date.now();
    if (deadline !== undefined && (now < deadline - 60_000 || now >= deadline)) {
      fail(pending);
      return;
    }

    try {
      const response = await send({ action: "play", token, ...payload,
        ...(deadline === undefined ? {} : { deadline }) });
      if (playback !== pending) return;
      if (response?.ok === true) {
        onChange();
        return;
      }
      const delay = RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)];
      if (response?.retry === true && deadline !== undefined
          && Date.now() + delay < deadline) {
        pending.retryTimer = setTimeout(() => start(pending, payload, attempt + 1), delay);
        return;
      }
    } catch {
      // A lost reply cannot distinguish an unstarted call from one already playing.
    }
    fail(pending);
  }

  return {
    get playing() { return playback !== null; },
    get failed() { return failed; },
    clearError() { failed = false; },
    async validate(recording) {
      const payload = await recordingPayload(recording);
      return (await send({ action: "validate", ...payload }))?.ok === true;
    },
    async play(recording, preview, deadline) {
      if (preview && playback && !playback.preview) return;
      stop();
      const pending = { token: ++nextToken, preview, deadline };
      playback = pending;
      failed = false;
      try {
        const payload = await recordingPayload(recording);
        await start(pending, payload);
      } catch {
        fail(pending);
      }
    },
    stop,
  };
}
