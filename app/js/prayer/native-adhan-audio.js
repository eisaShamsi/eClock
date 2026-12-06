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
    playback = null;
    onChange();
  });

  function stop() {
    if (!playback) return;
    const { token } = playback;
    playback = null;
    Promise.resolve().then(() => send({ action: "stop", token })).catch(() => {});
  }

  return {
    get playing() { return playback !== null; },
    get failed() { return failed; },
    clearError() { failed = false; },
    async validate(recording) {
      const payload = await recordingPayload(recording);
      return (await send({ action: "validate", ...payload }))?.ok === true;
    },
    async play(recording, preview) {
      if (preview && playback && !playback.preview) return;
      stop();
      const pending = { token: ++nextToken, preview };
      playback = pending;
      failed = false;
      try {
        const payload = await recordingPayload(recording);
        if (playback !== pending) return;
        if (!(await send({ action: "play", token: pending.token, ...payload }))?.ok) {
          throw new Error("The iPad could not play this adhan recording");
        }
      } catch {
        if (playback !== pending) return;
        playback = null;
        failed = true;
      }
      onChange();
    },
    stop,
  };
}
