import { applicationMessagesFor } from "../../locales/application.js";

export function createApplicationView(document, platform) {
  const labels = ["about", "version", "privacy", "reset"].map((name) => (
    [name, document.getElementById(`app-${name}`)]
  ));
  labels.push(
    ["autoDim", document.getElementById("app-auto-dim")],
    ["autoDimNote", document.getElementById("app-auto-dim-note")],
    ["interruptionsGuide", document.getElementById("app-interruptions-guide")],
    ["focusGuide", document.getElementById("app-focus-guide")],
    ["guidedAccess", document.getElementById("app-guided-access")],
    ["guidedAccessGuide", document.getElementById("app-guided-access-guide")],
    ["guidedAccessStart", document.getElementById("app-guided-access-start")],
  );
  const flag = document.getElementById("app-flag");
  const guidedAccessStatus = document.getElementById("app-guided-access-status");
  let messages = applicationMessagesFor();

  function renderGuidedAccessStatus() {
    const active = platform.guidedAccess;
    if (typeof active !== "boolean") return;
    const status = active ? messages.guidedAccessActive : messages.guidedAccessInactive;
    if (guidedAccessStatus.textContent !== status) guidedAccessStatus.textContent = status;
    guidedAccessStatus.hidden = false;
  }

  if (platform.native) document.defaultView.addEventListener("eclockguidedaccesschange", renderGuidedAccessStatus);
  if (platform.version) {
    document.getElementById("app-version-number").textContent = platform.build
      ? `${platform.version} (${platform.build})` : platform.version;
  }

  return function applyApplicationLanguage(locale) {
    messages = applicationMessagesFor(locale);
    for (const [name, element] of labels) element.textContent = messages[name];
    flag.alt = messages.flag;
    renderGuidedAccessStatus();
  };
}
