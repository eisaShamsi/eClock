export function createDisplayView(document) {
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const fontNote = document.getElementById("font-family-note");
  let previousFontScale;

  return function applyDisplayPreferences({ theme, fontScale, fontFamily }, useDarkTheme) {
    const effectiveTheme = useDarkTheme ? "dark" : theme;
    if (root.dataset.theme !== effectiveTheme) {
      root.dataset.theme = effectiveTheme;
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
  };
}
