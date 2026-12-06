import assert from "node:assert/strict";
import test from "node:test";
import { createDeviceLocation } from "../../app/js/location/device-location.js";

test("location requires enablement and ignores stale responses after disabling", () => {
  const requests = [];
  const location = createDeviceLocation({
    getCurrentPosition(resolve, reject) { requests.push({ resolve, reject }); },
  }, () => {});

  location.request();
  assert.equal(requests.length, 0);
  location.setEnabled(true);
  location.request();
  location.request();
  assert.equal(requests.length, 1);
  location.setEnabled(false);
  location.setEnabled(true);
  location.request();
  requests[0].resolve({ coords: { latitude: 40, longitude: -74 } });
  assert.equal(location.state.status, "locating");
  requests[1].resolve({ coords: { latitude: 25.2, longitude: 55.3, altitude: null } });
  assert.deepEqual(location.state.position, { latitude: 25.2, longitude: 55.3, elevation: 0 });
  location.setEnabled(false);
  assert.equal(location.state.position, null);
});

test("a permission refusal and invalid coordinates never produce a usable position", () => {
  const requests = [];
  const location = createDeviceLocation({
    getCurrentPosition(resolve, reject) { requests.push({ resolve, reject }); },
  }, () => {});
  location.setEnabled(true);
  location.request();
  requests[0].reject({ code: 1 });
  assert.equal(location.state.status, "locationDenied");
  location.request();
  requests[1].resolve({ coords: { latitude: 100, longitude: 55 } });
  assert.equal(location.state.status, "locationUnavailable");
  assert.equal(location.state.position, null);
});

test("a manual choice clears a pending location while keeping prayers enabled", () => {
  let resolve;
  const location = createDeviceLocation({
    getCurrentPosition(callback) { resolve = callback; },
  }, () => {});
  location.setEnabled(true);
  location.request();
  location.clear();
  resolve({ coords: { latitude: 25.2, longitude: 55.3, altitude: null } });
  assert.deepEqual(location.state, { enabled: true, status: "idle", position: null });
});

test("a foreground restoration requests an already-authorized fix without a prompt", () => {
  const requests = [];
  const location = createDeviceLocation({
    getCurrentPosition(resolve, reject, options) { requests.push({ resolve, reject, options }); },
  }, () => {});
  location.setEnabled(true);
  location.request({ allowPrompt: false });
  assert.equal(requests[0].options.allowPrompt, false);
  requests[0].reject({ code: 2 });

  location.request({ allowPrompt: false });
  requests[1].resolve({ coords: { latitude: 25.2, longitude: 55.3 } });
  assert.equal(location.state.status, "ready");
  location.request();
  assert.equal(requests[2].options.allowPrompt, undefined);
});
