const RECORDINGS = {
  regular: new URL("../../assets/audio/adhan.mp3", import.meta.url),
  fajr: new URL("../../assets/audio/adhan-fajr.mp3", import.meta.url),
};

export function createAdhanAudio({ AudioContext, onChange }) {
  let context;
  let recordings;
  let source;
  let loading = false;
  let failed = false;
  let activation = 0;

  function status() {
    if (!AudioContext || failed) return "adhanUnavailable";
    if (loading) return "adhanActivating";
    if (recordings && context.state === "running") return "adhanReady";
    return "adhanNeedsActivation";
  }

  function reportFailure() {
    failed = true;
    onChange();
  }

  async function loadRecording(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Adhan audio is unavailable");
    return context.decodeAudioData(await response.arrayBuffer());
  }

  function stop() {
    if (!source) return;
    const playing = source;
    source = null;
    playing.onended = null;
    playing.stop();
    playing.disconnect();
  }

  return {
    get status() { return status(); },
    activate() {
      if (!AudioContext || loading || status() === "adhanReady") return;
      const attempt = ++activation;
      failed = false;

      try {
        if (!context) {
          context = new AudioContext();
          context.addEventListener("statechange", onChange);
        }
        // Call resume during the Settings gesture, before fetching or decoding.
        context.resume().then(onChange, () => {
          if (attempt === activation) reportFailure();
        });
      } catch {
        reportFailure();
        return;
      }

      if (!recordings) {
        loading = true;
        Promise.all([loadRecording(RECORDINGS.regular), loadRecording(RECORDINGS.fajr)])
          .then(([regular, fajr]) => { recordings = { regular, fajr }; })
          .catch(() => { failed = true; })
          .finally(() => {
            loading = false;
            onChange();
          });
      }
      onChange();
    },
    play(name) {
      if (status() !== "adhanReady") return;
      stop();

      let next;
      try {
        next = context.createBufferSource();
        next.buffer = name === "fajr" ? recordings.fajr : recordings.regular;
        next.connect(context.destination);
        next.onended = () => {
          next.disconnect();
          if (source === next) source = null;
        };
        next.start();
        source = next;
      } catch {
        next?.disconnect();
        reportFailure();
      }
    },
    stop,
  };
}
