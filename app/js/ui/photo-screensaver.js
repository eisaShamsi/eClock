import { screensaverMessagesFor } from "../../locales/screensaver.js";

const PHASE_DURATION = 10 * 60_000;
const PHOTOS = ["mountains", "beach", "forest", "city"];

export function createPhotoScreensaver(document, host) {
  const section = document.getElementById("photo-screensaver");
  const image = document.getElementById("screensaver-image");
  const time = document.getElementById("screensaver-time");
  const dismissButton = document.getElementById("screensaver-dismiss");
  const label = document.getElementById("screensaver-label");
  const checkbox = document.getElementById("photo-screensaver-enabled");
  const dashboard = document.getElementById("display");
  const header = document.querySelector(".app-header");
  const settings = header.querySelector(".settings");
  const alarmEditor = document.getElementById("alarm-dialog");
  const alarm = document.getElementById("alarm-ringing");
  const adhan = document.getElementById("adhan-stop");

  let enabled = false;
  let locale;
  let snapshot;
  let hourCycle;
  let photoIndex = 0;
  let timer;
  let previousFocus;
  let suspended = false;

  function updateTime() {
    if (!snapshot || section.hidden) return;
    const value = snapshot.timeParts.map(part => part.value).join("").trim();
    if (time.textContent !== value) time.textContent = value;
    time.dir = hourCycle === "h23" ? "ltr" : document.documentElement.dir;
    time.dateTime = new Date(snapshot.instantMs).toISOString();
  }

  function setVisible(visible) {
    if (visible === !section.hidden) return;
    const restoreFocus = !visible && document.activeElement === dismissButton;
    if (visible) {
      previousFocus = document.activeElement;
      image.src = `./assets/screensaver/${PHOTOS[photoIndex]}.jpg`;
      photoIndex = (photoIndex + 1) % PHOTOS.length;
    }
    section.hidden = !visible;
    dashboard.inert = visible;
    header.inert = visible;
    if (visible) {
      updateTime();
      dismissButton.focus({ preventScroll: true });
    } else if (restoreFocus && previousFocus?.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
  }

  function eligible() {
    return enabled && !suspended && !document.hidden && !dashboard.hidden && !settings.open
      && !alarmEditor.open && alarm.hidden && adhan.hidden;
  }

  function reconcile() {
    if (!eligible()) {
      host.clearTimeout(timer);
      timer = undefined;
      setVisible(false);
    } else if (timer === undefined) {
      timer = host.setTimeout(() => {
        timer = undefined;
        if (eligible()) setVisible(section.hidden);
        reconcile();
      }, PHASE_DURATION);
    }
  }

  function dismiss() {
    host.clearTimeout(timer);
    timer = undefined;
    setVisible(false);
    reconcile();
  }

  section.addEventListener("click", dismiss);
  section.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
    }
  });

  const observer = new host.MutationObserver(reconcile);
  for (const [element, attr] of [[dashboard, "hidden"], [settings, "open"],
    [alarmEditor, "open"], [alarm, "hidden"], [adhan, "hidden"]]) {
    observer.observe(element, { attributes: true, attributeFilter: [attr] });
  }

  return {
    applySettings(preferences) {
      enabled = preferences.photoScreensaver;
      checkbox.checked = enabled;
      if (locale !== preferences.locale) {
        locale = preferences.locale;
        const messages = screensaverMessagesFor(locale);
        label.textContent = messages.label;
        dismissButton.textContent = messages.dismiss;
      }
      reconcile();
    },
    resume() {
      suspended = false;
      reconcile();
    },
    suspend() {
      suspended = true;
      reconcile();
    },
    render(clock, cycle) {
      snapshot = clock;
      hourCycle = cycle;
      updateTime();
    },
  };
}
