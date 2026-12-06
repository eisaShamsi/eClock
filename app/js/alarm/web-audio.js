import { ALARM_TONES } from "./tones.js";

export function createWebAlarmAudio({ Audio = globalThis.Audio, onChange = () => {} } = {}) {
  let audio;
  let loadedTone;
  let generation = 0;
  let alarmRequested = false;
  let playing = false;

  function setPlaying(value) {
    if (playing === value) return;
    playing = value;
    onChange();
  }

  function stop() {
    generation += 1;
    alarmRequested = false;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Some media elements cannot seek before a resource is ready.
      }
    }
    setPlaying(false);
  }

  async function start(tone, loop) {
    if (!Object.hasOwn(ALARM_TONES, tone) || typeof Audio !== "function" || (!loop && alarmRequested)) return false;

    stop();
    const request = generation;
    alarmRequested = loop;
    try {
      if (!audio) {
        audio = new Audio();
        audio.addEventListener("error", () => {
          loadedTone = undefined;
          stop();
        });
      }
      if (tone !== loadedTone) {
        audio.src = ALARM_TONES[tone];
        loadedTone = tone;
      }
      audio.loop = loop;
      await audio.play();
    } catch {
      if (generation === request) stop();
      return false;
    }
    if (generation !== request) return false;
    if (loop) setPlaying(true);
    return true;
  }

  return {
    preview: tone => start(tone, false),
    play: tone => start(tone, true),
    stop,
    get playing() { return playing; },
  };
}
