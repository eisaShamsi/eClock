const DIMMING_THRESHOLD = 0.35;
const MINIMUM_FACTOR = 0.70;

export function dimmingFactor(brightness) {
  if (!Number.isFinite(brightness) || brightness < 0 || brightness >= DIMMING_THRESHOLD) return 1;
  return MINIMUM_FACTOR + (1 - MINIMUM_FACTOR) * (brightness / DIMMING_THRESHOLD);
}

export function createRoomDimming(root, host, platform) {
  if (!platform.native) return () => {};

  let brightness = platform.brightness;
  let enabled = false;

  function render() {
    const factor = enabled ? dimmingFactor(brightness) : 1;
    root.toggleAttribute("data-room-dim", factor < 1);
    if (factor < 1) root.style.setProperty("--room-brightness", String(factor));
    else root.style.removeProperty("--room-brightness");
  }

  host.addEventListener("eclockbrightnesschange", ({ detail }) => {
    brightness = detail?.brightness;
    if (enabled) render();
  });

  return function setEnabled(preference) {
    enabled = preference === true;
    render();
  };
}
