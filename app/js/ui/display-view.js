export function createDisplayView(document) {
  const root = document.documentElement;
  const display = document.getElementById("display");
  const clock = document.getElementById("clock-face");
  const calendar = document.getElementById("calendar");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const fontNote = document.getElementById("font-family-note");
  let previousFontScale;

  return function applyDisplayPreferences({ layout, theme, fontScale, fontFamily }) {
    if (root.dataset.theme !== theme) {
      root.dataset.theme = theme;
      const styles = document.defaultView.getComputedStyle(root);
      themeColor.content = styles.getPropertyValue("--color-bg").trim();
    }

    if (previousFontScale !== fontScale) {
      root.style.setProperty("--font-scale", String(fontScale / 100));
      previousFontScale = fontScale;
    }

    if (root.dataset.fontFamily !== fontFamily) {
      root.dataset.fontFamily = fontFamily;
      fontNote.hidden = fontFamily !== "dubai" && fontFamily !== "calibri";
    }

    if (display.dataset.layout !== layout) {
      display.dataset.layout = layout;
      const firstSection = layout === "calendar-first" ? calendar : clock;
      if (display.firstElementChild !== firstSection) {
        // Keep DOM and visual order in agreement without losing a focused navigation control.
        const focused = document.activeElement;
        display.prepend(firstSection);
        if (display.contains(focused) && document.activeElement !== focused) {
          focused.focus({ preventScroll: true });
        }
      }
    }
  };
}
