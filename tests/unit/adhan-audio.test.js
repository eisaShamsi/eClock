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

test("a scheduled adhan retries a transient native failure without changing its playback token", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  let starts = 0;
  const { audio, requests } = createHarness(async () => ++starts < 3
    ? { ok: false, retry: true } : { ok: true });

  const deadline = 60_000;
  audio.play("fajr", { deadline });
  await setImmediate();
  t.mock.timers.tick(1_000);
  await setImmediate();
  t.mock.timers.tick(4_000);
  await setImmediate();
  t.mock.timers.tick(60_000);
  await setImmediate();

  assert.equal(requests.length, 3);
  assert.deepEqual(requests[0], { action: "play", token: 1, deadline, recording: "adhan-fajr.mp3" });
  assert.deepEqual(requests[1], requests[0]);
  assert.deepEqual(requests[2], requests[0]);
  assert.equal(audio.playing, true);
  assert.equal(audio.status, "adhanReady");
});

test("stopping the adhan cancels a scheduled retry and preserves the next call", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  const { audio, requests } = createHarness(async ({ action, token }) => action === "play" && token === 1
    ? { ok: false, retry: true } : { ok: true });

  audio.play("fajr", { deadline: 60_000 });
  await setImmediate();
  audio.stop();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.deepEqual(requests.map(({ action }) => action), ["play", "stop"]);

  t.mock.timers.setTime(60_000);
  audio.play("dhuhr", { deadline: 120_000 });
  await setImmediate();
  assert.equal(requests.at(-1).recording, "adhan.mp3");
  assert.equal(audio.playing, true);
});

test("a transient failure after the retry window or during a preview is a single attempt", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  const { audio, requests } = createHarness(async () => ({ ok: false, retry: true }));

  audio.play("fajr", { deadline: 2_000 });
  await setImmediate();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.equal(requests.length, 1);
  assert.equal(audio.playing, false);

  audio.play("fajr", { preview: true });
  await setImmediate();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.equal(requests.length, 2);
  assert.equal(requests.at(-1).deadline, undefined);
});
