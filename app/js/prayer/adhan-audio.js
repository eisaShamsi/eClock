import { getAdhanRecording } from "./adhan-recordings.js";
import { ADHAN_PRAYERS } from "./adhan-timing.js";
import { createNativeAdhanAudio } from "./native-adhan-audio.js";

const DEFAULT_RECORDING = getAdhanRecording();

function createSelection(profile) {
  return { profile, files: { regular: null, fajr: null } };
}

function track({ profile, files }, kind) {
  return profile[kind] ?? files[kind];
}

function hasRecordingPair(selection) {
  return Boolean(track(selection, "regular") && track(selection, "fajr"));
}

export function createAdhanAudio({ AudioContext, fileStore, onChange, nativePlayback, eventTarget }) {
  const native = nativePlayback && createNativeAdhanAudio(nativePlayback, eventTarget, onChange);
  let context;
  let activated = false;
  let resumeAttempt = 0;
  let resumeFailed = false;
  let source;
  let selected = createSelection(DEFAULT_RECORDING);
  const selections = new Map();
  let schedulePreparation;
  let preparingSchedule = false;

  function status() {
    if (selected.reading || selected.saving || selected.decoding) return "adhanActivating";
    if (!hasRecordingPair(selected)) return "adhanRecordingUnavailable";
    if (native) {
      if (native.failed || schedulePreparation?.failed) return "adhanUnavailable";
      return schedulePreparation && !schedulePreparation.recordings ? "adhanActivating" : "adhanReady";
    }
    if (!AudioContext || resumeFailed || selected.decodeFailed) return "adhanUnavailable";
    if (selected.decoded && context.state === "running") return "adhanReady";
    return "adhanNeedsActivation";
  }

  function audioContext() {
    if (!context) {
      context = new AudioContext();
      context.addEventListener("statechange", onChange);
    }
    return context;
  }

  async function decode(trackSource) {
    if (!trackSource) return null;
    if (trackSource instanceof Blob) {
      return audioContext().decodeAudioData(await trackSource.arrayBuffer());
    }
    const url = new URL(`../../assets/audio/${trackSource}`, import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw new Error("Adhan audio is unavailable");
    return audioContext().decodeAudioData(await response.arrayBuffer());
  }

  function prepare(selection) {
    if (selected !== selection || !activated || selection.reading || selection.saving
        || selection.decoding || selection.decoded || selection.decodeFailed || !hasRecordingPair(selection)) return;

    const regular = track(selection, "regular");
    const fajr = track(selection, "fajr");
    const request = Promise.all([decode(regular), decode(fajr)]);
    selection.decoding = request;
    request.then(([regular, fajr]) => {
      if (selection.decoding === request) selection.decoded = { regular, fajr };
    }, () => {
      if (selection.decoding === request) selection.decodeFailed = true;
    }).finally(() => {
      if (selection.decoding !== request) return;
      selection.decoding = null;
      if (selected === selection) onChange();
    });
  }

  function recordingFor(name) {
    if (!ADHAN_PRAYERS.includes(name)) return null;
    return track(selected, name === "fajr" ? "fajr" : "regular");
  }

  function matchesSelectedPair(preparation) {
    return preparation?.selection === selected && !selected.reading && !selected.saving
      && preparation.regular === track(selected, "regular") && preparation.fajr === track(selected, "fajr");
  }

  async function registerScheduledFiles() {
    const preparation = schedulePreparation;
    if (preparingSchedule || !matchesSelectedPair(preparation) || preparation.recordings || preparation.failed) return;
    preparingSchedule = true;
    const isCurrent = () => schedulePreparation === preparation && matchesSelectedPair(preparation);
    try {
      const recordings = await native.prepareScheduledAudio(preparation.files, isCurrent);
      if (isCurrent()) {
        preparation.recordings = recordings;
        preparation.failed = !recordings;
      }
    } catch {
      if (isCurrent()) preparation.failed = true;
    } finally {
      preparingSchedule = false;
      if (isCurrent()) onChange();
      else void registerScheduledFiles();
    }
  }

  function prepareSchedule(enabled) {
    const regular = track(selected, "regular");
    const fajr = track(selected, "fajr");
    if (!enabled || !native || selected.reading || selected.saving || !regular || !fajr
        || (typeof regular === "string" && typeof fajr === "string")) {
      schedulePreparation = undefined;
      return;
    }
    if (matchesSelectedPair(schedulePreparation)) return;
    const files = {};
    if (typeof regular !== "string") files.regular = regular;
    if (typeof fajr !== "string") files.fajr = fajr;
    schedulePreparation = { selection: selected, regular, fajr, files };
    void registerScheduledFiles();
  }

  function canPreview(name) {
    const recording = recordingFor(name);
    return typeof recording === "string" || (!selected.reading && !selected.saving && Boolean(recording));
  }

  function canPlay(name) {
    if (!hasRecordingPair(selected)) return false;
    return native ? canPreview(name) : status() === "adhanReady" && Boolean(recordingFor(name));
  }

  function stop() {
    native?.stop();
    if (!source) return;
    const playing = source;
    source = null;
    playing.onended = null;
    playing.stop();
    playing.disconnect();
  }

  return {
    get status() { return status(); },
    get playing() { return native?.playing ?? Boolean(source); },
    get preview() { return native && { regular: canPreview("dhuhr"), fajr: canPreview("fajr") }; },
    prepareSchedule,
    scheduledRecording(name) {
      const regular = track(selected, "regular");
      const fajr = track(selected, "fajr");
      if (!regular || !fajr || !ADHAN_PRAYERS.includes(name)) return null;
      const recording = recordingFor(name);
      if (typeof regular === "string" && typeof fajr === "string") return recording;
      if (!matchesSelectedPair(schedulePreparation) || !schedulePreparation.recordings) return null;
      return typeof recording === "string" ? recording : schedulePreparation.recordings[name === "fajr" ? "fajr" : "regular"];
    },
    get fileFailed() { return Boolean(selected.fileFailed); },
    get files() {
      return {
        regular: { editable: !selected.reading && !selected.profile.regular, present: Boolean(selected.files.regular) },
        fajr: {
          editable: !selected.reading && !selected.profile.fajr,
          present: Boolean(selected.files.fajr),
        },
      };
    },
    select(id) {
      const profile = getAdhanRecording(id);
      if (profile.id === selected.profile.id && selections.has(profile.id)) return;
      schedulePreparation = undefined;
      stop();
      native?.clearError();
      selected.decoded = null;
      selected.decoding = null;
      selected.decodeFailed = false;
      const previous = selections.get(profile.id);
      if (previous) {
        selected = previous;
        prepare(previous);
        return;
      }

      const selection = createSelection(profile);
      selected = selection;
      selections.set(profile.id, selection);

      selection.reading = true;
      fileStore.read(profile.id).then((files) => {
        selection.files = files;
      }, () => {
        selection.fileFailed = true;
      }).finally(() => {
        selection.reading = false;
        if (selected !== selection) return;
        prepare(selection);
        onChange();
      });
    },
    setFile(kind, file) {
      const selection = selected;
      if (!Object.hasOwn(selection.files, kind) || selection.profile[kind] || selection.reading) return;

      const request = (selection.saving ?? Promise.resolve()).then(async () => {
        selection.fileFailed = false;
        try {
          const blob = file?.slice(0, file.size, file.type) ?? null;
          if (blob && native) {
            if (!(await native.validate(blob))) throw new Error("Unsupported adhan recording");
          } else if (blob) {
            await decode(blob);
          }
          await fileStore.write(selection.profile.id, kind, blob);
          if (selected === selection) {
            stop();
            native?.clearError();
          }
          selection.files[kind] = blob;
          selection.decoded = null;
          selection.decoding = null;
          selection.decodeFailed = false;
        } catch {
          selection.fileFailed = true;
        }
      });
      selection.saving = request;
      onChange();
      request.then(() => {
        if (selection.saving !== request) return;
        selection.saving = null;
        if (selected === selection) {
          prepare(selection);
          onChange();
        }
      });
    },
    activate() {
      if (native || !AudioContext || selected.reading || selected.saving || !hasRecordingPair(selected)
          || status() === "adhanReady") return;
      const attempt = ++resumeAttempt;
      resumeFailed = false;
      selected.decodeFailed = false;
      try {
        // Resume during the Settings gesture, before fetching the selected recordings.
        audioContext().resume().then(onChange, () => {
          if (attempt === resumeAttempt) {
            resumeFailed = true;
            onChange();
          }
        });
        activated = true;
        prepare(selected);
      } catch {
        resumeFailed = true;
      }
      onChange();
    },
    canPlay,
    play(name, { preview = false, startsAt, deadline } = {}) {
      if (!(preview && native ? canPreview(name) : canPlay(name))) return;
      if (native) {
        native.play(recordingFor(name), { preview, startsAt, deadline });
        return;
      }
      const buffer = name === "fajr" ? selected.decoded.fajr : selected.decoded.regular;
      if (!buffer) return;
      stop();

      let next;
      try {
        next = context.createBufferSource();
        next.buffer = buffer;
        next.connect(context.destination);
        next.onended = () => {
          next.disconnect();
          if (source === next) {
            source = null;
            onChange();
          }
        };
        next.start();
        source = next;
      } catch {
        next?.disconnect();
        selected.decodeFailed = true;
        onChange();
      }
    },
    stop,
  };
}
