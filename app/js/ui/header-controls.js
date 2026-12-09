const IDLE_DELAY_MS = 5000;

export function enableHeaderControls(document, host) {
  const header = document.querySelector(".app-header");
  const settings = header.querySelector(".settings");
  const alarmLauncher = document.getElementById("alarm-open");
  const alarmEditor = document.getElementById("alarm-dialog");
  let idleTimer;

  function scheduleHide() {
    host.clearTimeout(idleTimer);
    idleTimer = host.setTimeout(() => {
      if (!settings.open && !alarmEditor.open && !header.querySelector(":focus-visible")
          && !alarmLauncher.matches(":focus-visible")) {
        header.setAttribute("data-controls-hidden", "");
      }
    }, IDLE_DELAY_MS);
  }

  function reveal() {
    header.removeAttribute("data-controls-hidden");
    scheduleHide();
  }

  document.addEventListener("pointerdown", reveal, { capture: true, passive: true });
  document.addEventListener("keydown", reveal, { capture: true });
  for (const control of [header, alarmLauncher]) {
    control.addEventListener("focusin", reveal);
    control.addEventListener("focusout", scheduleHide);
  }
  settings.addEventListener("toggle", reveal);
  alarmEditor.addEventListener("focusin", reveal);
  alarmEditor.addEventListener("close", reveal);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) reveal();
  });
  scheduleHide();
}
