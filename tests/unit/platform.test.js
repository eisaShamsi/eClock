import assert from "node:assert/strict";
import test from "node:test";
import { createPlatform } from "../../app/js/platform.js";
import { LOCALES } from "../../app/js/i18n/locales.js";
import { applicationMessagesFor } from "../../app/locales/application.js";

test("the iPad bridge reads packaged version and requests location on demand", async () => {
  const requests = [];
  const coords = { latitude: 24.45, longitude: 54.65, altitude: 12 };
  const platform = createPlatform({
    eClockNative: { version: "1.0.0", build: "7" },
    webkit: { messageHandlers: { eClockLocation: {
      async postMessage(message) {
        requests.push(message);
        return message.action === "status" ? { state: "prompt" } : { coords };
      },
    } } },
  });

  assert.equal(platform.native, true);
  assert.equal(platform.version, "1.0.0");
  assert.equal(platform.build, "7");
  assert.equal(await platform.locationPermission(), "prompt");
  assert.deepEqual(requests, [{ action: "status" }]);
  const result = await new Promise((resolve, reject) => platform.geolocation.getCurrentPosition(resolve, reject));
  assert.deepEqual(result.coords, coords);
  assert.deepEqual(requests.at(-1), { action: "request" });
});

test("a native refusal and a bridge failure map to geolocation errors", async () => {
  const outcomes = [
    { postMessage: async () => ({ code: 1 }), expected: 1 },
    { postMessage: async () => { throw new Error("Unavailable"); }, expected: 2 },
  ];
  for (const { postMessage, expected } of outcomes) {
    const platform = createPlatform({
      eClockNative: {},
      webkit: { messageHandlers: { eClockLocation: { postMessage } } },
    });
    const result = await new Promise((resolve, reject) => platform.geolocation.getCurrentPosition(reject, resolve));
    assert.deepEqual(result, { code: expected });
  }
});

test("the web development entry uses the browser's own location interfaces", async () => {
  const geolocation = {};
  const platform = createPlatform({
    navigator: { geolocation, permissions: { query: async () => ({ state: "granted" }) } },
  });
  assert.equal(platform.native, false);
  assert.equal(platform.geolocation, geolocation);
  assert.equal(await platform.locationPermission(), "granted");
  assert.equal(platform.setKeepAwake, undefined);
});

test("the native keep-awake bridge sends the initial and changed selections", () => {
  const requests = [];
  const platform = createPlatform({
    eClockNative: {},
    webkit: { messageHandlers: { eClockStayAwake: {
      postMessage(keepAwake) { requests.push(keepAwake); },
    } } },
  });
  platform.setKeepAwake(true);
  platform.setKeepAwake(true);
  platform.setKeepAwake(false);
  platform.setKeepAwake(false);
  platform.setKeepAwake(true);
  assert.deepEqual(requests, [true, false, true]);
  assert.doesNotThrow(() => createPlatform({ eClockNative: {} }).setKeepAwake(true));
});

test("all installed packs label app information, privacy, and restore defaults", () => {
  const arabic = applicationMessagesFor("ar-AE");
  for (const { locale } of LOCALES) {
    const pack = applicationMessagesFor(locale);
    assert.deepEqual(Object.keys(pack), Object.keys(arabic));
    assert.ok(Object.values(pack).every((value) => typeof value === "string" && value.length > 0));
    if (locale !== "ar-AE") assert.notDeepEqual(pack, arabic, locale);
  }
});
