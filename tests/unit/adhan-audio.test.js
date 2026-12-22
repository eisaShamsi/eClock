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

function mockFileReader(t, beforeRead = () => {}) {
  globalThis.FileReader = class extends EventTarget {
    async readAsDataURL(blob) {
      await beforeRead(blob);
      const bytes = Buffer.from(await blob.arrayBuffer());
      this.result = `data:${blob.type};base64,${bytes.toString("base64")}`;
      this.dispatchEvent(new Event("load"));
    }
  };
  t.after(() => { delete globalThis.FileReader; });
}

test("an incomplete voice can preview its file but cannot schedule any prayer", async () => {
  assert.deepEqual(ADHAN_RECORDINGS.map(({ id }) => id),
    ["ali-mulla", "abdulmajeed-yahya", "mishary-alafasy"]);
  const cases = [
    ["ali-mulla", "dhuhr", "adhan-ali-mulla-regular.mp3", { regular: true, fajr: false }],
    ["abdulmajeed-yahya", "fajr", "adhan-abdulmajeed-yahya-fajr.mp3", { regular: false, fajr: true }],
  ];
  for (const [profile, prayer, recording, preview] of cases) {
    const { audio, requests } = createHarness();
    audio.select(profile);
    assert.equal(audio.scheduledRecording(prayer), null);
    await setImmediate();
    assert.equal(audio.status, "adhanRecordingUnavailable");
    assert.deepEqual(audio.preview, preview);
    assert.equal(audio.scheduledRecording(prayer), null);
    assert.equal(audio.canPlay(prayer), false);
    audio.play(prayer);
    assert.deepEqual(requests, []);
    audio.play(prayer, { preview: true });
    await setImmediate();
    assert.deepEqual(requests.at(-1), { action: "play", token: 1, recording });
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
  mockFileReader(t);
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
  reopened.audio.setFile("fajr", null);
  await setImmediate();
  assert.equal(reopened.audio.status, "adhanRecordingUnavailable");
  assert.equal(reopened.audio.scheduledRecording("dhuhr"), null);
  reopened.audio.select("abdulmajeed-yahya");
  await setImmediate();
  assert.equal(reopened.audio.files.fajr.present, false);
  assert.equal(reopened.audio.scheduledRecording("fajr"), null);
});

test("the native schedule uses the complete selected voice after registering any imported slot", async (t) => {
  mockFileReader(t);
  const aliFajr = new Blob(["Ali Fajr"], { type: "audio/mpeg" });
  const surayhiRegular = new Blob(["Al-Surayhi regular"], { type: "audio/mpeg" });
  const cases = [
    { profile: "ali-mulla", files: { fajr: aliFajr }, fajr: "native-ali-fajr", regular: "adhan-ali-mulla-regular.mp3" },
    { profile: "abdulmajeed-yahya", files: { regular: surayhiRegular },
      fajr: "adhan-abdulmajeed-yahya-fajr.mp3", regular: "native-surayhi-regular" },
    { profile: "mishary-alafasy", files: {},
      fajr: "adhan-mishary-alafasy-fajr.mp3", regular: "adhan-mishary-alafasy-regular.mp3" },
  ];
  for (const { profile, files, fajr, regular } of cases) {
    const importedKind = Object.keys(files)[0];
    const { audio, requests } = createHarness(async () => ({
      ok: true, recordings: { [importedKind]: importedKind === "fajr" ? fajr : regular },
    }), {
      async read(id) {
        assert.equal(id, profile);
        return { regular: null, fajr: null, ...files };
      },
    });
    audio.select(profile);
    await setImmediate();
    audio.prepareSchedule(true);
    if (importedKind) {
      assert.equal(audio.status, "adhanActivating", profile);
      assert.equal(audio.scheduledRecording("fajr"), null);
      assert.equal(audio.scheduledRecording("dhuhr"), null);
    }
    await setImmediate();
    audio.prepareSchedule(true);
    assert.equal(audio.status, "adhanReady", profile);
    assert.equal(audio.scheduledRecording("fajr"), fajr);
    for (const prayer of ["dhuhr", "asr", "maghrib", "isha"]) {
      assert.equal(audio.scheduledRecording(prayer), regular);
    }
    assert.equal(audio.scheduledRecording("sunrise"), null);
    assert.equal(audio.canPlay("sunrise"), false);
    const expected = importedKind ? [{ action: "prepareScheduledAudio", files: {
      [importedKind]: Buffer.from(await files[importedKind].arrayBuffer()).toString("base64"),
    } }] : [];
    assert.deepEqual(requests, expected);
  }
});

test("a stale selected recording cannot register after its file serialization finishes", async (t) => {
  const ali = new Blob(["Ali Fajr"], { type: "audio/mpeg" });
  const surayhi = new Blob(["Al-Surayhi regular"], { type: "audio/mpeg" });
  const staleRead = Promise.withResolvers();
  mockFileReader(t, file => file === ali ? staleRead.promise : undefined);
  const { audio, requests } = createHarness(async () => ({ ok: true, recordings: { regular: "current" } }), {
    async read(id) {
      return id === "ali-mulla" ? { regular: null, fajr: ali } : { regular: surayhi, fajr: null };
    },
  });
  audio.select("ali-mulla");
  await setImmediate();
  audio.prepareSchedule(true);
  audio.select("abdulmajeed-yahya");
  await setImmediate();
  audio.prepareSchedule(true);
  assert.deepEqual(requests, []);
  staleRead.resolve();
  await setImmediate();
  assert.deepEqual(requests, [{ action: "prepareScheduledAudio", files: {
    regular: Buffer.from("Al-Surayhi regular").toString("base64"),
  } }]);
  assert.equal(audio.scheduledRecording("fajr"), "adhan-abdulmajeed-yahya-fajr.mp3");
  assert.equal(audio.scheduledRecording("dhuhr"), "current");
});

test("a failed import registration keeps the entire native schedule unavailable", async (t) => {
  mockFileReader(t);
  const { audio, requests } = createHarness(async () => ({ ok: true, recordings: {} }), {
    async read() { return { regular: null, fajr: new Blob(["Ali Fajr"], { type: "audio/mpeg" }) }; },
  });
  audio.select("ali-mulla");
  await setImmediate();
  audio.prepareSchedule(true);
  await setImmediate();
  audio.prepareSchedule(true);
  assert.equal(audio.status, "adhanUnavailable");
  assert.equal(audio.scheduledRecording("fajr"), null);
  assert.equal(audio.scheduledRecording("dhuhr"), null);
  assert.deepEqual(requests.map(({ action }) => action), ["prepareScheduledAudio"]);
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
    ["ali-mulla", []],
    ["abdulmajeed-yahya", []],
    ["mishary-alafasy", ["adhan-mishary-alafasy-regular.mp3", "adhan-mishary-alafasy-fajr.mp3"]],
  ];
  for (const [profile, recordings] of cases) {
    fetch.mock.resetCalls();
    audio.select(profile);
    await setImmediate();
    audio.activate();
    await setImmediate();

    assert.equal(audio.status, recordings.length ? "adhanReady" : "adhanRecordingUnavailable", profile);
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

test("native direct fallback accepts only the explicitly timed first second", async (t) => {
  const startsAt = 60_000;
  const deadline = startsAt + 1_000;
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: startsAt - 1 });
  const { audio, requests } = createHarness();

  audio.play("dhuhr", { startsAt, deadline });
  await setImmediate();
  assert.deepEqual(requests, []);

  t.mock.timers.setTime(startsAt);
  audio.play("dhuhr", { startsAt, deadline });
  await setImmediate();
  assert.deepEqual(requests, [{ action: "play", token: 2, startsAt, deadline, recording: "adhan-mishary-alafasy-regular.mp3" }]);

  t.mock.timers.setTime(deadline);
  audio.play("dhuhr", { startsAt, deadline });
  await setImmediate();
  assert.deepEqual(requests.map(({ action }) => action), ["play", "stop"]);
});
