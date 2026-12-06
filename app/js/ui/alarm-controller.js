import { alarmMessagesFor } from "../../locales/alarm.js";
import { createAlarmTiming } from "../alarm/timing.js";
import { createWebAlarmAudio } from "../alarm/web-audio.js";
import { getSelectableTimeZones, timeZoneForChoice } from "../clock/time-zones.js";
import { createAlarmView } from "./alarm-view.js";

const RING_DURATION = 60_000;
const NOTIFICATION_STATES = new Set(["authorized", "denied", "notDetermined"]);

export function createAlarmController(document, host, platform, storage) {
  const native = typeof platform.alarm === "function";
  const webAudio = native ? null : createWebAlarmAudio({ Audio: host.Audio });
  const view = createAlarmView(document);
  const timing = createAlarmTiming({ storage });
  let settings;
  let locale;
  let notificationStatus = "notDetermined";
  let configureKey;
  let configureGeneration = 0;
  let configuring = false;
  let suspended = false;
  let ringing = false;
  let ringTimer;

  async function sendNative(message) {
    try {
      return await platform.alarm(message);
    } catch {
      return undefined;
    }
  }

  function render() {
    if (settings) view.render({ ...settings, native, ringing, notificationStatus });
  }

  async function configureNotification(requestPermission = false, refresh = false) {
    if (!native || !settings) return;
    const { title, notificationBody } = alarmMessagesFor(locale);
    const configuration = { ...settings, title, body: notificationBody };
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

  function stop(ownerOnly = false) {
    host.clearTimeout(ringTimer);
    ringing = false;
    if (native) void sendNative(ownerOnly ? { action: "stop", ownerOnly: true } : { action: "stop" });
    else webAudio.stop();
    render();
  }

  document.getElementById("alarm-stop").addEventListener("click", () => stop());
  document.getElementById("alarm-preview").addEventListener("click", () => {
    if (!settings || ringing) return;
    if (native) void sendNative({ action: "preview", tone: settings.tone });
    else void webAudio.preview(settings.tone);
  });
  document.getElementById("alarm-notifications").addEventListener("click", (event) => {
    if (event.isTrusted && settings?.enabled) void configureNotification(true);
  });

  return {
    applySettings(preferences, requestPermission = false) {
      const { alarmEnabled, alarmTime, alarmTone, timeZoneChoice } = preferences;
      const timeZone = getSelectableTimeZones().includes(timeZoneChoice) ? timeZoneForChoice(timeZoneChoice) : "device";
      settings = { enabled: alarmEnabled, time: alarmTime, tone: alarmTone, timeZone };
      if (locale !== preferences.locale) {
        locale = preferences.locale;
        view.applyLanguage(locale);
      }
      if (ringing && !alarmEnabled) stop();
      else render();
      void configureNotification(requestPermission);
    },
    tick(snapshot) {
      if (!settings || !timing.isDue(snapshot, settings, !suspended && !document.hidden) || ringing) return;
      ringing = true;
      render();
      if (native) void sendNative({ action: "ring", tone: settings.tone });
      else void webAudio.play(settings.tone);
      ringTimer = host.setTimeout(() => stop(true), RING_DURATION);
    },
    resume() {
      if (!suspended) return;
      suspended = false;
      void configureNotification(false, true);
    },
    suspend() {
      if (suspended) return;
      suspended = true;
      timing.suspend();
      stop(true);
    },
  };
}
