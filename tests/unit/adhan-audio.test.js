import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createAdhanAudio } from "../../app/js/prayer/adhan-audio.js";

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

test("Alafasy uses only the separate imported recordings and leaves missing prayer types silent", async (t) => {
  const saved = {};
  const fileStore = {
    async read(id) {
      assert.equal(id, "alafasy");
      return { regular: null, fajr: null, ...saved };
    },
    async write(id, kind, file) {
      assert.equal(id, "alafasy");
      saved[kind] = file;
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
  const { audio, requests } = createHarness(undefined, fileStore);
  audio.select("alafasy");
  await setImmediate();
  assert.equal(audio.status, "adhanRecordingUnavailable");
  assert.deepEqual(audio.preview, { regular: false, fajr: false });
  assert.equal(audio.files.fajr.usesDefault, false);
  audio.play("fajr");
  assert.equal(requests.length, 0);

  audio.setFile("regular", new Blob(["regular fixture"], { type: "audio/mpeg" }));
  await setImmediate();
  assert.deepEqual(audio.preview, { regular: true, fajr: false });
  assert.equal(audio.scheduledRecording("dhuhr"), null);
  audio.play("fajr");
  assert.equal(requests.at(-1).action, "validate");
  audio.play("dhuhr");
  await setImmediate();
  assert.deepEqual(requests.at(-1), {
    action: "play", token: 1, audio: Buffer.from("regular fixture").toString("base64"),
  });

  audio.setFile("fajr", new Blob(["dawn fixture"], { type: "audio/mpeg" }));
  await setImmediate();
  const reloaded = createHarness(undefined, fileStore);
  reloaded.audio.select("alafasy");
  await setImmediate();
  assert.deepEqual(reloaded.audio.preview, { regular: true, fajr: true });
  assert.equal(reloaded.audio.scheduledRecording("fajr"), null);
  reloaded.audio.play("fajr");
  await setImmediate();
  assert.deepEqual(reloaded.requests.at(-1), {
    action: "play", token: 1, audio: Buffer.from("dawn fixture").toString("base64"),
  });

  reloaded.audio.setFile("fajr", null);
  await setImmediate();
  assert.deepEqual(reloaded.audio.preview, { regular: true, fajr: false });
});

test("mosque profiles that require imports do not play while their recordings are missing", async () => {
  for (const profile of ["madinah", "azhar", "jerusalem"]) {
    const { audio, requests } = createHarness();
    audio.select(profile);
    await setImmediate();

    assert.equal(audio.status, "adhanRecordingUnavailable", profile);
    assert.deepEqual(audio.preview, { regular: false, fajr: false }, profile);
    assert.equal(audio.files.fajr.usesDefault, false, profile);
    assert.equal(audio.scheduledRecording("dhuhr"), null, profile);
    assert.equal(audio.scheduledRecording("fajr"), null, profile);
    audio.play("dhuhr");
    audio.play("fajr");
    assert.deepEqual(requests, [], profile);
  }
});

test("an online voice uses the shared Fajr unless its own Fajr file has been saved", async () => {
  const profile = "islamhouse-034";
  const { audio } = createHarness();
  audio.select(profile);
  await setImmediate();
  assert.equal(audio.scheduledRecording("dhuhr"), "adhan-islamhouse-034.mp3");
  assert.equal(audio.scheduledRecording("fajr"), "adhan-fajr.mp3");

  const saved = new Blob(["imported dawn fixture"], { type: "audio/mpeg" });
  const { audio: reopened } = createHarness(undefined, {
    async read(id) {
      assert.equal(id, profile);
      return { regular: null, fajr: saved };
    },
  });
  reopened.select(profile);
  await setImmediate();
  assert.equal(reopened.scheduledRecording("dhuhr"), "adhan-islamhouse-034.mp3");
  assert.equal(reopened.scheduledRecording("fajr"), null);
  assert.equal(reopened.canPlay("fajr"), true);
  assert.equal(reopened.files.fajr.present, true);
});

test("Sami Diwali uses his Fajr recording and the Makkah recording for other prayers", async () => {
  const { audio } = createHarness();
  audio.select("islamhouse-019");
  await setImmediate();

  assert.equal(audio.scheduledRecording("fajr"), "adhan-islamhouse-019.mp3");
  assert.equal(audio.scheduledRecording("dhuhr"), "adhan-makkah.mp3");
});

test("the browser development harness loads only packaged audio for saved online choices", async (t) => {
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
    ["islamhouse-034", "adhan-makkah.mp3"],
    ["islamhouse-019", "adhan-makkah.mp3"],
    ["islamhouse-035", "adhan-islamhouse-035.mp3"],
  ];
  for (const [profile, regular] of cases) {
    fetch.mock.resetCalls();
    audio.select(profile);
    await setImmediate();
    audio.activate();
    await setImmediate();

    assert.equal(audio.status, "adhanReady", profile);
    assert.deepEqual(fetch.mock.calls.map(({ arguments: [url] }) => url.pathname.split("/").at(-1)),
      [regular, "adhan-fajr.mp3"], profile);
  }
});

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

test("direct scheduled playback keeps retrying through a longer interruption in the same minute", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_000 });
  let attempts = 0;
  const { audio, eventTarget, requests } = createHarness(async () => ++attempts < 5
    ? { ok: false, retry: true } : { ok: true });

  audio.play("fajr", { deadline: 60_000 });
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

  audio.play("fajr", { deadline: 60_000 });
  await setImmediate();
  audio.stop();
  t.mock.timers.tick(5_000);
  await setImmediate();
  assert.deepEqual(requests.map(({ action }) => action), ["play", "stop"]);

  t.mock.timers.setTime(60_000);
  audio.play("dhuhr", { deadline: 120_000 });
  await setImmediate();
  assert.equal(requests.at(-1).recording, "adhan-makkah.mp3");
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
