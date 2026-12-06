# eClock — Software Design Description

**Status** — Foundation design with implementation updates. Target-device release acceptance is pending.

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

This design serves the 23 original requirements and owner-approved refinements in the SRS. The release targets iPadOS 17 and later on iPad. Include a legacy iPad Pro running iPadOS 17.7.11 in the App Store candidate's acceptance matrix. [Requirements](SRS.md) · [Language policy](LANGUAGE-POLICY.md) · [Official identity](IDENTITY.md) · [Traceability](REQUIREMENTS-TRACEABILITY.md) · [Test plan](TEST-PLAN.md)

<a id="architecture"></a>

## Architecture and proposed directory structure

Bundle the shared HTML, CSS, and native JavaScript frontend inside an iPad application and render it in `WKWebView`. The web runtime provides the device clock, time-zone formatting, and local storage. Use a small platform adapter for app version metadata, system location permission, and local alarm notifications and audio. Keep the domain model independent of the DOM and storage so that fixed timestamps, civil dates, and settings can be exercised in automated tests. Use the system font stack and package fonts needed for script coverage.

```text
app/
  index.html                 Application entry point
  sw.js                      Service worker for browser development and regression tests
  assets/                    Flag, fonts, audio and screensaver photos
  css/                       Responsive layout, component and theme styles
  locales/                   UTF-8 message packs and reviewed locale registry
  js/
    main.js                  Bootstrap and application composition
    platform.js              Platform metadata, location and alarm adapters
    clock/                   System clock, scheduling and time-zone adapter
    alarm/                   Daily alarm records, matching and bundled tone playback
    calendar/                Gregorian/Hijri dates, grid and navigation
    i18n/                    Locale loading, messages, formatters and preferences
    settings/                Defaults, validation, migration and storage
    ui/                      Clock, calendar, settings and About views
tests/
  unit/                      Deterministic domain and adapter tests
  browser/                   Browser, installation and offline regression tests
  fixtures/                  Source-documented reference dates and test data
```

`app/` is the shared source for the native bundle and the local browser test harness. The native target supplies the application icon, metadata, and an app-local resource origin. Keep tests and project documents outside the runtime, with required licenses and credits included as app resources.

On startup, the application loads validated preferences and a bundled locale, resolves the display time zone, and samples the system clock. The clock and calendar use the same sample for a consistent display at midnight. The UI renders the resulting view state and forwards user actions to the corresponding module. View state such as the month currently being browsed is distinct from the saved preferences. Browser-facing dependencies enter through the clock, settings, locale, and caching boundaries.

<a id="clock-and-calendar"></a>

## Clock and calendar

### Device clock and time zone

The clock samples the device's current timestamp at each update. Schedule the next update at the displayed second boundary when seconds are enabled and at the displayed minute boundary when they are hidden. Re-read the timestamp after any delayed callback, when the document returns to view, on `pageshow`, and after clock preferences change. Refresh the selected zone's civil date from the same timestamp. A clock adjustment, suspension, or tab return is therefore reflected on the next refresh without accumulated timer error.

Format time through `Intl.DateTimeFormat` with an explicit IANA zone, display locale, and numbering system. Use `hourCycle` values `h12` and `h23` to distinguish 12-hour and 00–23-hour displays. Show the locale's day-period marker for 12-hour time and include the seconds field only when enabled. Validate the displayed options against the target browser, including non-whole-hour offsets, upcoming and historical daylight-saving transitions within the supported range, and the midnight rendering.

The bundled IANA `zone.tab` catalog from release `2026f` contains 418 geographic IDs. The selector groups the IDs supported by the current browser and lists device time and UTC first. If a saved selection is unavailable, keep its value visible and use the device zone until the user chooses another option. The browser's own time-zone database supplies offsets and daylight-saving rules, and the picker needs no geolocation or external requests. [IANA release](https://data.iana.org/time-zones/releases/tzdata2026f.tar.gz)

The UI offers an Abu Dhabi entry alongside Dubai. The saved Abu Dhabi choice uses the application key `abu-dhabi` and resolves to `Asia/Dubai` for calculation. The selected entry retains its own localized label. Both choices produce the same time, date, and calendar transitions.

Display `h23` as four digits in hour-minute order. Give optional seconds a narrow non-breaking separator and a smaller type size. Provide equivalent text for assistive technology with distinct hour, minute, and second fields. The `h12` display retains colons and the locale's day-period marker.

### Daily alarms

Store an ordered list of up to four alarms in local preferences. Each entry has a stable identifier, optional name, enabled state, wall-clock time, and tone. The clock's Alarms button opens an editor with separate controls for each entry. Migrate a Build 6 singleton if it was enabled or its time or tone differs from the former default. Unchanged singleton defaults produce an empty list. A new entry starts disabled at `07:00` with the twin-bell tone. [Alarm records](../app/js/alarm/records.js) · [Original tone files and license](../app/assets/audio/alarms/SOURCES.md)

Match each enabled alarm against the live clock's current minute in its effective time zone. A per-alarm civil-day receipt prevents replay after Stop, clock correction, or a repeated daylight-saving minute. Queue simultaneous occurrences in saved order. Stop or a 60-second cap advances to the next alarm. Clear the queue when the view leaves the foreground, and remove entries that are disabled, deleted, or rescheduled while waiting. Calendar previews and the prayer-time controller keep their independent schedules. [Alarm verification](TEST-PLAN.md#t-clk-005)

The native bridge accepts requests from the bundled main frame and prompts for notification authorization only after an explicit user action. Reconcile one app-owned repeating calendar notification per enabled alarm with the selected clock zone, using the device zone when selected. Remove obsolete requests, including the old singleton request, and replace requests whose schedule or sound changed. Bundle six PCM WAVs for native foreground previews and ringing and copy them to the app bundle root for notification sounds. Suppress the app's own alarm notification presentation while the foreground clock handles ringing. Outside the app, iPadOS delivers standard local notifications and sounds according to its settings. [Apple local notifications](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app) · [Apple custom notification sounds](https://developer.apple.com/documentation/usernotifications/unnotificationsound)

### Civil dates and navigation

Maintain a date-only model. To resolve today, derive numerical Gregorian year, month, and day from the current timestamp in the selected zone using an explicitly configured Gregorian/Latin-digit formatter and `formatToParts`. Convert that civil date to a day ordinal for arithmetic and comparisons. Each calendar adapter converts between its date fields and the day ordinal and supplies month lengths and weekdays. Use proleptic Gregorian rules within the agreed navigation bounds, including the century and 400-year leap rules. Calendar steps, leap rules, and grid offsets work on civil dates. Daylight-saving gaps, repeated local times, and host-zone changes leave that arithmetic independent of the length of a day.

The viewer takes a calendar, a year and month, today's ordinal, and a first weekday. It computes the grid and headers together and marks the cell whose ordinal equals today. When browsing another month, a clock refresh updates today's marker where applicable and preserves the browsed month. A following-today view tracks the selected zone across midnight. “Today” samples the current time and returns to the month containing that date. Previous/next month and year operate on the selected calendar, including year boundaries. A calendar change proposes preserving the browsed month's first civil day as the view anchor, or today's date while following today.

A populated month cell carries its civil ordinal and can open a date preview. Hold the ordinal in session state, format it with the configured calendars for the date line below the clock, and calculate its prayer timetable in the active prayer location's time zone. The clock's instant, the actual current-day marker, and adhan timing still come from the live time path. Today clears the selected ordinal. [Date preview verification](TEST-PLAN.md#t-cal-018)

Shade the final two weekday headings and their populated day cells based on the selected first weekday. A Saturday start marks Thursday and Friday. The Today marker retains its own stronger highlight within those columns.

The main calendar is Gregorian by default and can be changed to the calculated Hijri calendar. A separate secondary selector offers the other main calendar and supported browser calendars. The additional calendar IDs are Hebrew, Persian, Chinese, Japanese, Indian National, Buddhist, Coptic, Ethiopic, Korean Dangi, Minguo, and Umm al-Qura. Verify each ID by checking the calendar resolved by `Intl.DateTimeFormat`. Use UTC to format each Gregorian civil day in that calendar after resolving it in the selected display zone. If the browser cannot resolve a saved secondary calendar, retain the choice, report its availability in settings, and show the primary calendar.

The primary month determines the grid and all navigation. Each occupied cell pairs its bold primary day with a smaller secondary day for the same civil ordinal. The secondary calendar span appears under the primary month title. In the paired clock readout, center the weekday once above the primary date and place the secondary date below it. The secondary date uses a distinct text color chosen for each theme and for the highlighted Today cell. [Upstream month view](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/app.js#L579-L633)

An optional week-number column labels each displayed row using the selected first weekday and the Gregorian week-year. Week 1 contains January 4. A Monday start produces ISO 8601 numbers. Calculate the label from the entire row, including days outside the displayed month, with either primary calendar. Persist the visibility setting independently and default it to off.

### Calculated Hijri calendar

eClock uses Eisa Rashid ALSHAMSI's Hijri Calendar project as the calculation reference for *al-Tawfiqāt al-Ilhāmiyyah* (التوفيقات الإلهامية), its tabular method. This is the Friday-epoch Type Ic variant. The epoch is Julian Day Number 1948440, corresponding to 16 July 622 in the Julian calendar and 19 July 622 in the proleptic Gregorian calendar. Its 10,631-day cycle has leap years 2, 5, 7, 10, 13, 15, 18, 21, 24, 26 and 29. Odd months have 30 days, even months have 29, and the last month has 30 days in leap years. The integer conversion is local and independent of the browser's Islamic calendar data. [Upstream tabular method, revision `0436e32`](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/hijri.js#L3243-L3290) · [Independent Type Ic reference](https://webspace.science.uu.nl/~gent0113/islam/islam_tabcal_variants.htm)

Gregorian navigation runs from year 1 to 9999 CE and Hijri navigation from 1 to 9999 AH. Each range is expressed in its own calendar. A browsed month uses its first day as the civil anchor across calendar switches, with the nearest supported month used if that anchor falls outside the target range. When the current date is out of range, the followed calendar view states that the date is unavailable. The display day changes at midnight in the selected time zone. The view names the method and explains that moon-sighting announcements can give a different date. Hijri month names and both numeral systems are provided locally. [Calendar acceptance cases](TEST-PLAN.md#t-cal-002)

The manual correction control follows the founder's Hijri Calendar's minus, displayed value, plus, and reset pattern. The setting is a single local preference of −1, 0, or +1 applied uniformly to the displayed Hijri dates. A positive correction advances the displayed Hijri date one day. Calendar grids and their weekday headers use the corrected mapping to physical civil days, including when the correction crosses a month boundary. Gregorian dates and the clock's selected-zone instant are independent of this setting. Zero restores the original tabular calculation. [Upstream correction controls](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/index.html#L207-L215)

### Prayer times

The optional daily schedule sits below the month grid and defaults to off. A dedicated Prayer times group in Settings contains the visibility switch, a city field that shows suggestions as the user types, and an explicit location button. Store the visibility setting and the selected public city identifier. Selecting a city discards a pending location response and restores the manual schedule on reload. When no city is selected, a reload may request a fresh fix if location permission is already granted. The native app requests system permission through Core Location. Device coordinates stay in session memory. The app sends no coordinates or network requests to a prayer or geocoding service.

The local GeoNames subset includes 7,512 cities, with eight UAE favorites and a searchable international catalog. Each preset supplies coordinates, an IANA zone, and available elevation. Display the manual city name above the schedule. For a device fix, display the approximate name of the nearest catalog city within 60 km when available. [GeoNames export and license](https://www.geonames.org/export/) · [Bundled catalog provenance](../app/js/prayer/geonames-cities.js)

Calculate the five prayers and sunrise with the astronomical model and method profiles from the founder's Hijri Calendar. Use the city zone for a manual selection and the device zone for device coordinates. Use the UAE profile for `Asia/Dubai` and the Hijri Calendar MWL default for zones without a regional profile. Resolve each event instant in the prayer zone to apply daylight-saving offsets. The separate clock zone and month navigation leave the prayer schedule on the current day of its prayer zone. Format each event to the minute using the clock's selected numerals and hour cycle. Center each time in its tile. Use the upstream angle-based fallback for missing twilight events when sunrise and sunset are available. Show a dash when a specific event cannot be calculated. [Pinned Hijri Calendar model](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/prayer-times.js)

Use the pinned Hijri Calendar implementation as the reference for calculation results. Published local timetables provide supplementary checks for specific dates and locations. [Prayer schedule verification](TEST-PLAN.md#t-cal-011)

During the scheduled minute, accent the matching prayer tile and expose a text marker and a polite status announcement. Use the same rounded event instant for display and scheduling so a user's language, numerals, 12/24-hour mode, and separate clock zone leave the trigger unchanged. Sunrise stays visible in the schedule. It has no prayer trigger.

Store the adhan playback switch separately within Prayer times settings. It defaults to off. The installed iPad app sends foreground playback through the native bridge to `AVAudioPlayer`, using the saved setting after a relaunch. Request the `AVAudioSession` playback category for the recording so the call can be heard in Silent Mode at the device's media volume and current audio output. The browser harness uses Web Audio and offers a session activation control where a user gesture is required. The foreground clock checks the active prayer minute and remembers recent prayer instants to suppress repeats on refresh or clock correction. It skips missed calls after the matching minute and stops playback on opt-out, hiding the prayer schedule, or leaving the foreground. Full adhan recordings are foreground audio. A standard iPadOS notification uses a custom sound shorter than 30 seconds. [Apple playback audio session](https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/playback) · [Apple custom notification sounds](https://developer.apple.com/documentation/usernotifications/unnotificationsound) · [Adhan verification](TEST-PLAN.md#t-cal-016)

#### Adhan recording selection and stop

Save the selected recording identifier in `calendar.adhanRecordingId` independently of `playAdhan` and the prayer city. Older records and unknown identifiers resolve to `default`. The default sets separate bundled tracks for Fajr and the other prayer calls. The Makkah and Madinah choices bundle regular tracks from the Grand Mosque and the Prophet’s Mosque. Package these recordings and their bilingual credits for offline playback. Distribution requires a verifiable source, permission, and attribution for each recording. The Al-Azhar and Al-Aqsa choices accept local recordings. Verified redistributable recordings from those mosques have yet to be identified. [Recording credits and license terms](../app/assets/audio/credits.html)

For a slot without a bundled track, let the user choose or remove an audio file. Web Audio verifies that the file can be decoded before an IndexedDB transaction saves its bytes under the selected recording ID and slot. A failed replacement leaves the previously saved file available. The browser stores these files in its own context on the device. Adding, changing, playing, or removing an added file uses no network request for that file. The regular slot serves Dhuhr, Asr, Maghrib, and Isha. If a regular recording is available and the selected option has no Fajr track, play the bundled dawn call at Fajr. A supplied Fajr track can play on its own. A regular call remains silent while its slot is empty. An option with both slots empty prompts the user to add a recording.

Show a localized stop button during playback. On activation, stop the current recording and hide the button. Keep the scheduled event marked as handled so repeated updates within the same minute cannot restart it. The prayer highlight and saved opt-in continue to follow their own state. A later prayer can play when the app is in the foreground with its audio path available. The recording settings offer regular and Fajr previews when the corresponding recording is available. Previews use the selected playback path and leave the live prayer schedule independent. [Recording selection and stop procedure](TEST-PLAN.md#t-cal-017)

### Dirat Al-Duror

An independent calendar setting reveals the launcher below the month grid and any prayer schedule. It opens a full-page wheel within the local app shell. The seasonal details use a separate full-page view driven by the wheel's selected civil date and active Suhail start. Returning from the details restores those selections and returns focus to the details control. Returning from the wheel restores the browsed month and moves focus to the calendar launcher. First opening and the Today button use the current civil day in the selected clock time zone.

The local data model adapts the Hijri Calendar wheel and its traditional periods. The upstream specification cites *Al-Durur wa Al-Tawaliʿ* (الدرور والطوالع) from the Sheikh Zayed Grand Mosque Centre. The wheel places 20 June at the top and progresses counterclockwise. The Suhail cycle contains 36 ten-day periods followed by five or six days of Al-Masariq. Its default start is the Liwa reference of 15 August. The Hijri band applies the user's manual Hijri correction. Users can select a date with the day controls or by dragging the date pointer from its tip outside the rim. Format that same civil day in the configured primary calendar and the available secondary selection. The accompanying text identifies the active periods. The bundled wheel, period data and interface labels work offline with the Liwa reference without requesting location. [Hijri Calendar design and references](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/DIRAT_DUROR_SPEC.md)

Request a browser location fix when the user chooses the location action inside the wheel. Compute the local Suhail start from that fix and retain the result in memory for the running app. Keep the coordinates out of persistent storage and app network requests. A fresh app instance starts with the Liwa reference, and a control inside the wheel restores that reference during the session. A denied request or a missing fix preserves the start already in use, whether Liwa or a previously computed local start. A supplied position with no local date, including above 37° N, clears the previous local start and labels the wheel with the Liwa reference. When the cached app opens offline, the location action remains usable if the browser supplies a fix. The wheel and prayer schedule manage their own location requests and state under the browser's shared site permission. [Upstream Suhail model and regional table](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/hijri.js#L1389-L1481)

Use the original Zayed piecewise model from 12° through 36° N. For valid coordinates outside that band that can use a local date, select the nearest entry in the source's regional table. This includes a valid fix at 0° latitude. Calculate the offset as the civil-day difference between that year's local start and 15 August. Apply it to the Duror cycle and the seasonal winds, marine squalls and major seasons. The remaining rings retain their original dates, and the wheel keeps the currently selected civil date in the clock's selected time zone. [Upstream offset and Duror rendering](https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/app.js#L5995-L6018) · [Local Suhail verification](TEST-PLAN.md#t-cal-015)

<a id="localization"></a>

## Internationalization

- Use UTF-8 throughout and canonical BCP 47 tags in the locale registry. The 36 development packs carry their own interface messages, script direction, and native display names. The added packs use the browser's preinstalled locale data for date patterns, calendar names, weekdays, and numeric formatting. Arabic is the default. Verify complete packs and applicable typography before declaring them supported. [Language policy](LANGUAGE-POLICY.md)
- Keep language tag, direction preference, numbering system, calendar, display zone, and first weekday in distinct settings. Direction can follow the locale's default or be explicitly set to RTL or LTR. Setting an override changes `dir` while preserving `lang` and other preferences. Use the complete Arabic pack as the recovery path for an invalid or unavailable locale, respecting any explicit direction override. Provide script coverage for RTL including Arabic, Persian, Urdu and Hebrew, plus Latin, Cyrillic, CJK and other scripts as the approved roster expands.
- Set `lang` and `dir` on the document and tag separately attributed text with its own language and direction. Use CSS logical properties throughout layout. Isolate mixed-direction fragments such as IANA identifiers, versions, and interpolated text with semantic BiDi markup such as `bdi`. Keep labels as whole translatable messages with named placeholders and insert the result as text. Prefer locale-aware date and number formatting with explicit options. Layer script-appropriate system fonts with a vetted bundled fallback when needed.
- Store the numeral preference as automatic, `arab`, or `latn`. Automatic selects known native digits for Arabic, Persian, Bengali, and Burmese, and follows the browser locale's default elsewhere. An explicit choice stays in place across language changes. Use the resolved numeral system for clock fields, calendar headings, days, week numbers, and localized numeric settings. A language change preserves the calendar, time zone, first weekday, and hour format. Technical identifiers preserve their literal spelling and use direction isolation. Test the target browser's resolved Intl capabilities and document any local fallback.
- Package all shipped packs, direction metadata, local names, and required fonts with the same version as the app. Load and switch between them offline using application-local URLs. Validate key coverage, native-speaker review, shaping, calendar labels, direction, numeral switching, and offline loading before declaring a language supported.

<a id="interface-and-identity"></a>

## Interface, accessibility, and identity

Use one balanced dashboard in portrait and landscape. Scale the clock within its available pane while keeping the complete month and enabled optional content visible. Separate the clock and calendar by 4 CSS px across columns in landscape and across rows in portrait. The gap distinguishes the sections while preserving the available display space. The six prayer and sunrise tiles sit below a centered schedule title and city. Keep the full Arabic weekday names on a common adaptive font size chosen for all seven headings. CSS custom properties provide light, dark, and amber tokens. Support a user-controlled font scale, account for safe-area insets, and allow ordinary browser zoom.

Keep the principal dashboard within the visible screen when Settings is closed. In the installed iPad app, hide the app title and Settings control after five seconds of touch and keyboard inactivity. Reveal them on touch or when needed for accessible navigation while preserving the dashboard layout. Keep the header visible while a header control holds focus or Settings is open. Settings and seasonal details have their own space for controls and longer content.

Automatic dimming derives a temporary rendered theme from UIKit's current screen brightness and a session reference that tracks the highest valid reading since opt-in or launch. Enter the dark theme and apply the smooth brightness filter below 0.35 when the drop reaches the larger of 0.03 and a quarter of the reference. Restore the saved theme and full content brightness if the drop is half that trigger or less, brightness reaches 0.35, or the setting is turned off. Invalid readings clear the reference and exit the override. The content brightness factor stays at or above 0.70. iPadOS retains control over system brightness. [Dimming verification](TEST-PLAN.md#t-ui-009)

Manage the app's idle timer in UIKit starting when a native eClock view attaches to a foreground scene. Acquire the hold without waiting for WebKit and reassert it on scene and application activation. Preserve the hold during transient foreground inactivity. Release it on scene background, disconnect, or view detach and restore the prior idle-timer state once the last foreground window leaves. [UIKit idle timer](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [Keep-awake verification](TEST-PLAN.md#t-sys-007)

Display the system's current Guided Access session status in the installed iPad app's display settings. Provide setup instructions for setting a Guided Access passcode and enabling supported biometrics in iPadOS. An opt-in clock reminder opens these instructions when UIKit has not confirmed an active session. iPadOS manages session entry, exit, and authentication as well as device locking and the app sandbox. Record protected exit on physical iPad separately from the app's foreground idle-timer check. [Guided Access on iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0) · [Apple iPadOS sandboxing](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1) · [Guided Access verification](TEST-PLAN.md#guided-access-exit-verification)

Use native controls, visible focus, accessible names, keyboard navigation, and a calendar table with associated weekday headers. Identify today through a visible shape or label and accessible current-date semantics. Preserve sensible source and focus order through reflow and orientation changes. Clock ticks update the display without becoming continuous screen-reader announcements. Test VoiceOver, zoom, contrast, and controls in both directions and orientations on the target device.

Use bold day numbers in both calendars. The typeface control offers the system typeface, Dubai, Calibri, Arial, Noto Sans Arabic, and Noto Naskh Arabic. Use the corresponding installed brand font when the device exposes it, then the distinct licensed fallback mapped to that selection. Fonts may fall back by script when glyphs require it. Bundle font files and license notices with the app. [Typeface sources and licenses](../app/assets/fonts/SOURCES.md)

About shows the app name, the packaged SemVer version, and both exact attribution lines. Place the locally bundled UAE flag between branding and attribution. Center it horizontally, preserve its 2:1 width-to-height ratio, and prevent layout, theme, or direction changes from transforming it. The visual left quarter is the full-height red hoist, and the remaining area has equal green, white, and black bands from top to bottom. Use the Cabinet's digital colors (`#C8102E`, `#00843D`, `#FFFFFF`, `#000000`) and an accessible description. Keep founder and contributor recognition distinct as defined by [AUTHORS.md](../AUTHORS.md). [UAE Cabinet flag guidelines](https://uaecabinet.ae/en/download-publication/the-uae-flag-usage-guideline#page=11)

### Photo screensaver

The saved Display toggle starts a foreground timer in the clock dashboard. Alternate a ten-minute dashboard phase with a ten-minute overlay phase and advance through four packaged photos on each overlay entry. Feed the overlay the existing live clock snapshot so it follows the same zone, numeral system, and time format. Fit the image to the viewport and keep the time and return button readable in both orientations. Pause the cycle when the view switches, a modal or Settings opens, audio rings or plays the adhan, or the app loses foreground visibility. A tap or Escape dismisses the overlay and starts a new dashboard interval. While visible, the overlay receives focus and the underlying dashboard and header are inert. The native idle-timer hold continues independently. [Screensaver controller](../app/js/ui/photo-screensaver.js) · [Photo sources](../app/assets/screensaver/SOURCES.md) · [Screensaver verification](TEST-PLAN.md#t-ui-010)

<a id="preferences"></a>

## Preferences and local data

Persist a small versioned JSON record under an eClock-specific `localStorage` key. It includes validated clock, calendar, display, and prayer settings. A selected city is represented by its public catalog identifier. Provide a single source of defaults shared by first launch, validation, and the restore action. Reset writes the complete default preferences as one operation and refreshes all affected views. Imported recordings are managed separately in IndexedDB. Optional device location uses system permission and stays in app memory. [Privacy policy](PRIVACY.md)

Separate the settings schema version from the app release. Migrate recognized older versions in memory and persist the validated result as one record. Recover missing and invalid fields with per-field defaults.

When an older app encounters a newer schema it cannot read, start the session with defaults and show that changes apply to the current session only. Preserve the newer record. The explicit Restore Defaults action can replace it with defaults in the running app's schema. Where storage is blocked or a write fails, keep the session usable and indicate that the changes are unsaved.

In clients sharing storage, apply validated `storage` event updates and define the last successful write as authoritative. Re-read the stored record before applying a partial edit. This lets the app detect an unsupported schema or incorporate changes saved by another tab.

Verify persistence after relaunch and updates in the installed app. Its private WebKit data store must keep a stable resource origin between builds. A browser regression run uses its own isolated storage and is recorded separately.

<a id="offline-and-release"></a>

## Offline, installation, and release lifecycle

The App Store package contains the complete web asset set. Include the entry shell, CSS, JavaScript modules, flag, locales, fonts, city and calendar data, audio, screensaver photos, and credits. Use one stable local resource origin through the app's version changes. Validate the archive so a missing or inconsistent asset blocks the candidate before distribution. Native launch uses bundled resources and does not register the browser service worker.

Configure the native target for the iPad device family and deployment target 17.0. Provide the native icon and display name. Pass the app bundle's marketing version and build number to About. A signed Apple build installs and updates as one package, with the existing app container retaining validated preferences and imported recordings. Verify the real package through the first offline launch, repeated cold launch, versioned upgrade and release identity tests. [App Store release plan](APP-STORE-RELEASE.md) · [Test plan](TEST-PLAN.md#evidence-and-release-workflow)

For local browser regression testing, the browser build precaches its exact same-origin shell and assets after the first online visit. `node scripts/build-offline-assets.js` refreshes its generated manifest and `node scripts/build-offline-assets.js --check` validates it. Verify scoped launch under `/eClock/`, interrupted precaching, cache repair, and waiting-worker upgrades as browser-specific behavior.

Clock ticks, calendar navigation, language changes, location calculations, preferences, and audio playback use local resources in the installed app. Inspect archive contents and runtime requests for evidence. Keep reused asset sources and licenses with the project, retain the MIT notice in distributions, and keep the recording credits and privacy policy readable offline. [MIT notice](../LICENSE) · [Recording credits](../app/assets/audio/credits.html) · [Privacy policy](PRIVACY.md)

<a id="decisions"></a>

## Decisions for owner review

| Decision | Proposed direction and evidence needed |
| --- | --- |
| V1 locale verification | Arabic (`ar-AE`) is the default among 36 bundled development packs. Verify translation quality, script coverage, and correct formatting on the target device before declaring release support. |
| Direction control | Use a locale default plus explicit RTL/LTR override to satisfy the SRS. Agree on the wording and placement of the control. |
| Hijri validation | The calendar milestone uses the upstream tabular method and its documented navigation limits. Verify date boundaries, the caveat, and both numeral systems on the target device. |
| Initial preferences and controls | Review default hour format, seconds, time zone, calendar, numbering, first weekday, theme, and font scale. Verify the approved balanced layout and font-scale range on the target device. |
| Time-zone support | Agree on IANA list coverage and handling of unsupported or outdated zone data on legacy WebKit. Verify selected-zone date boundaries and DST against fixtures. |
| Install and offline behavior | Verify signed installation, first offline launch from the native Home Screen icon, a signed update, persistent and denied storage paths, and a 72-hour foreground session on the legacy iPad. Record browser cache recovery separately. |
