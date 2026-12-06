import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createAdhanAudio } from "../../app/js/prayer/adhan-audio.js";

function createHarness(send = async () => ({ ok: true })) {
  const requests = [];
  const eventTarget = new EventTarget();
  const audio = createAdhanAudio({
    fileStore: { read: async () => ({ regular: null, fajr: null }) },
    nativePlayback(request) {
      requests.push(request);
      return send(request);
    },
    eventTarget,
    onChange() {},
  });
  return { audio, eventTarget, requests };
}

test("native adhan can play Fajr or a different regular recording after launch without Web Audio", async () => {
  const { audio, eventTarget, requests } = createHarness();
  audio.select("makkah");
  await setImmediate();
  assert.equal(audio.status, "adhanReady");
  assert.deepEqual(audio.preview, { regular: true, fajr: true });

  audio.play("fajr", { preview: true });
  await setImmediate();
  const dawn = requests.at(-1);
  assert.equal(dawn.recording, "adhan-fajr.mp3");
  audio.play("dhuhr");
  await setImmediate();
  const call = requests.at(-1);
  assert.equal(call.recording, "adhan-makkah.mp3");
  assert.deepEqual(requests.at(-2), { action: "stop", token: dawn.token });

  audio.play("fajr", { preview: true });
  assert.equal(requests.at(-1), call);
  eventTarget.dispatchEvent(new CustomEvent("eclockadhanended", { detail: { token: dawn.token } }));
  assert.equal(audio.playing, true);
  eventTarget.dispatchEvent(new CustomEvent("eclockadhanended", { detail: { token: call.token } }));
  assert.equal(audio.playing, false);
});

test("native adhan handles a rejected start and allows the next call", async () => {
  let starts = 0;
  const { audio, requests } = createHarness(async ({ action }) => ({ ok: action !== "play" || ++starts > 1 }));
  audio.play("fajr");
  await setImmediate();
  assert.equal(audio.playing, false);
  assert.equal(audio.status, "adhanUnavailable");
  assert.equal(audio.canPlay("dhuhr"), true);

  audio.play("dhuhr");
  await setImmediate();
  const call = requests.at(-1);
  assert.equal(audio.status, "adhanReady");
  assert.equal(audio.playing, true);
  audio.stop();
  await setImmediate();
  assert.deepEqual(requests.at(-1), { action: "stop", token: call.token });
  assert.equal(audio.playing, false);
});
