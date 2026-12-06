import assert from "node:assert/strict";
import test from "node:test";
import { ALARM_TONES, DEFAULT_ALARM_TONE } from "../../app/js/alarm/tones.js";
import { createWebAlarmAudio } from "../../app/js/alarm/web-audio.js";

function audioFixture(play = () => Promise.resolve()) {
  const calls = [];
  const changes = [];
  const elements = [];
  class MockAudio extends EventTarget {
    constructor() {
      super();
      elements.push(this);
    }

    play() {
      calls.push({ src: this.src, loop: this.loop });
      return play();
    }

    pause() {
      calls.push("pause");
    }
  }

  const audio = createWebAlarmAudio({ Audio: MockAudio, onChange: () => changes.push(audio.playing) });
  return { audio, calls, changes, elements };
}

test("previews once, reuses the element for looping playback, and stops only on request", async () => {
  const { audio, calls, changes, elements } = audioFixture();
  const tone = DEFAULT_ALARM_TONE;
  assert.equal(await audio.preview(tone), true);
  assert.equal(audio.playing, false);
  assert.equal(await audio.play(tone), true);
  assert.equal(audio.playing, true);
  assert.equal(await audio.preview("rising-chime"), false);
  assert.deepEqual(calls, [{ src: ALARM_TONES[tone], loop: false }, "pause", { src: ALARM_TONES[tone], loop: true }]);
  assert.equal(elements.length, 1);

  audio.stop();
  assert.equal(audio.playing, false);
  assert.equal(elements[0].currentTime, 0);
  assert.deepEqual(changes, [true, false]);
});

test("reports autoplay refusal and can recover on a subsequent trusted preview", async () => {
  let attempts = 0;
  const { audio, changes } = audioFixture(() => {
    attempts += 1;
    return attempts === 1 ? Promise.reject(new Error("Autoplay blocked")) : Promise.resolve();
  });
  assert.equal(await audio.play("digital-beep"), false);
  assert.equal(audio.playing, false);
  assert.equal(await audio.preview("digital-beep"), true);
  assert.equal(await audio.play("digital-beep"), true);
  assert.deepEqual(changes, [true]);
});

test("stopping an alarm cancels a pending play completion", async () => {
  let release;
  const { audio, changes } = audioFixture(() => new Promise(resolve => { release = resolve; }));
  const pending = audio.play("rising-chime");
  assert.equal(await audio.preview("twin-bell"), false);
  audio.stop();
  release();
  assert.equal(await pending, false);
  assert.equal(audio.playing, false);
  assert.deepEqual(changes, []);
});

test("rejects an unknown tone without changing a playing alarm and handles later media errors", async () => {
  const { audio, elements, changes } = audioFixture();
  assert.equal(await audio.play("rising-chime"), true);
  assert.equal(await audio.play("__proto__"), false);
  assert.equal(audio.playing, true);
  elements[0].dispatchEvent(new Event("error"));
  assert.equal(audio.playing, false);
  assert.deepEqual(changes, [true, false]);
});
