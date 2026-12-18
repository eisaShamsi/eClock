import { ISLAMHOUSE_ADHAN_VOICES } from "../prayer/adhan-recordings.js";

function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createPrayerView(document, { searchCities, cityLabel, onSelectCity, onAdhanFile, onAdhanPreview }) {
  const section = document.getElementById("prayer-times");
  const option = document.getElementById("show-prayer-times");
  const controls = document.getElementById("prayer-settings-controls");
  const schedule = document.getElementById("prayer-schedule");
  const statusMessage = document.getElementById("prayer-status");
  const activeStatus = document.getElementById("prayer-active-status");
  const adhanOption = document.getElementById("play-adhan");
  const adhanControls = document.getElementById("adhan-audio-controls");
  const adhanEnable = document.getElementById("adhan-enable-audio");
  const adhanPreviews = document.getElementById("adhan-previews");
  const adhanAudioStatus = document.getElementById("adhan-audio-status");
  const adhanRecording = document.getElementById("adhan-recording");
  const bundledRecordings = document.getElementById("adhan-bundled-recordings");
  const onlineRecordings = document.getElementById("adhan-online-recordings");
  const importedRecordings = document.getElementById("adhan-imported-recordings");
  const adhanStop = document.getElementById("adhan-stop");
  const adhanFileStatus = document.getElementById("adhan-file-status");
  const adhanFajrFallback = document.getElementById("adhan-fajr-fallback");
  const adhanRegularFallback = document.getElementById("adhan-regular-fallback");
  const adhanLocalNote = document.getElementById("adhan-local-note");
  const adhanOnlineFallback = document.getElementById("adhan-online-fallback");
  const adhanOnlineFallbackRecording = document.getElementById("adhan-online-fallback-recording");
  const settingsSummary = document.querySelector(".settings-toggle");
  const durorBack = document.getElementById("duror-back");
  const refresh = document.getElementById("prayer-refresh-location");
  const cityNameOutput = document.getElementById("prayer-city-name");
  const citySearch = document.getElementById("prayer-city-search");
  const cityResults = document.getElementById("prayer-city-results");
  const citySearchStatus = document.getElementById("prayer-city-search-status");
  const recordingLabels = {
    makkah: "adhanMakkah", madinah: "adhanMadinah",
    azhar: "adhanAzhar", jerusalem: "adhanJerusalem", alafasy: "adhanAlafasy",
  };
  const fileControls = [
    ["regular", "adhanRegularFile"], ["fajr", "adhanFajrFile"],
  ].map(([kind, labelKey]) => ({
    kind,
    group: document.getElementById(`adhan-${kind}-file-group`),
    input: document.getElementById(`adhan-${kind}-file`),
    remove: document.getElementById(`adhan-remove-${kind}`),
    label: document.getElementById(`adhan-${kind}-file-label`),
    choose: document.getElementById(`adhan-${kind}-file-choose`),
    labelKey,
  }));
  const previewControls = [
    { kind: "regular", name: "dhuhr", labelKey: "adhanRegularFile" },
    { kind: "fajr", name: "fajr", labelKey: "adhanFajrFile" },
  ].map((preview) => ({
    ...preview,
    button: document.getElementById(`adhan-preview-${preview.kind}`),
  }));
  const labels = [
    [document.getElementById("prayer-settings-heading"), "title"],
    [document.getElementById("prayer-countdown-setting-label"), "nextPrayerCountdownSetting"],
    [document.getElementById("prayer-settings-label"), "settingsLabel"],
    [document.getElementById("prayer-heading"), "title"],
    [document.getElementById("prayer-city-label"), "cityLabel"],
    [refresh, "refreshLocation"],
    [document.getElementById("play-adhan-label"), "adhanSetting"],
    [adhanEnable, "adhanActivate"],
    [document.getElementById("adhan-credits"), "adhanCredits"],
    [document.getElementById("adhan-recording-label"), "adhanRecording"],
    [adhanStop, "adhanStop"],
    [adhanFajrFallback, "adhanFajrFallback"],
    [document.getElementById("adhan-regular-fallback-kind"), "adhanRegularFile"],
    [document.getElementById("adhan-regular-fallback-recording"), "adhanMakkah"],
    [adhanLocalNote, "adhanLocalRecording"],
    [document.getElementById("adhan-online-fallback-label"), "adhanOfflineFallback"],
    ...Array.from(adhanRecording.options, (entry) => [entry, recordingLabels[entry.value]]),
    ...fileControls.flatMap(({ label, choose, remove, labelKey }) => (
      [[label, labelKey], [choose, "adhanChooseFile"], [remove, "adhanRemoveFile"]]
    )),
  ];
  const islamHouseOptions = ISLAMHOUSE_ADHAN_VOICES.map(({ id, ar, en, fajrOnly, bundled }) => {
    const option = document.createElement("option");
    option.value = id;
    option.toggleAttribute("data-fajr-only", fajrOnly);
    (bundled ? bundledRecordings : onlineRecordings).append(option);
    return { option, ar, en, fajrOnly };
  });
  const entries = Array.from(schedule.querySelectorAll("[data-prayer]"), (tile) => {
    const name = tile.dataset.prayer;
    const marker = name === "sunrise" ? null : document.createElement("dd");
    if (marker) {
      marker.className = "prayer-active-marker";
      marker.hidden = true;
      tile.append(marker);
    }
    return { name, label: tile.querySelector("dt"), value: tile.querySelector("bdi"), tile, marker };
  });
  let lastMessages;
  let cities = [];
  let activeIndex = -1;
  let editing = false;
  let composing = false;
  let selectedLabel = "";

  adhanEnable.addEventListener("click", (event) => {
    if (adhanEnable.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, { capture: true });

  for (const { name, button } of previewControls) {
    button.addEventListener("click", () => {
      if (!button.hidden) onAdhanPreview?.(name);
    });
  }

  for (const { kind, input, remove } of fileControls) {
    input.addEventListener("change", () => {
      const file = input.files[0];
      input.value = "";
      if (file) onAdhanFile?.(kind, file);
    });
    remove.addEventListener("click", () => onAdhanFile?.(kind, null));
  }

  function updateCities(matches, statusText = "") {
    cities = matches;
    activeIndex = -1;
    citySearch.removeAttribute("aria-activedescendant");
    cityResults.replaceChildren(...cities.map((city) => {
      const choice = document.createElement("li");
      choice.id = `prayer-city-option-${city.id}`;
      choice.dataset.cityId = city.id;
      choice.dir = "auto";
      choice.setAttribute("role", "option");
      choice.setAttribute("aria-selected", "false");
      choice.textContent = cityLabel(city);
      return choice;
    }));
    cityResults.scrollTop = 0;
    cityResults.hidden = !cities.length;
    const expanded = String(Boolean(cities.length));
    if (citySearch.getAttribute("aria-expanded") !== expanded) {
      citySearch.setAttribute("aria-expanded", expanded);
    }
    updateText(citySearchStatus, statusText);
  }

  function synchronizeCities(allowEmpty = false) {
    const query = editing ? citySearch.value.trim() : "";
    const hasQuery = /[\p{L}\p{N}]/u.test(query.replaceAll("\u0640", ""));
    const matches = hasQuery || allowEmpty ? searchCities(hasQuery ? query : "", 20) : [];
    updateCities(matches, hasQuery && !matches.length ? lastMessages.noCities : "");
  }

  function highlightCity(offset) {
    const previous = cityResults.children[activeIndex];
    previous?.setAttribute("aria-selected", "false");
    activeIndex = activeIndex === -1 ? (offset > 0 ? 0 : cities.length - 1)
      : (activeIndex + offset + cities.length) % cities.length;
    const choice = cityResults.children[activeIndex];
    choice.setAttribute("aria-selected", "true");
    citySearch.setAttribute("aria-activedescendant", choice.id);
    choice.scrollIntoView({ block: "nearest" });
  }

  function cancelEdit() {
    editing = false;
    composing = false;
    citySearch.value = selectedLabel;
    updateCities([]);
  }

  function chooseCity(city) {
    editing = false;
    updateCities([]);
    citySearch.focus({ preventScroll: true });
    onSelectCity(city);
  }

  citySearch.addEventListener("input", (event) => {
    editing = true;
    if (!composing && !event.isComposing) synchronizeCities();
  });
  citySearch.addEventListener("compositionstart", () => {
    editing = true;
    composing = true;
    updateCities([]);
  });
  citySearch.addEventListener("compositionend", () => {
    composing = false;
    if (document.activeElement === citySearch) synchronizeCities();
  });
  citySearch.addEventListener("blur", cancelEdit);
  citySearch.addEventListener("keydown", (event) => {
    // Some WebKit versions flag the IME's committing Enter with keyCode 229 only.
    if (composing || event.isComposing || event.keyCode === 229) return;

    if (event.key === "Escape" && (editing || !cityResults.hidden)) {
      event.preventDefault();
      cancelEdit();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (cityResults.hidden) synchronizeCities(true);
      if (cities.length) {
        event.preventDefault();
        highlightCity(event.key === "ArrowDown" ? 1 : -1);
      }
    }
    if (event.key === "Enter" && !cityResults.hidden) {
      event.preventDefault();
      const index = activeIndex === -1 && cities.length === 1 ? 0 : activeIndex;
      if (index !== -1) chooseCity(cities[index]);
    }
  });
  cityResults.addEventListener("mousedown", (event) => {
    if (event.button === 0 && event.target.closest("[role='option']")) event.preventDefault();
  });
  cityResults.addEventListener("click", (event) => {
    const choice = event.target.closest("[role='option']");
    if (!choice) return;

    const city = cities.find(({ id }) => id === choice.dataset.cityId);
    if (city) chooseCity(city);
  });

  // Keep a saved city's schedule visible while a replacement location is being requested.
  return function renderPrayer({
    enabled, status, times, messages, selectedCity, cityName = "", timeDirection = "auto",
    playAdhan = false, adhanStatus = null, activePrayer = null,
    adhanRecordingId = "makkah", adhanPlaying = false, adhanFiles = {}, adhanFileFailed = false,
    adhanPreview,
  }) {
    selectedLabel = selectedCity ? cityName : "";
    if (!editing && citySearch.value !== selectedLabel) citySearch.value = selectedLabel;

    if (messages !== lastMessages) {
      for (const [element, key] of labels) updateText(element, messages[key]);
      bundledRecordings.label = messages.adhanBundledRecordings;
      onlineRecordings.label = messages.adhanOnlineRecordings;
      importedRecordings.label = messages.adhanImportedRecordings;
      const { lang, dir } = document.documentElement;
      const useArabic = lang === "ar-AE";
      for (const { option, ar, en, fajrOnly } of islamHouseOptions) {
        const name = useArabic ? ar : en;
        option.lang = fajrOnly ? lang : useArabic ? "ar" : "en";
        option.dir = fajrOnly ? dir : useArabic ? "rtl" : "ltr";
        const isolatedName = !useArabic && dir === "rtl" ? `\u2066${name}\u2069` : name;
        updateText(option, fajrOnly ? `${isolatedName} — ${messages.adhanFajrFile}` : name);
      }
      for (const { button, labelKey } of previewControls) {
        updateText(button, messages.adhanPreviewLabel.replace("{recording}", () => messages[labelKey]));
      }
      for (const { name, label } of entries) updateText(label, messages[name]);
      citySearch.placeholder = messages.cityPlaceholder;
      cityResults.setAttribute("aria-label", messages.chooseCity);
      lastMessages = messages;
      if (!composing && (editing || !cityResults.hidden)) {
        synchronizeCities(!cityResults.hidden);
      }
    }

    option.checked = enabled;
    controls.hidden = !enabled;
    adhanOption.checked = playAdhan;
    const adhanEnabled = enabled && playAdhan;
    adhanControls.hidden = !adhanEnabled;
    if (adhanRecording.value !== adhanRecordingId) adhanRecording.value = adhanRecordingId;
    onlineRecordings.hidden = adhanPreview === undefined;
    const hideActivator = adhanPreview !== undefined
      || ["adhanReady", "adhanRecordingUnavailable"].includes(adhanStatus);
    if (adhanEnabled && hideActivator && document.activeElement === adhanEnable) {
      adhanOption.focus({ preventScroll: true });
    }
    adhanEnable.hidden = !adhanEnabled || hideActivator;
    adhanEnable.setAttribute("aria-disabled", String(adhanStatus === "adhanActivating"));
    for (const { kind, button } of previewControls) {
      const available = adhanEnabled && adhanPreview?.[kind] === true;
      if (!available && document.activeElement === button) {
        const focusTarget = adhanEnabled ? adhanRecording : enabled ? adhanOption : option;
        focusTarget.focus({ preventScroll: true });
      }
      button.hidden = !available;
    }
    adhanPreviews.hidden = previewControls.every(({ button }) => button.hidden);
    updateText(adhanAudioStatus, adhanEnabled ? messages[adhanStatus] ?? "" : "");
    for (const { kind, group, input, remove } of fileControls) {
      const { editable = false, present = false } = adhanFiles?.[kind] ?? {};
      group.hidden = !editable;
      if (adhanEnabled && editable && !present && document.activeElement === remove) {
        input.focus({ preventScroll: true });
      }
      remove.hidden = !present;
    }
    adhanFajrFallback.hidden = !adhanFiles?.fajr?.editable || adhanFiles.fajr.present || !adhanFiles.fajr.usesDefault;
    const selectedRecording = adhanRecording.selectedOptions[0];
    const fajrOnly = selectedRecording?.hasAttribute("data-fajr-only");
    adhanLocalNote.hidden = selectedRecording?.parentElement !== importedRecordings;
    adhanRegularFallback.hidden = !fajrOnly;
    adhanOnlineFallback.hidden = selectedRecording?.parentElement !== onlineRecordings;
    if (!adhanOnlineFallback.hidden) {
      const useArabic = document.documentElement.lang === "ar-AE";
      updateText(adhanOnlineFallbackRecording, fajrOnly
        ? `${messages.adhanFajrFile} — ${useArabic ? "أحمد خلف" : "Ahmed Khalaf"}` : messages.adhanMakkah);
    }
    updateText(adhanFileStatus, adhanEnabled && adhanFileFailed ? messages.adhanFileError : "");
    if (!adhanPlaying && document.activeElement === adhanStop) {
      const focusTarget = settingsSummary.getClientRects().length ? settingsSummary : durorBack;
      focusTarget.focus({ preventScroll: true });
    }
    adhanStop.hidden = !adhanPlaying;
    section.hidden = !enabled;
    cityNameOutput.hidden = !cityName;
    updateText(cityNameOutput, cityName);
    refresh.disabled = status === "locating";
    schedule.hidden = !times;
    const statusText = status === "ready" ? cityName : messages[status] ?? "";
    updateText(statusMessage, statusText);

    let activeName;
    for (const { name, value, tile, marker } of entries) {
      if (!schedule.hidden) {
        if (value.dir !== timeDirection) value.dir = timeDirection;
        updateText(value, times[name] ?? "—");
      }
      if (!marker) continue;

      const isActive = enabled && !schedule.hidden && name === activePrayer;
      if (marker.hidden !== !isActive) marker.hidden = !isActive;
      if (isActive) {
        activeName = name;
        if (tile.getAttribute("aria-current") !== "true") tile.setAttribute("aria-current", "true");
        updateText(marker, messages.prayerDue);
      } else {
        tile.removeAttribute("aria-current");
      }
    }
    updateText(activeStatus, activeName ? messages.prayerNow.replace("{prayer}", () => messages[activeName]) : "");
  };
}
