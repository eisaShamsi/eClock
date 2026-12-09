import { alarmMessagesFor } from "../../locales/alarm.js";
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
        const value = field === "enabled" ? input.checked : input.value;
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

  function updateRows(alarms, formatTime, firstWeekday) {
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
      const { enabled, name, time, tone, repeat } = row.controls;
      if (enabled.checked !== record.enabled) enabled.checked = record.enabled;
      if (name !== document.activeElement && name.value !== record.name) name.value = record.name;
      if (time !== document.activeElement && time.value !== record.time) time.value = record.time;
      if (tone.value !== record.tone) tone.value = record.tone;
      const repeatMode = record.repeat ?? "daily";
      if (repeat.value !== repeatMode) repeat.value = repeatMode;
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
      writeText(row.summaryName, record.name || messages.title);
      if (row.summaryTime.dateTime !== record.time) row.summaryTime.dateTime = record.time;
      writeText(row.summaryTime, formatTime(record.time));
      writeText(row.summaryState, messages.enabled);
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
      localeMessages = getLocale(locale);
      roster.setAttribute("aria-label", messages.listTitle);
      for (const [element, key] of labels) writeText(element, messages[key]);
      for (const row of rows.values()) localizeRow(row);
      updateStatus();
      updateAnnouncement();
    },
    render({ alarms, ringing: currentAlarm, notificationStatus: nextStatus, native,
      formatTime = (time) => time, firstWeekday = 6 }) {
      ringing = currentAlarm;
      updateRows(alarms, formatTime, firstWeekday);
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
