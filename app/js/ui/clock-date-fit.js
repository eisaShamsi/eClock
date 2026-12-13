export function createClockDateFit(document) {
  const host = document.defaultView;
  const root = document.documentElement;
  const face = document.getElementById("clock-face");
  const details = face.querySelector(".clock-details");
  const astronomy = document.getElementById("astronomy-display");
  const phase = astronomy.querySelector(".astronomy-phase");
  const phaseName = document.getElementById("astronomy-phase-name");
  const moon = document.getElementById("astronomy-moon");
  const roster = document.getElementById("alarm-roster");
  const digital = document.getElementById("clock-time");
  const dial = document.getElementById("analog-dial");
  const alarm = document.getElementById("alarm-open");
  const primaryDate = document.getElementById("clock-date");
  const countdown = document.getElementById("prayer-countdown");
  const countdownText = countdown.querySelector(".prayer-countdown-text");
  const lines = Array.from(face.querySelectorAll(".clock-weekday, .clock-date"));
  const range = document.createRange();
  let frame;
  let previousContext;

  function setFittedSize(line, size) {
    line.style.setProperty("--clock-date-fit", `${Math.floor(size * 100) / 100}px`);
  }

  function baseFontSize(line) {
    const style = host.getComputedStyle(line);
    const size = parseFloat(style.fontSize);
    if (line === phase) return size + parseFloat(style.getPropertyValue("--lunar-phase-reduction"));
    // The countdown's CSS halves the shared date size after fitting.
    return line === countdown ? size * 2 : size;
  }

  function measure(line) {
    if (line === countdown) return countdownText.getBoundingClientRect().width;
    range.selectNodeContents(line === phase ? phaseName : line);
    const width = range.getBoundingClientRect().width;
    if (line !== phase) return width;
    return width + moon.getBoundingClientRect().width + parseFloat(host.getComputedStyle(phase).columnGap);
  }

  function fitWidth(group) {
    if (!group.length) return;
    const available = group.map((line) => line.getBoundingClientRect().width - 1);
    const widthScale = () => Math.min(1, ...group.map((line, index) => available[index] / measure(line)));
    const scale = widthScale();
    if (scale >= 1) return;

    const preferred = baseFontSize(group[0]);
    for (const line of group) setFittedSize(line, preferred * scale);
    // Font axes and the moon's minimum diameter can make width slightly nonlinear.
    const correction = widthScale();
    if (correction < 1) {
      for (const line of group) setFittedSize(line, preferred * scale * correction);
    }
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
    const sizes = visible.map((line) => ({ line, size: baseFontSize(line) }));
    for (const { line, size } of sizes) setFittedSize(line, Math.max(Math.min(size, 16), size * scale));
    return true;
  }

  function fit() {
    frame = undefined;
    const hasDigitalPhase = root.dataset.clockStyle === "digital" && !astronomy.hidden;
    const candidates = [...lines, countdown];
    if (hasDigitalPhase) candidates.push(phase);
    for (const line of [...lines, countdown, phase]) line.style.removeProperty("--clock-date-fit");

    const visible = candidates.filter((line) => !line.hidden && line.getBoundingClientRect().width > 1);
    const shared = hasDigitalPhase
      ? visible.filter((line) => !line.classList.contains("clock-secondary-date"))
      : countdown.hidden ? [] : visible.filter((line) => line === primaryDate || line === countdown);
    fitWidth(shared);
    for (const line of visible) if (!shared.includes(line)) fitWidth([line]);
    // The fixed minimum size of the moon can leave a small residual overflow.
    if (fitHeight(visible) && !countdown.hidden) fitHeight(visible);
  }

  function schedule() {
    frame ??= host.requestAnimationFrame(fit);
  }

  // Refit when the pane, analog column, or adjacent content changes size.
  const observer = new host.ResizeObserver(schedule);
  for (const element of [face, details, digital, alarm, roster, astronomy, countdown]) observer.observe(element);
  document.fonts?.addEventListener("loadingdone", schedule);

  return function fitClockDates() {
    const context = [
      root.lang, root.dir, root.dataset.clockStyle, root.dataset.fontFamily, root.dataset.ipadOrientation,
      root.style.getPropertyValue("--font-scale"), astronomy.hidden, roster.childElementCount,
      root.dataset.clockStyle === "digital" && !astronomy.hidden ? phaseName.textContent : "",
      countdown.hidden ? "" : countdownText.textContent,
      ...lines.map((line) => line.hidden ? null : line.textContent),
    ].join("\u0000");
    if (context === previousContext) return;
    previousContext = context;
    schedule();
  };
}
