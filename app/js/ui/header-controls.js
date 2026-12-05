const IDLE_DELAY_MS = 5000;

export function enableHeaderControls(document, host) {
  const header = document.querySelector(".app-header");
  const settings = header.querySelector(".settings");
  let idleTimer;

  function scheduleHide() {
    host.clearTimeout(idleTimer);
    idleTimer = host.setTimeout(() => {
      if (!settings.open && !header.querySelector(":focus-visible")) {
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
  header.addEventListener("focusin", reveal);
  header.addEventListener("focusout", scheduleHide);
  settings.addEventListener("toggle", reveal);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) reveal();
  });
  scheduleHide();
}
