import { appLockMessagesFor } from "../../locales/app-lock.js";

export function createAppLockView(document, platform) {
  if (!platform.native || (!platform.appLock && platform.appLockEnabled !== true)) {
    return { applyLanguage() {}, get locked() { return false; } };
  }

  const host = document.defaultView;
  const find = (id) => document.getElementById(id);
  const settings = document.querySelector(".settings");
  const alarmDialog = find("alarm-dialog");
  const settingsSection = find("app-lock-settings");
  const settingsStatus = find("app-lock-status");
  const display = find("app-lock-display");
  const displayStatus = find("app-lock-display-status");
  const buttons = {
    enable: find("app-lock-enable"), disable: find("app-lock-disable"),
    lock: find("app-lock-now"), unlock: find("app-lock-unlock"),
  };
  const labels = [
    [find("app-lock-title"), "title"], [find("app-lock-note"), "note"],
    ...Object.entries(buttons).map(([key, element]) => [element, key]),
  ];
  // The photo screen independently owns inert on the entire header and dashboard.
  const protectedControls = [
    settings, find("alarm-open"), find("calendar-days"), find("duror-launcher"), find("guided-access-display-reminder"),
    document.querySelector("#calendar .calendar-nav"), find("duror-page"), find("duror-seasonal-page"),
  ];

  let messages = appLockMessagesFor();
  let enabled = platform.appLockEnabled === true;
  // A reload can reuse an older document-start script. Gate controls until UIKit replies.
  let locked = true;
  let revision = -1;
  let revisionAtHide = -2;
  let pending = false;
  let error = platform.appLock ? "" : "unavailable";

  function returnToClock() {
    if (!find("duror-seasonal-page").hidden) find("duror-seasonal-back").click();
    if (!find("duror-page").hidden) find("duror-back").click();
  }

  function render() {
    const active = document.activeElement;
    const mustMoveFocus = locked && (alarmDialog.contains(active)
      || protectedControls.some((element) => element.contains(active)));
    const restoreFocus = !locked && active === buttons.unlock;

    if (locked) {
      settings.open = false;
      if (alarmDialog.open) alarmDialog.close();
      returnToClock();
    }
    for (const element of protectedControls) element.inert = locked;
    document.documentElement.toggleAttribute("data-app-controls-locked", locked);

    settingsSection.hidden = !platform.appLock;
    display.hidden = !locked || (revision < 0 && !enabled && !error);
    buttons.enable.hidden = enabled;
    buttons.disable.hidden = !enabled;
    buttons.lock.hidden = !enabled;
    for (const button of Object.values(buttons)) button.disabled = pending || !platform.appLock;
    const settingsMessage = messages[error || (enabled ? "enabled" : "disabled")];
    const displayMessage = error ? `${messages.locked} ${messages[error]}` : messages.locked;
    if (settingsStatus.textContent !== settingsMessage) settingsStatus.textContent = settingsMessage;
    if (displayStatus.textContent !== displayMessage) displayStatus.textContent = displayMessage;

    if (mustMoveFocus && !buttons.unlock.disabled) buttons.unlock.focus({ preventScroll: true });
    if (restoreFocus) {
      const target = find("photo-screensaver").hidden ? settings.querySelector("summary") : find("screensaver-dismiss");
      target.focus({ preventScroll: true });
    }
  }

  function accept(snapshot) {
    if (typeof snapshot?.enabled !== "boolean" || typeof snapshot.locked !== "boolean"
        || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < revision) return false;
    revision = snapshot.revision;
    enabled = snapshot.enabled;
    locked = enabled && (snapshot.locked || document.hidden || snapshot.revision <= revisionAtHide);
    return true;
  }

  async function query() {
    if (!platform.appLock) return;
    try {
      if (accept(await platform.appLock({ action: "status" }))) render();
    } catch {
      if (enabled) locked = true;
      error = "unavailable";
      render();
    }
  }

  async function request(event, action) {
    if (!event.isTrusted || pending || !platform.appLock) return;
    const restoreFocus = document.activeElement === buttons[action];
    pending = true;
    error = "";
    render();
    try {
      const snapshot = await platform.appLock({ action, reason: messages[action] });
      if (accept(snapshot)) {
        if (snapshot.result) error = snapshot.result === "unavailable" ? "unavailable" : "notAuthenticated";
      } else if (!Number.isSafeInteger(snapshot?.revision)) {
        if (enabled) locked = true;
        error = "unavailable";
      }
    } catch {
      if (enabled) locked = true;
      error = "unavailable";
    } finally {
      pending = false;
      render();
      if (restoreFocus && !document.hidden) {
        const focused = locked ? buttons.unlock : buttons[action];
        if (!focused.hidden && !display.contains(focused) || locked) focused.focus({ preventScroll: true });
        else if (!find("photo-screensaver").hidden) find("screensaver-dismiss").focus({ preventScroll: true });
        else settings.querySelector("summary").focus({ preventScroll: true });
      }
    }
  }

  for (const [action, button] of Object.entries(buttons)) {
    button.addEventListener("click", (event) => request(event, action));
  }
  host.addEventListener("eclockapplockchange", ({ detail }) => {
    if (accept(detail)) render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && enabled) {
      revisionAtHide = revision;
      locked = true;
      render();
    } else if (!document.hidden) {
      query();
    }
  });
  render();
  query();

  return {
    get locked() { return locked; },
    applyLanguage(locale) {
      messages = appLockMessagesFor(locale);
      for (const [element, key] of labels) element.textContent = messages[key];
      render();
    },
  };
}
