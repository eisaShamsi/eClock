import { alarmMessagesFor } from "../../locales/alarm.js";

function writeText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createAlarmView(document) {
  const find = (id) => document.getElementById(`alarm-${id}`);
  const enabledInput = find("enabled");
  const timeInput = find("time");
  const toneInput = find("tone");
  const preview = find("preview");
  const notifications = find("notifications");
  const notificationControls = find("notification-controls");
  const notificationStatus = find("notification-status");
  const announcement = find("announcement");
  const banner = find("ringing");
  const stop = find("stop");
  const labels = [
    [find("title"), "title"], [find("enabled-label"), "enable"], [find("time-label"), "time"],
    [find("tone-label"), "tone"], [preview, "preview"], [find("schedule-note"), "scheduleNote"],
    [notifications, "notifications"], [find("notification-note"), "notificationNote"],
    [find("ringing-label"), "ringing"], [stop, "stop"],
    ...Array.from(toneInput.options, (option) => [option, option.value]),
  ];
  let messages = alarmMessagesFor();
  let status;
  let focusBeforeAlarm;

  function updateStatus() {
    const statusText = status === "denied" ? messages.denied
      : status === "unavailable" ? messages.unavailable : "";
    writeText(notificationStatus, statusText);
  }

  return {
    applyLanguage(locale) {
      messages = alarmMessagesFor(locale);
      for (const [element, key] of labels) writeText(element, messages[key]);
      updateStatus();
      if (!banner.hidden) writeText(announcement, messages.ringing);
    },
    render({ enabled, time, tone, ringing, notificationStatus: nextStatus, native }) {
      if (enabledInput.checked !== enabled) enabledInput.checked = enabled;
      if (timeInput.value !== time) timeInput.value = time;
      if (toneInput.value !== tone) toneInput.value = tone;
      preview.disabled = ringing;
      if ((!native || !enabled || nextStatus !== "notDetermined") && document.activeElement === notifications) {
        enabledInput.focus({ preventScroll: true });
      }
      notificationControls.hidden = !native || !enabled;
      notifications.hidden = nextStatus !== "notDetermined";
      status = nextStatus;
      updateStatus();

      if (banner.hidden === !ringing) return;
      if (ringing) {
        focusBeforeAlarm = document.activeElement;
      } else if (document.activeElement === stop) {
        focusBeforeAlarm?.focus({ preventScroll: true });
        if (document.activeElement === stop) document.querySelector(".settings-toggle")?.focus({ preventScroll: true });
      }
      banner.hidden = !ringing;
      writeText(announcement, ringing ? messages.ringing : "");
    },
  };
}
