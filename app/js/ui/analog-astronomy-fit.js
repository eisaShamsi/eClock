export function createAnalogAstronomyFit(document) {
  const host = document.defaultView;
  const dial = document.getElementById("analog-dial");
  const display = document.getElementById("astronomy-display");
  const phase = document.getElementById("astronomy-phase-name");
  const solar = Array.from(display.querySelectorAll(".astronomy-solar-event time bdi"), (text) => ({
    text, box: text.parentElement,
  }));
  const targets = [
    { text: phase, box: phase, fitHeight: true },
    ...solar,
  ];
  const property = "--analog-astronomy-fit";
  const range = document.createRange();
  let frame;

  function textWidth(text) {
    range.selectNodeContents(text);
    return range.getBoundingClientRect().width;
  }

  function setSize(text, size) {
    text.style.setProperty(property, `${Math.floor(size * 100) / 100}px`);
  }

  function measure() {
    frame = undefined;
    for (const { text } of targets) text.style.removeProperty(property);
    if (display.hidden || !dial.contains(display)) return;

    const fitted = [];
    for (const { text, box, fitHeight } of targets) {
      const bounds = box.getBoundingClientRect();
      const width = bounds.width - Math.max(1, bounds.width * 0.025);
      if (width <= 0) continue;
      const font = host.getComputedStyle(text);
      const scale = Math.min(
        1,
        width / textWidth(text),
        fitHeight ? bounds.height / parseFloat(font.lineHeight) : 1,
      );
      if (scale < 1) fitted.push({ text, width, size: parseFloat(font.fontSize) * scale });
    }
    for (const { text, size } of fitted) setSize(text, size);
    // Recheck optical sizing and font rounding after the first proportional fit.
    const measured = fitted.map((target) => ({ ...target, actual: textWidth(target.text) }));
    for (const { text, size, width, actual } of measured) {
      if (actual > width) setSize(text, size * width / actual);
    }
  }

  function schedule() {
    frame ??= host.requestAnimationFrame(measure);
  }

  new host.ResizeObserver(schedule).observe(dial);
  const observer = new host.MutationObserver(schedule);
  observer.observe(display, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "data-solar"],
  });
  observer.observe(document.documentElement, { attributeFilter: ["lang", "data-clock-style", "data-font-family", "style"] });
  document.fonts?.addEventListener("loadingdone", schedule);
}
