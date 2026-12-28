import { alarmMessagesFor } from "../../locales/alarm.js";
import { prayerMessagesFor } from "../../locales/prayer.js";
import { prayerSettingsMessagesFor } from "../../locales/prayer-settings.js";
import { PRAYER_ALARM_OFFSET_LIMIT } from "../alarm/prayer-relative.js";
import { MAX_ALARM_NAME_LENGTH, MAX_ALARMS } from "../alarm/records.js";
import { getLocale } from "../i18n/locales.js";

function writeText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createAlarmView(document, callbacks) {
  const find = (id) => document.getElementById(`alarm-${id}`);
  const launcher = find("open");
  const roster = find("roster");
  const rosterTemplate = find("summary-template");
  const clock = launcher.closest(".clock-face");
  const dialog = find("dialog");
  const close = find("close");
  const list = find("list");
  const template = find("template");
  const add = find("add");
  const limit = find("limit");
  const empty = find("empty");
  const notifications = find("notifications");
  const notificationControls = find("notification-controls");
  const notificationStatus = find("notification-status");
  const announcement = find("announcement");
  const banner = find("ringing");
  const activeName = find("ringing-name");
  const stop = find("stop");
  const audioControls = banner.parentElement;
  const dialogAlert = find("dialog-alert");
  const rows = new Map();
  const labels = [
    [launcher, "launcher"], [find("title"), "listTitle"], [close, "close"], [add, "add"],
    [empty, "empty"], [limit, "limit"], [find("schedule-note"), "zoneNote"],
    [notifications, "notifications"], [find("notification-note"), "notificationNote"],
    [find("ringing-label"), "ringing"], [stop, "stop"],
  ];
  let messages = alarmMessagesFor();
  let prayerNames = prayerMessagesFor();
  let prayerMessages = prayerSettingsMessagesFor();
  let localeMessages = getLocale();
  let status;
  let ringing = false;
  let pendingAdd = false;
  let focusBeforeAlarm;

  launcher.addEventListener("click", () => {
    if (dialog.open) return;
    dialog.showModal();
    dialogAlert.append(announcement, audioControls);
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    pendingAdd = false;
    document.body.append(announcement, audioControls);
    launcher.focus({ preventScroll: true });
  });
  add.addEventListener("click", () => {
    if (add.disabled) return;
    pendingAdd = true;
    callbacks.add();
  });
  notifications.addEventListener("click", (event) => {
    if (event.isTrusted) callbacks.requestPermission();
  });
  stop.addEventListener("click", () => callbacks.stop());

  function localizeRow(row) {
    for (const [element, key] of row.labels) writeText(element, messages[key]);
    for (const label of row.prayerLabels) writeText(label, prayerMessages[label.dataset.alarmPrayerLabel]);
    for (const option of row.controls.prayer.options) writeText(option, prayerNames[option.value]);
    writeText(row.caption, row.record.name || messages.title);
    for (const { day, input, text } of row.weekdays) {
      input.setAttribute("aria-label", localeMessages.weekdays[day]);
      writeText(text, localeMessages.weekdayShort[day]);
    }
  }

  function createRow(record) {
    const element = template.content.firstElementChild.cloneNode(true);
    element.dataset.alarmId = record.id;
    const controls = Object.fromEntries(
      Array.from(element.querySelectorAll("[data-alarm-field]"), (input) => [input.dataset.alarmField, input]),
    );
    controls.name.maxLength = MAX_ALARM_NAME_LENGTH;
    controls.prayerOffset.min = -PRAYER_ALARM_OFFSET_LIMIT;
    controls.prayerOffset.max = PRAYER_ALARM_OFFSET_LIMIT;
    const offsetNote = element.querySelector("[data-alarm-offset-note]");
    offsetNote.id = `${record.id}-prayer-offset-note`;
    controls.prayerOffset.setAttribute("aria-describedby", offsetNote.id);
    const preview = element.querySelector("[data-alarm-preview]");
    const remove = element.querySelector("[data-alarm-delete]");
    const caption = element.querySelector("[data-alarm-caption]");
    const onceNote = element.querySelector("[data-alarm-once-note]");
    const weekdaysGroup = element.querySelector("[data-alarm-weekdays]");
    const weekdaysOptions = element.querySelector("[data-alarm-weekday-options]");
    const weekdays = Array.from({ length: 7 }, (_, day) => {
      const label = document.createElement("label");
      label.className = "alarm-weekday";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.dataset.alarmWeekday = day;
      const text = document.createElement("span");
      text.setAttribute("aria-hidden", "true");
      label.append(input, text);
      return { day, label, input, text };
    });
    const summary = rosterTemplate.content.firstElementChild.cloneNode(true);
    summary.dataset.alarmSummaryId = record.id;
    const row = {
      element, record, controls, caption, preview, onceNote, weekdaysGroup, weekdaysOptions, weekdays,
      fixedField: element.querySelector("[data-alarm-fixed-field]"),
      prayerFields: element.querySelector("[data-alarm-prayer-fields]"),
      prayerLabels: element.querySelectorAll("[data-alarm-prayer-label]"),
      prayerSummary: element.querySelector("[data-alarm-prayer-summary]"),
      prayerMissing: element.querySelector("[data-alarm-prayer-missing]"),
      summary,
      summaryName: summary.querySelector(".alarm-roster-name"),
      summaryTime: summary.querySelector(".alarm-roster-time"),
      summaryState: summary.querySelector(".alarm-roster-state"),
      labels: [
        ...Array.from(element.querySelectorAll("[data-alarm-label]"), (label) => [label, label.dataset.alarmLabel]),
        ...Array.from(controls.tone.options, (option) => [option, option.value]),
      ],
    };

    for (const [field, input] of Object.entries(controls)) {
      input.addEventListener("change", (event) => {
        if (field === "time" && !input.value) {
          input.value = row.record.time;
          return;
        }
        if (field === "prayerOffset" && (!input.validity.valid || !input.value)) {
          input.value = row.record.prayerOffset;
          return;
        }
        const value = field === "enabled" ? input.checked : field === "prayerOffset" ? input.valueAsNumber : input.value;
        callbacks.change(record.id, field, value, field === "enabled" && value === true && event.isTrusted);
      });
    }
    for (const { input } of weekdays) {
      input.addEventListener("change", () => {
        const selected = weekdays.filter(({ input: box }) => box.checked).map(({ day }) => day);
        if (!selected.length) {
          input.checked = true;
          return;
        }
        callbacks.change(record.id, "weekdays", selected, false);
      });
    }
    preview.addEventListener("click", () => callbacks.preview(controls.tone.value));
    remove.addEventListener("click", () => callbacks.remove(record.id));
    localizeRow(row);
    return row;
  }

  function describePrayerAlarm({ prayer, prayerOffset }, formatMinutes) {
    const pattern = prayerOffset < 0 ? prayerMessages.alarmPrayerBefore
      : prayerOffset > 0 ? prayerMessages.alarmPrayerAfter : prayerMessages.alarmPrayerAt;
    return pattern.replace("{prayer}", prayerNames[prayer]).replace("{minutes}", formatMinutes(Math.abs(prayerOffset)));
  }

  function updateRows(alarms, formatTime, formatMinutes, firstWeekday, prayerSchedules) {
    const activeIds = new Set(alarms.map(({ id }) => id));
    let removedIndex = -1;
    for (const [id, row] of rows) {
      if (activeIds.has(id)) continue;
      if (row.element.contains(document.activeElement)) {
        removedIndex = Array.from(list.children).indexOf(row.element);
      }
      row.element.remove();
      row.summary.remove();
      rows.delete(id);
    }

    let newRow;
    let enabledCount = 0;
    for (const [index, record] of alarms.entries()) {
      let row = rows.get(record.id);
      if (!row) {
        row = createRow(record);
        newRow = row;
        rows.set(record.id, row);
      }
      row.record = record;
      if (list.children[index] !== row.element) list.insertBefore(row.element, list.children[index] ?? null);
      const { enabled, name, time, tone, repeat, prayer, prayerOffset } = row.controls;
      if (enabled.checked !== record.enabled) enabled.checked = record.enabled;
      if (name !== document.activeElement && name.value !== record.name) name.value = record.name;
      if (time !== document.activeElement && time.value !== record.time) time.value = record.time;
      if (tone.value !== record.tone) tone.value = record.tone;
      const repeatMode = record.repeat ?? "daily";
      if (repeat.value !== repeatMode) repeat.value = repeatMode;
      const relative = repeatMode === "prayer";
      row.fixedField.hidden = relative;
      time.disabled = relative;
      row.prayerFields.hidden = !relative;
      prayer.disabled = !relative;
      prayerOffset.disabled = !relative;
      let prayerDescription;
      let nextPrayerInstant;
      if (relative) {
        if (prayer.value !== record.prayer) prayer.value = record.prayer;
        if (prayerOffset !== document.activeElement && prayerOffset.value !== String(record.prayerOffset)) {
          prayerOffset.value = record.prayerOffset;
        }
        prayerDescription = describePrayerAlarm(record, formatMinutes);
        nextPrayerInstant = record.enabled ? prayerSchedules.get(record.id)?.future[0] : undefined;
        const nextTime = nextPrayerInstant === undefined ? "" : ` · \u2068${formatTime(nextPrayerInstant)}\u2069`;
        writeText(row.prayerSummary, `${prayerDescription}${nextTime}`);
        row.prayerMissing.hidden = !record.enabled || nextPrayerInstant !== undefined;
      }
      row.onceNote.hidden = repeatMode !== "once";
      row.weekdaysGroup.hidden = repeatMode !== "weekly";
      if (row.firstWeekday !== firstWeekday) {
        row.weekdaysOptions.append(...Array.from({ length: 7 }, (_, offset) => (
          row.weekdays[(firstWeekday + offset) % 7].label
        )));
        row.firstWeekday = firstWeekday;
      }
      for (const { day, input } of row.weekdays) {
        input.checked = record.weekdays?.includes(day) ?? false;
      }
      writeText(row.caption, record.name || messages.title);
      row.preview.disabled = Boolean(ringing);

      if (!record.enabled) {
        row.summary.remove();
        continue;
      }
      const nextSummary = roster.children[enabledCount];
      if (nextSummary !== row.summary) roster.insertBefore(row.summary, nextSummary ?? null);
      enabledCount += 1;
      if (relative) {
        const summary = record.name ? `\u2068${record.name}\u2069 · ${prayerDescription}` : prayerDescription;
        writeText(row.summaryName, summary);
        row.summaryName.title = summary;
        if (nextPrayerInstant === undefined) {
          row.summaryTime.removeAttribute("datetime");
          row.summaryTime.title = prayerMessages.alarmPrayerUnavailable;
          writeText(row.summaryTime, "—");
          writeText(row.summaryState, "");
        } else {
          const instantText = new Date(nextPrayerInstant).toISOString();
          if (row.summaryTime.dateTime !== instantText) row.summaryTime.dateTime = instantText;
          row.summaryTime.removeAttribute("title");
          writeText(row.summaryTime, formatTime(nextPrayerInstant));
          writeText(row.summaryState, messages.enabled);
        }
      } else {
        writeText(row.summaryName, record.name || messages.title);
        row.summaryName.removeAttribute("title");
        row.summaryTime.removeAttribute("title");
        if (row.summaryTime.dateTime !== record.time) row.summaryTime.dateTime = record.time;
        writeText(row.summaryTime, formatTime(record.time));
        writeText(row.summaryState, messages.enabled);
      }
    }
    roster.hidden = enabledCount === 0;
    const rosterSize = String(enabledCount);
    if (clock.style.getPropertyValue("--alarm-roster-size") !== rosterSize) {
      clock.style.setProperty("--alarm-roster-size", rosterSize);
    }
    empty.hidden = alarms.length !== 0;
    add.disabled = alarms.length >= MAX_ALARMS;
    limit.hidden = !add.disabled;
    if (newRow && pendingAdd && dialog.open) {
      pendingAdd = false;
      newRow.controls.name.focus();
    } else if (removedIndex !== -1 && dialog.open) {
      const next = list.children[Math.min(removedIndex, list.children.length - 1)];
      const focusTarget = next?.querySelector('[data-alarm-field="name"]') ?? add;
      focusTarget.focus();
    }
  }

  function updateStatus() {
    const statusText = ["authorized", "denied", "unavailable"].includes(status) ? messages[status] : "";
    writeText(notificationStatus, statusText);
  }

  function updateAnnouncement() {
    const name = ringing?.name ?? "";
    activeName.hidden = !name;
    writeText(activeName, name);
    const statusText = name ? `${messages.ringing} \u2068${name}\u2069` : messages.ringing;
    writeText(announcement, ringing ? statusText : "");
  }

  return {
    applyLanguage(locale) {
      messages = alarmMessagesFor(locale);
      prayerNames = prayerMessagesFor(locale);
      prayerMessages = prayerSettingsMessagesFor(locale);
      localeMessages = getLocale(locale);
      roster.setAttribute("aria-label", messages.listTitle);
      for (const [element, key] of labels) writeText(element, messages[key]);
      for (const row of rows.values()) localizeRow(row);
      updateStatus();
      updateAnnouncement();
    },
    render({ alarms, ringing: currentAlarm, notificationStatus: nextStatus, native,
      formatTime = (time) => time, formatMinutes = String, firstWeekday = 6, prayerSchedules = new Map() }) {
      ringing = currentAlarm;
      updateRows(alarms, formatTime, formatMinutes, firstWeekday, prayerSchedules);
      const showNotifications = native && alarms.some(({ enabled }) => enabled);
      if ((!showNotifications || nextStatus !== "notDetermined") && document.activeElement === notifications) {
        close.focus({ preventScroll: true });
      }
      notificationControls.hidden = !showNotifications;
      notifications.hidden = nextStatus !== "notDetermined";
      status = nextStatus;
      updateStatus();

      if (ringing && banner.hidden) {
        focusBeforeAlarm = document.activeElement;
      } else if (!ringing && document.activeElement === stop) {
        focusBeforeAlarm?.focus({ preventScroll: true });
        if (document.activeElement === stop) (dialog.open ? close : launcher).focus({ preventScroll: true });
      }
      banner.hidden = !ringing;
      updateAnnouncement();
    },
  };
}
