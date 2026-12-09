export function createClockDateFit(document) {
  const host = document.defaultView;
  const root = document.documentElement;
  const face = document.getElementById("clock-face");
  const details = face.querySelector(".clock-details");
  const astronomy = document.getElementById("astronomy-display");
  const roster = document.getElementById("alarm-roster");
  const digital = document.getElementById("clock-time");
  const dial = document.getElementById("analog-dial");
  const alarm = document.getElementById("alarm-open");
  const lines = Array.from(face.querySelectorAll(".clock-weekday, .clock-date"));
  const range = document.createRange();
  let frame;
  let previousContext;

  function setFittedSize(line, size) {
    line.style.setProperty("--clock-date-fit", `${Math.floor(size * 100) / 100}px`);
  }

  function measure(line) {
    range.selectNodeContents(line);
    return range.getBoundingClientRect().width;
  }

  function fitHeight(visible) {
    if (!visible.length || host.getComputedStyle(face).containerType !== "size") return;
    const dates = visible.map((line) => ({ line, bounds: line.getBoundingClientRect() }));
    const other = [root.dataset.clockStyle === "analog" ? dial : digital, alarm, roster, astronomy]
      .filter((element) => !element.hidden)
      .map((element) => element.getBoundingClientRect());
    const bounds = [...other, ...dates.map(({ bounds }) => bounds)];
    const top = Math.min(...bounds.map((rect) => rect.top));
    const bottom = Math.max(...bounds.map((rect) => rect.bottom));
    const excess = bottom - top - face.getBoundingClientRect().height;
    if (excess <= 0) return;

    const dateHeight = dates.reduce((height, { bounds }) => height + bounds.height, 0);
    if (excess + 1 >= dateHeight) return;
    const scale = (dateHeight - excess - 1) / dateHeight;
    const sizes = visible.map((line) => ({ line, size: parseFloat(host.getComputedStyle(line).fontSize) }));
    for (const { line, size } of sizes) setFittedSize(line, size * scale);
  }

  function fit() {
    frame = undefined;
    for (const line of lines) line.style.removeProperty("--clock-date-fit");

    const visible = lines.filter((line) => !line.hidden && line.getBoundingClientRect().width > 1);
    const fitted = [];
    for (const line of visible) {
      const available = line.getBoundingClientRect().width - 1;
      const width = measure(line);
      if (width > available) {
        const preferred = parseFloat(host.getComputedStyle(line).fontSize);
        fitted.push({ line, available, size: preferred * available / width });
      }
    }

    for (const { line, size } of fitted) setFittedSize(line, size);
    // Variable font axes and pixel rounding can make width slightly nonlinear.
    const corrections = fitted.map(({ line, available, size }) => ({ line, available, size, width: measure(line) }));
    for (const { line, available, size, width } of corrections) {
      if (width > available) setFittedSize(line, size * available / width);
    }
    fitHeight(visible);
  }

  function schedule() {
    frame ??= host.requestAnimationFrame(fit);
  }

  // Refit when the pane, analog column, or adjacent content changes size.
  const observer = new host.ResizeObserver(schedule);
  for (const element of [face, details, digital, alarm, roster, astronomy]) observer.observe(element);
  document.fonts?.addEventListener("loadingdone", schedule);

  return function fitClockDates() {
    const context = [
      root.lang, root.dir, root.dataset.clockStyle, root.dataset.fontFamily, root.dataset.ipadOrientation,
      root.style.getPropertyValue("--font-scale"), astronomy.hidden, roster.childElementCount,
      ...lines.map((line) => line.hidden ? null : line.textContent),
    ].join("\u0000");
    if (context === previousContext) return;
    previousContext = context;
    schedule();
  };
}
