import { alarmMessagesFor } from "../../locales/alarm.js";
import { MAX_ALARM_NAME_LENGTH, MAX_ALARMS } from "../alarm/records.js";

function writeText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createAlarmView(document, callbacks) {
  const find = (id) => document.getElementById(`alarm-${id}`);
  const launcher = find("open");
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
    [launcher, "listTitle"], [find("title"), "listTitle"], [close, "close"], [add, "add"],
    [empty, "empty"], [limit, "limit"], [find("schedule-note"), "scheduleNote"],
    [notifications, "notifications"], [find("notification-note"), "notificationNote"],
    [find("ringing-label"), "ringing"], [stop, "stop"],
  ];
  let messages = alarmMessagesFor();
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
    caption.dir = "auto";
    const row = {
      element, record, controls, caption, preview,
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
    preview.addEventListener("click", () => callbacks.preview(controls.tone.value));
    remove.addEventListener("click", () => callbacks.remove(record.id));
    localizeRow(row);
    return row;
  }

  function updateRows(alarms) {
    const activeIds = new Set(alarms.map(({ id }) => id));
    let removedIndex = -1;
    for (const [id, row] of rows) {
      if (activeIds.has(id)) continue;
      if (row.element.contains(document.activeElement)) {
        removedIndex = Array.from(list.children).indexOf(row.element);
      }
      row.element.remove();
      rows.delete(id);
    }

    let newRow;
    for (const [index, record] of alarms.entries()) {
      let row = rows.get(record.id);
      if (!row) {
        row = createRow(record);
        newRow = row;
        rows.set(record.id, row);
      }
      row.record = record;
      if (list.children[index] !== row.element) list.insertBefore(row.element, list.children[index] ?? null);
      const { enabled, name, time, tone } = row.controls;
      if (enabled.checked !== record.enabled) enabled.checked = record.enabled;
      if (name !== document.activeElement && name.value !== record.name) name.value = record.name;
      if (time !== document.activeElement && time.value !== record.time) time.value = record.time;
      if (tone.value !== record.tone) tone.value = record.tone;
      writeText(row.caption, record.name || messages.title);
      row.preview.disabled = Boolean(ringing);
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
      for (const [element, key] of labels) writeText(element, messages[key]);
      for (const row of rows.values()) localizeRow(row);
      updateStatus();
      updateAnnouncement();
    },
    render({ alarms, ringing: currentAlarm, notificationStatus: nextStatus, native }) {
      ringing = currentAlarm;
      updateRows(alarms);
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
