export const CLOCK_SETTINGS_KEY = "eclock.preferences";
const SCHEMA_VERSION = 1;

export const CLOCK_TIME_ZONES = Object.freeze([
  "device",
  "Asia/Dubai",
  "UTC",
  "America/New_York",
  "Asia/Kathmandu",
]);

const DEFAULTS = Object.freeze({
  hourCycle: "h23",
  showSeconds: false,
  timeZoneChoice: "device",
  numberingSystem: "arab",
});

function normalize(clock = {}) {
  return {
    hourCycle: clock.hourCycle === "h12" ? "h12" : DEFAULTS.hourCycle,
    showSeconds: clock.showSeconds === true,
    timeZoneChoice: CLOCK_TIME_ZONES.includes(clock.timeZoneChoice)
      ? clock.timeZoneChoice
      : DEFAULTS.timeZoneChoice,
    numberingSystem: clock.numberingSystem === "latn" ? "latn" : DEFAULTS.numberingSystem,
  };
}

function readRecord(storage) {
  if (!storage) return null;

  let raw;
  try {
    raw = storage.getItem(CLOCK_SETTINGS_KEY);
  } catch {
    return null;
  }

  try {
    const record = JSON.parse(raw);
    if (record && typeof record === "object" && !Array.isArray(record)) return record;
  } catch {
    // An unreadable record can be replaced by the next successful preference change.
  }
  return {};
}

export function createClockSettings(storage) {
  let pending = {};
  let preferences = { ...DEFAULTS };
  let available;

  function synchronize() {
    const record = readRecord(storage);
    available = record !== null
      && (record.schemaVersion === undefined || record.schemaVersion === SCHEMA_VERSION);
    const saved = available && record.schemaVersion === SCHEMA_VERSION ? record.clock : undefined;
    preferences = normalize({ ...saved, ...pending });
    return record;
  }

  synchronize();

  return {
    get preferences() {
      return preferences;
    },
    get unsaved() {
      return !available || Object.keys(pending).length > 0;
    },
    update(name, value) {
      if (!Object.hasOwn(DEFAULTS, name)) return;
      pending[name] = value;
      const record = synchronize();
      if (!available) return;

      try {
        storage.setItem(CLOCK_SETTINGS_KEY, JSON.stringify({
          ...record,
          schemaVersion: SCHEMA_VERSION,
          clock: preferences,
        }));
        pending = {};
      } catch {
        // The current session retains the change until storage becomes writable.
      }
    },
    sync() {
      synchronize();
    },
  };
}
