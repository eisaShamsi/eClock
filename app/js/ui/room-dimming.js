const DIMMING_THRESHOLD = 0.35;
const MINIMUM_FACTOR = 0.70;

export function dimmingFactor(brightness) {
  if (!Number.isFinite(brightness) || brightness < 0 || brightness >= DIMMING_THRESHOLD) return 1;
  return MINIMUM_FACTOR + (1 - MINIMUM_FACTOR) * (brightness / DIMMING_THRESHOLD);
}

export function createRoomDimming(root, host, platform, onDarkRoomChange) {
  if (!platform.native) return () => false;

  let brightness = platform.brightness;
  let enabled = false;
  let dimmed = false;

  function render() {
    const factor = enabled ? dimmingFactor(brightness) : 1;
    dimmed = factor < 1;
    root.toggleAttribute("data-room-dim", dimmed);
    if (dimmed) root.style.setProperty("--room-brightness", String(factor));
    else root.style.removeProperty("--room-brightness");
    return dimmed;
  }

  host.addEventListener("eclockbrightnesschange", ({ detail }) => {
    brightness = detail?.brightness;
    if (!enabled) return;
    const previouslyDimmed = dimmed;
    if (render() !== previouslyDimmed) onDarkRoomChange(dimmed);
  });

  return function setEnabled(preference) {
    enabled = preference === true;
    return render();
  };
}
