import assert from "node:assert/strict";
import test from "node:test";
import { createRoomDimming, dimmingFactor } from "../../app/js/ui/room-dimming.js";

function fakeRoot() {
  return {
    dimmed: false,
    properties: new Map(),
    toggleAttribute(name, value) {
      assert.equal(name, "data-room-dim");
      this.dimmed = value;
    },
    get style() {
      return {
        setProperty: (name, value) => this.properties.set(name, value),
        removeProperty: (name) => this.properties.delete(name),
      };
    },
  };
}

test("low device brightness dims smoothly down to a fixed floor", () => {
  assert.equal(dimmingFactor(0), 0.70);
  assert.equal(dimmingFactor(0.175), 0.85);
  for (const unmodified of [0.35, 1, null, undefined, -1, NaN, Infinity]) {
    assert.equal(dimmingFactor(unmodified), 1);
  }
});

test("native dimming follows brightness updates only while enabled", () => {
  const root = fakeRoot();
  const themeOverrides = [];
  let onBrightnessChange;
  const host = {
    addEventListener(name, handler) {
      assert.equal(name, "eclockbrightnesschange");
      onBrightnessChange = handler;
    },
  };
  const setEnabled = createRoomDimming(root, host, { native: true, brightness: 0.175 }, (dimmed) => {
    themeOverrides.push(dimmed);
  });
  assert.equal(root.dimmed, false);
  assert.equal(setEnabled(true), true);
  assert.equal(root.dimmed, true);
  assert.equal(root.properties.get("--room-brightness"), "0.85");
  onBrightnessChange({ detail: { brightness: 0.1 } });
  assert.deepEqual(themeOverrides, []);

  onBrightnessChange({ detail: { brightness: 0.8 } });
  assert.equal(root.dimmed, false);
  assert.equal(root.properties.has("--room-brightness"), false);

  onBrightnessChange({ detail: { brightness: 0 } });
  assert.equal(root.dimmed, true);
  assert.equal(setEnabled(false), false);
  onBrightnessChange({ detail: { brightness: 0 } });
  assert.equal(root.dimmed, false);
  assert.deepEqual(themeOverrides, [false, true]);
});

test("the web harness leaves brightness and the document unchanged", () => {
  const root = fakeRoot();
  const setEnabled = createRoomDimming(root, {}, { native: false, brightness: 0 });
  assert.equal(setEnabled(true), false);
  assert.equal(root.dimmed, false);
  assert.equal(root.properties.size, 0);
});
