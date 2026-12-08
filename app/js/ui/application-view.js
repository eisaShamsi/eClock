import { applicationMessagesFor } from "../../locales/application.js";

export function createApplicationView(document, platform) {
  const labels = ["about", "version", "privacy", "reset"].map((name) => (
    [name, document.getElementById(`app-${name}`)]
  ));
  labels.push(
    ["privacy", document.getElementById("app-privacy-link")],
    ["autoDim", document.getElementById("app-auto-dim")],
    ["autoDimNote", document.getElementById("app-auto-dim-note")],
    ["interruptionsGuide", document.getElementById("app-interruptions-guide")],
    ["focusGuide", document.getElementById("app-focus-guide")],
    ["guidedAccess", document.getElementById("app-guided-access")],
    ["guidedAccessSetup", document.getElementById("app-guided-access-setup")],
    ["guidedAccessGuide", document.getElementById("app-guided-access-guide")],
    ["guidedAccessStart", document.getElementById("app-guided-access-start")],
    ["guidedAccessReminder", document.getElementById("app-guided-access-reminder")],
    ["guidedAccessSetup", document.getElementById("guided-access-display-action")],
  );
  const flag = document.getElementById("app-flag");
  const settings = document.querySelector(".settings");
  const guidedAccessSetup = document.getElementById("guided-access-setup");
  const setupSummary = document.getElementById("app-guided-access-setup");
  const guidedAccessStatus = document.getElementById("app-guided-access-status");
  const reminderChoice = document.getElementById("guided-access-reminder");
  const displayReminder = document.getElementById("guided-access-display-reminder");
  const displayStatus = document.getElementById("guided-access-display-status");
  let messages = applicationMessagesFor();
  let reminderEnabled = false;

  function renderGuidedAccessStatus() {
    if (!platform.native) return;
    const active = platform.guidedAccess;
    const status = active === true ? messages.guidedAccessActive
      : active === false ? messages.guidedAccessInactive : messages.guidedAccessUnknown;
    if (guidedAccessStatus.textContent !== status) guidedAccessStatus.textContent = status;
    if (displayStatus.textContent !== status) displayStatus.textContent = status;
    const hideReminder = !reminderEnabled || active === true || settings.open;
    if (hideReminder && document.activeElement === displayReminder) {
      settings.querySelector("summary").focus({ preventScroll: true });
    }
    displayReminder.hidden = hideReminder;
  }

  if (platform.native) {
    document.defaultView.addEventListener("eclockguidedaccesschange", renderGuidedAccessStatus);
    settings.addEventListener("toggle", renderGuidedAccessStatus);
    displayReminder.addEventListener("click", () => {
      settings.open = true;
      guidedAccessSetup.open = true;
      setupSummary.focus();
      renderGuidedAccessStatus();
    });
  }
  if (platform.version) {
    document.getElementById("app-version-number").textContent = platform.build
      ? `${platform.version} (${platform.build})` : platform.version;
  }

  return {
    applyLanguage(locale) {
      messages = applicationMessagesFor(locale);
      for (const [name, element] of labels) element.textContent = messages[name];
      flag.alt = messages.flag;
      renderGuidedAccessStatus();
    },
    setGuidedAccessReminder(enabled) {
      reminderEnabled = enabled === true;
      reminderChoice.checked = reminderEnabled;
      renderGuidedAccessStatus();
    },
  };
}
