import assert from "node:assert/strict";
import test from "node:test";
import { createPhotoScreensaver } from "../../app/js/ui/photo-screensaver.js";

const DASHBOARD_MS = 600_000;
const PHOTO_MS = 10_000;
const CLOCK = {
  instantMs: Date.UTC(2026, 7, 15, 7, 58),
  timeParts: [{ value: "11" }, { value: ":" }, { value: "58" }],
};

class TestElement extends EventTarget {
  constructor(document) {
    super();
    this.document = document;
    this.hidden = false;
    this.open = false;
    this.isConnected = true;
  }

  focus() {
    this.document.activeElement = this;
  }
}

function setup() {
  const document = { hidden: false, documentElement: { dir: "ltr" } };
  const ids = ["photo-screensaver", "screensaver-image", "screensaver-time", "screensaver-dismiss",
    "screensaver-label", "photo-screensaver-enabled", "display", "alarm-dialog", "alarm-ringing", "adhan-stop"];
  const elements = Object.fromEntries(ids.map(id => [id, new TestElement(document)]));
  const header = new TestElement(document);
  const settings = new TestElement(document);
  header.querySelector = () => settings;
  document.getElementById = (id) => elements[id];
  document.querySelector = () => header;
  document.activeElement = elements.display;
  const section = elements["photo-screensaver"];
  section.hidden = true;
  elements["alarm-ringing"].hidden = true;
  elements["adhan-stop"].hidden = true;

  let elapsed = 0;
  let nextId = 0;
  let attributeChanged;
  const timers = new Map();
  const host = {
    performance: { now: () => elapsed },
    setTimeout(callback, delay) {
      const id = ++nextId;
      timers.set(id, { id, callback, delay });
      return id;
    },
    clearTimeout: (id) => timers.delete(id),
    MutationObserver: class {
      constructor(callback) { attributeChanged = callback; }
      observe() {}
    },
  };
  const screensaver = createPhotoScreensaver(document, host);
  const nextTimer = () => {
    assert.equal(timers.size, 1);
    return timers.values().next().value;
  };
  return {
    document, elements, header, section, settings, screensaver, timers, attributeChanged, nextTimer,
    elapse(ms) { elapsed += ms; },
    advancePhase() {
      const { id, callback, delay } = nextTimer();
      elapsed += delay;
      timers.delete(id);
      callback();
    },
  };
}

test("the photo lasts ten seconds and the dashboard interval remains ten minutes", () => {
  const view = setup();
  const { document, elements, header, screensaver, section } = view;
  screensaver.applySettings({ photoScreensaver: false, locale: "en-US" });
  assert.equal(view.timers.size, 0);
  screensaver.applySettings({ photoScreensaver: true, locale: "en-US" });
  screensaver.render(CLOCK, "h23");

  for (const name of ["mountains", "beach", "forest", "city", "mountains"]) {
    assert.equal(view.nextTimer().delay, DASHBOARD_MS);
    assert.equal(section.hidden, true);
    view.advancePhase();
    assert.equal(view.nextTimer().delay, PHOTO_MS);
    assert.equal(section.hidden, false);
    assert.equal(elements["screensaver-image"].src, `./assets/screensaver/${name}.jpg`);
    assert.equal(elements["screensaver-time"].textContent, "11:58");
    assert.equal(elements["screensaver-time"].dateTime, new Date(CLOCK.instantMs).toISOString());
    assert.equal(document.activeElement, elements["screensaver-dismiss"]);
    assert.equal(elements.display.inert, true);
    assert.equal(header.inert, true);
    view.advancePhase();
    assert.equal(document.activeElement, elements.display);
    assert.equal(elements.display.inert, false);
    assert.equal(header.inert, false);
  }
  assert.equal(section.hidden, true);
  assert.equal(view.nextTimer().delay, DASHBOARD_MS);
});

test("a delayed timer settles against the live clock and cannot change a newer phase", () => {
  const view = setup();
  const { screensaver, section } = view;
  screensaver.applySettings({ photoScreensaver: true, locale: "en-US" });
  const oldDashboard = view.nextTimer();
  view.elapse(DASHBOARD_MS + PHOTO_MS * 2);
  screensaver.render(CLOCK, "h23");
  assert.equal(section.hidden, false);
  assert.equal(view.nextTimer().delay, PHOTO_MS);

  oldDashboard.callback();
  view.elapse(PHOTO_MS - 1);
  screensaver.render(CLOCK, "h23");
  assert.equal(section.hidden, false);
  view.elapse(1);
  screensaver.resume();
  assert.equal(section.hidden, true);
  assert.equal(view.nextTimer().delay, DASHBOARD_MS);
});

test("manual return and interruptions restart the dashboard timer when eligible", () => {
  const view = setup();
  const { screensaver, section, settings } = view;
  screensaver.applySettings({ photoScreensaver: true, locale: "en-US" });
  view.advancePhase();
  section.dispatchEvent(new Event("click"));
  assert.equal(section.hidden, true);
  assert.equal(view.nextTimer().delay, DASHBOARD_MS);

  view.advancePhase();
  const escape = new Event("keydown", { cancelable: true });
  Object.defineProperty(escape, "key", { value: "Escape" });
  section.dispatchEvent(escape);
  assert.equal(escape.defaultPrevented, true);
  assert.equal(section.hidden, true);
  assert.equal(view.nextTimer().delay, DASHBOARD_MS);

  view.advancePhase();
  settings.open = true;
  view.attributeChanged();
  assert.equal(section.hidden, true);
  assert.equal(view.timers.size, 0);
  settings.open = false;
  view.attributeChanged();
  assert.equal(view.nextTimer().delay, DASHBOARD_MS);

  view.advancePhase();
  screensaver.suspend();
  assert.equal(section.hidden, true);
  assert.equal(view.timers.size, 0);
  view.elapse(DASHBOARD_MS);
  screensaver.resume();
  assert.equal(view.nextTimer().delay, DASHBOARD_MS);
});
