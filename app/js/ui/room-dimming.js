const DIMMING_THRESHOLD = 0.35;
const MINIMUM_FACTOR = 0.70;
const MINIMUM_DROP = 0.03;
const REFERENCE_DROP_FRACTION = 0.25;

export function dimmingFactor(brightness) {
  if (!Number.isFinite(brightness) || brightness < 0 || brightness >= DIMMING_THRESHOLD) return 1;
  return MINIMUM_FACTOR + (1 - MINIMUM_FACTOR) * (brightness / DIMMING_THRESHOLD);
}

export function createRoomDimming(root, host, platform, onDarkRoomChange) {
  if (!platform.native) return () => false;

  let brightness = platform.brightness;
  let brightnessReference;
  let enabled = false;
  let dimmed = false;

  function render() {
    if (enabled && Number.isFinite(brightness) && brightness >= 0 && brightness <= 1) {
      // The screen brightness can be low in a bright room. Require a fall from an observed reference.
      brightnessReference = Math.max(brightnessReference ?? brightness, brightness);
      const drop = brightnessReference - brightness;
      const requiredDrop = Math.max(MINIMUM_DROP, brightnessReference * REFERENCE_DROP_FRACTION);
      const isDark = dimmed ? drop > requiredDrop / 2 : drop >= requiredDrop;
      dimmed = brightness < DIMMING_THRESHOLD && isDark;
    } else {
      brightnessReference = undefined;
      dimmed = false;
    }
    root.toggleAttribute("data-room-dim", dimmed);
    if (dimmed) root.style.setProperty("--room-brightness", String(dimmingFactor(brightness)));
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
