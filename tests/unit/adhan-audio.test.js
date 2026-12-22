import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createAdhanAudio } from "../../app/js/prayer/adhan-audio.js";
import { ADHAN_RECORDINGS } from "../../app/js/prayer/adhan-recordings.js";

function createHarness(send = async () => ({ ok: true }), fileStore = { read: async () => ({ regular: null, fajr: null }) }) {
  const requests = [];
  const eventTarget = new EventTarget();
  const audio = createAdhanAudio({
    fileStore,
    nativePlayback(request) {
      requests.push(request);
      return send(request);
    },
    eventTarget,
    onChange() {},
  });
  return { audio, eventTarget, requests };
}

test("only the selected three profiles are available and each uses its own recording", async () => {
  assert.deepEqual(ADHAN_RECORDINGS.map(({ id }) => id),
    ["ali-mulla", "abdulmajeed-yahya", "mishary-alafasy"]);
  const cases = [
    ["ali-mulla", "adhan-ali-mulla-regular.mp3", null],
    ["abdulmajeed-yahya", null, "adhan-abdulmajeed-yahya-fajr.mp3"],
    ["mishary-alafasy", "adhan-mishary-alafasy-regular.mp3", "adhan-mishary-alafasy-fajr.mp3"],
  ];
  for (const [profile, regular, fajr] of cases) {
    const { audio, requests } = createHarness();
    audio.select(profile);
    // Native bundled calls can be scheduled before local file loading completes.
    assert.equal(audio.scheduledRecording("dhuhr"), regular);
    assert.equal(audio.scheduledRecording("fajr"), fajr);
    await setImmediate();
    assert.deepEqual(audio.preview, { regular: Boolean(regular), fajr: Boolean(fajr) });
    if (!regular) audio.play("maghrib");
    if (!fajr) audio.play("fajr");
    assert.deepEqual(requests, []);
  }
});

test("a file added to an empty slot stays with the selected voice after reopening", async (t) => {
  const saved = {};
  const fileStore = {
    async read(id) {
      return { regular: null, fajr: null, ...(saved[id] ?? {}) };
    },
    async write(id, kind, file) {
      (saved[id] ??= {})[kind] = file;
    },
  };
  globalThis.FileReader = class extends EventTarget {
    async readAsDataURL(blob) {
      const bytes = Buffer.from(await blob.arrayBuffer());
      this.result = `data:${blob.type};base64,${bytes.toString("base64")}`;
      this.dispatchEvent(new Event("load"));
    }
  };
  t.after(() => { delete globalThis.FileReader; });
  const { audio } = createHarness(undefined, fileStore);
  audio.select("ali-mulla");
  await setImmediate();
  assert.equal(audio.files.fajr.editable, true);

  const file = new Blob(["Ali Fajr fixture"], { type: "audio/mpeg" });
  audio.setFile("fajr", file);
  await setImmediate();
  const reopened = createHarness(undefined, fileStore);
  reopened.audio.select("ali-mulla");
  await setImmediate();
  assert.equal(reopened.audio.files.fajr.present, true);
  assert.equal(reopened.audio.scheduledRecording("fajr"), null);
  reopened.audio.play("fajr");
  await setImmediate();
  assert.deepEqual(reopened.requests.at(-1), {
    action: "play", token: 1, audio: Buffer.from("Ali Fajr fixture").toString("base64"),
  });
  reopened.audio.select("abdulmajeed-yahya");
  await setImmediate();
  assert.equal(reopened.audio.files.fajr.present, false);
  assert.equal(reopened.audio.scheduledRecording("fajr"), "adhan-abdulmajeed-yahya-fajr.mp3");
});

test("the browser development harness loads only files belonging to the selected voice", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(new Uint8Array([1])));
  class AudioContext extends EventTarget {
    state = "running";
    async resume() {}
    async decodeAudioData(bytes) { return bytes; }
  }
  const audio = createAdhanAudio({
    AudioContext,
    fileStore: { read: async () => ({ regular: null, fajr: null }) },
    onChange() {},
  });

  const cases = [
    ["ali-mulla", ["adhan-ali-mulla-regular.mp3"]],
    ["abdulmajeed-yahya", ["adhan-abdulmajeed-yahya-fajr.mp3"]],
    ["mishary-alafasy", ["adhan-mishary-alafasy-regular.mp3", "adhan-mishary-alafasy-fajr.mp3"]],
  ];
  for (const [profile, recordings] of cases) {
    fetch.mock.resetCalls();
    audio.select(profile);
    await setImmediate();
    audio.activate();
    await setImmediate();

    assert.equal(audio.status, "adhanReady", profile);
    assert.deepEqual(fetch.mock.calls.map(({ arguments: [url] }) => url.pathname.split("/").at(-1)),
      recordings, profile);
  }
});

test("native adhan can play Fajr or a different regular recording after launch without Web Audio", async () => {
  const { audio, eventTarget, requests } = createHarness();
  audio.select("mishary-alafasy");
  await setImmediate();
  assert.equal(audio.status, "adhanReady");
  assert.deepEqual(audio.preview, { regular: true, fajr: true });

  audio.play("fajr", { preview: true });
  await setImmediate();
  const dawn = requests.at(-1);
  assert.equal(dawn.recording, "adhan-mishary-alafasy-fajr.mp3");
  audio.play("dhuhr");
  await setImmediate();
  const call = requests.at(-1);
  assert.equal(call.recording, "adhan-mishary-alafasy-regular.mp3");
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
  audio.play("dhuhr");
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
  audio.play("dhuhr", { deadline });
  await setImmediate();
  t.mock.timers.tick(1_000);
  await setImmediate();
  t.mock.timers.tick(4_000);
  await setImmediate();
  t.mock.timers.tick(60_000);
  await setImmediate();

  assert.equal(requests.length, 3);
  assert.deepEqual(requests[0], { action: "play", token: 1, deadline, recording: "adhan-mishary-alafasy-regular.mp3" });
  assert.deepEqual(requests[1], requests[0]);
  assert.deepEqual(requests[2], requests[0]);
  assert.equal(audio.playing, true);
  assert.equal(audio.status, "adhanReady");
});

test("direct scheduled playback keeps retrying through a longer interruption in the same minute", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  let attempts = 0;
  const { audio, eventTarget, requests } = createHarness(async () => ++attempts < 5
    ? { ok: false, retry: true } : { ok: true });

  audio.play("dhuhr", { deadline: 60_000 });
  await setImmediate();
  for (const delay of [1_000, 4_000, 4_000, 4_000]) {
    t.mock.timers.tick(delay);
    await setImmediate();
  }

  assert.equal(requests.length, 5);
  assert.ok(requests.every(request => request.token === requests[0].token));
  assert.equal(audio.playing, true);
  eventTarget.dispatchEvent(new CustomEvent("eclockadhanended", { detail: { token: requests[0].token, failed: true } }));
  assert.equal(audio.playing, false);
  assert.equal(audio.status, "adhanUnavailable");
});

test("stopping the adhan cancels a scheduled retry and preserves the next call", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  const { audio, requests } = createHarness(async ({ action, token }) => action === "play" && token === 1
    ? { ok: false, retry: true } : { ok: true });

  audio.play("dhuhr", { deadline: 60_000 });
  await setImmediate();
  audio.stop();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.deepEqual(requests.map(({ action }) => action), ["play", "stop"]);

  t.mock.timers.setTime(60_000);
  audio.play("dhuhr", { deadline: 120_000 });
  await setImmediate();
  assert.equal(requests.at(-1).recording, "adhan-mishary-alafasy-regular.mp3");
  assert.equal(audio.playing, true);
});

test("a transient failure after the retry window or during a preview is a single attempt", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  const { audio, requests } = createHarness(async () => ({ ok: false, retry: true }));

  audio.play("dhuhr", { deadline: 2_000 });
  await setImmediate();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.equal(requests.length, 1);
  assert.equal(audio.playing, false);

  audio.play("dhuhr", { preview: true });
  await setImmediate();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.equal(requests.length, 2);
  assert.equal(requests.at(-1).deadline, undefined);
});
