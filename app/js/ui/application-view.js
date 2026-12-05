import { applicationMessagesFor } from "../../locales/application.js";

export function createApplicationView(document, platform) {
  const labels = ["about", "version", "privacy", "reset"].map((name) => (
    [name, document.getElementById(`app-${name}`)]
  ));
  labels.push(
    ["autoDim", document.getElementById("app-auto-dim")],
    ["autoDimNote", document.getElementById("app-auto-dim-note")],
    ["keepAwake", document.getElementById("app-keep-awake")],
    ["keepAwakeNote", document.getElementById("app-keep-awake-note")],
    ["interruptionsGuide", document.getElementById("app-interruptions-guide")],
    ["focusGuide", document.getElementById("app-focus-guide")],
    ["guidedAccessGuide", document.getElementById("app-guided-access-guide")],
  );
  const flag = document.getElementById("app-flag");
  if (platform.version) {
    document.getElementById("app-version-number").textContent = platform.build
      ? `${platform.version} (${platform.build})` : platform.version;
  }

  return function applyApplicationLanguage(locale) {
    const messages = applicationMessagesFor(locale);
    for (const [name, element] of labels) element.textContent = messages[name];
    flag.alt = messages.flag;
  };
}
