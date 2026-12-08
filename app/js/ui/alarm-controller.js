import { alarmMessagesFor } from "../../locales/alarm.js";
import { ALARM_REPEAT_MODES, MAX_ALARMS, normalizeAlarmRecord, normalizeAlarmWeekdays } from "../alarm/records.js";
import {
  alarmScheduleKey, createAlarmTiming, hasMissedOneTimeAlarm, nextOneTimeAlarmDate, normalizeAlarmTime, zonedAlarmMinute,
} from "../alarm/timing.js";
import { createWebAlarmAudio } from "../alarm/web-audio.js";
import { gregorianCivilOrdinal } from "../calendar/gregorian.js";
import { weekdayFromOrdinal } from "../calendar/shared.js";
import { createClockProjector } from "../clock/format.js";
import { getSelectableTimeZones, timeZoneForChoice } from "../clock/time-zones.js";
import { createAlarmView } from "./alarm-view.js";

const RING_DURATION = 60_000;
const NOTIFICATION_STATES = new Set(["authorized", "denied", "notDetermined"]);

export function createAlarmController(document, host, platform, storage, updateAlarms) {
  const native = typeof platform.alarm === "function";
  const webAudio = native ? null : createWebAlarmAudio({ Audio: host.Audio });
  const projectAlarmTime = createClockProjector();
  const timings = new Map();
  let alarms = [];
  let queue = [];
  let timeZone;
  let locale;
  let firstWeekday;
  let timeFormat;
  let notificationStatus = "notDetermined";
  let configureKey;
  let configureGeneration = 0;
  let configuring = false;
  let suspended = false;
  let ringing = null;
  let ringTimer;

  const view = createAlarmView(document, {
    add() {
      const id = "alarm-" + Array.from(host.crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join("-");
      updateAlarms(records => records.length < MAX_ALARMS ? [...records, normalizeAlarmRecord({ id })] : records);
    },
    change(id, field, value, requestPermission = false) {
      if (!["enabled", "name", "time", "tone", "repeat", "weekdays"].includes(field)
          || (field === "time" && !normalizeAlarmTime(value))
          || (field === "repeat" && !ALARM_REPEAT_MODES.includes(value))
          || (field === "weekdays" && normalizeAlarmWeekdays(value).length === 0)) {
        render();
        return;
      }
      const now = host.Date.now();
      updateAlarms(records => records.map(alarm => {
        if (alarm.id !== id || alarm[field] === value) return alarm;
        const updated = { ...alarm, [field]: value };
        if (updated.repeat === "weekly" && !updated.weekdays.length) {
          const minute = zonedAlarmMinute(now, timeZone);
          updated.weekdays = [minute ? weekdayFromOrdinal(gregorianCivilOrdinal(minute)) : firstWeekday];
        }
        if (updated.repeat === "once" && ["enabled", "time", "repeat"].includes(field)) {
          updated.date = updated.enabled ? nextOneTimeAlarmDate(now, timeZone, updated.time) : null;
        }
        return updated;
      }), requestPermission);
    },
    remove(id) {
      updateAlarms(records => records.filter(alarm => alarm.id !== id));
    },
    preview(tone) {
      if (ringing) return;
      if (native) void sendNative({ action: "preview", tone });
      else void webAudio.preview(tone);
    },
    requestPermission() {
      if (alarms.some(alarm => alarm.enabled)) void configureNotifications(true);
    },
    stop() {
      finishRing();
    },
  });

  async function sendNative(message) {
    try {
      return await platform.alarm(message);
    } catch {
      return undefined;
    }
  }

  function render() {
    if (locale) view.render({ alarms, native, ringing, notificationStatus, formatTime, firstWeekday });
  }

  function formatTime(time) {
    const instant = Date.parse(`2000-01-01T${time}:00Z`);
    return projectAlarmTime(instant, timeFormat).timeParts.map(({ value }) => value).join("");
  }

  function disableOneTimeAlarms(occurrences) {
    if (!occurrences.length) return;
    const schedules = new Map(occurrences.map(alarm => [alarm.id, alarmScheduleKey(alarm)]));
    updateAlarms(records => records.map(alarm => alarm.enabled && schedules.get(alarm.id) === alarmScheduleKey(alarm)
      ? { ...alarm, enabled: false } : alarm));
  }

  async function configureNotifications(requestPermission = false, refresh = false) {
    if (!native || !locale) return;
    const { title, notificationBody } = alarmMessagesFor(locale);
    const configuration = {
      timeZone,
      alarms: alarms.map(alarm => ({ ...alarm, title: alarm.name || title, body: notificationBody })),
    };
    const key = JSON.stringify(configuration);
    if (key === configureKey && !requestPermission && (!refresh || configuring)) return;
    configureKey = key;
    configuring = true;
    const generation = ++configureGeneration;
    const response = await sendNative({ action: "configure", ...configuration, requestPermission });
    if (generation !== configureGeneration) return;
    configuring = false;
    notificationStatus = NOTIFICATION_STATES.has(response?.status) ? response.status : "unavailable";
    render();
  }

  function startNextRing() {
    if (suspended || document.hidden || ringing || !queue.length) return;
    ringing = queue.shift();
    if (native) void sendNative({ action: "ring", tone: ringing.tone });
    else void webAudio.play(ringing.tone);
    ringTimer = host.setTimeout(() => finishRing(true), RING_DURATION);
  }

  function finishRing(ownerOnly = false, completed = ringing) {
    host.clearTimeout(ringTimer);
    ringing = null;
    if (native) void sendNative(ownerOnly ? { action: "stop", ownerOnly: true } : { action: "stop" });
    else webAudio.stop();
    startNextRing();
    render();
    if (completed?.repeat === "once") disableOneTimeAlarms([completed]);
  }

  return {
    get ringing() { return ringing !== null; },
    applySettings(preferences, requestPermission = false) {
      const { timeZoneChoice } = preferences;
      const { locale: nextLocale, hourCycle, numberingSystem, dayPeriods } = preferences;
      timeFormat = { locale: nextLocale, hourCycle, numberingSystem, dayPeriods, showSeconds: false, timeZoneChoice: "UTC" };
      firstWeekday = preferences.firstWeekday;
      const nextTimeZone = getSelectableTimeZones().includes(timeZoneChoice) ? timeZoneForChoice(timeZoneChoice) : "device";
      alarms = preferences.alarms;
      const enabled = new Map(alarms.filter(alarm => alarm.enabled).map(alarm => [alarm.id, alarm]));
      queue = nextTimeZone !== timeZone ? [] : queue.flatMap(alarm => {
        const current = enabled.get(alarm.id);
        return current && alarmScheduleKey(current) === alarmScheduleKey(alarm) ? [current] : [];
      });
      timeZone = nextTimeZone;
      for (const [id, timing] of timings) {
        if (!alarms.some(alarm => alarm.id === id)) {
          timing.forget();
          timings.delete(id);
        }
      }
      if (locale !== preferences.locale) {
        locale = preferences.locale;
        view.applyLanguage(locale);
      }
      if (ringing && !enabled.has(ringing.id)) finishRing(false, null);
      else render();
      void configureNotifications(requestPermission);
    },
    tick(snapshot) {
      for (const alarm of alarms) {
        let timing = timings.get(alarm.id);
        if (!timing) {
          timing = createAlarmTiming({ storage, alarmId: alarm.id });
          timings.set(alarm.id, timing);
        }
        if (timing.isDue(snapshot, alarm, !suspended && !document.hidden)) queue.push(alarm);
      }
      if (!ringing && queue.length) {
        startNextRing();
        render();
      }
      if (!suspended && !document.hidden) {
        const dueOnce = alarms.filter(alarm => alarm.enabled && alarm.repeat === "once"
          && alarm.id !== ringing?.id && !queue.some(queued => queued.id === alarm.id));
        if (dueOnce.length) {
          const minute = zonedAlarmMinute(snapshot.instantMs, snapshot.effectiveTimeZone);
          disableOneTimeAlarms(dueOnce.filter(alarm => hasMissedOneTimeAlarm(alarm, minute)));
        }
      }
    },
    resume() {
      if (!suspended) return;
      suspended = false;
      void configureNotifications(false, true);
    },
    suspend() {
      if (suspended) return;
      suspended = true;
      queue = [];
      for (const timing of timings.values()) timing.suspend();
      finishRing(true);
    },
  };
}
