# Changelog

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

## Unreleased

### Added

- Candidate `1.2.0 (22)` shows the local prayer calculation method, saves corrections for the five daily prayers, and lets each alarm follow an adjusted prayer time with a separate offset. [Prayer settings acceptance](docs/TEST-PLAN.md#t-cal-020) · [Alarm acceptance](docs/TEST-PLAN.md#t-clk-006)
- Candidate `1.1.0 (21)` adds Wall Clock, Bedside Clock, and Calendar presets. Apply a preset in Display settings to configure the dashboard, then customize individual settings. [Preset acceptance](docs/TEST-PLAN.md#t-ui-013)
- An optional schedule uses the dark theme during fixed hours or from local sunset to sunrise. Both modes run offline and retain the selected theme for use outside scheduled hours. [Schedule acceptance](docs/TEST-PLAN.md#t-ui-014)
- An optional one-line countdown shows the next prayer and remaining time from the live schedule, including the following day's Fajr after Isha. Enable it separately in Prayer times settings. [Countdown design](docs/SDD.md#next-prayer-countdown)
- A saved, default-off Display option shows the live lunar phase and astronomical sunrise and sunset below the digital clock's Alarm controls and inside the analog dials. Choose a city or device location in the shared Location settings for astronomy and prayer times. [Astronomy design](docs/SDD.md#lunar-phase-and-local-solar-events)
- Build `0.5.0 (10)` adds an analog clock alongside digital time. The three locally rendered faces are Classic, Instrument, and Railway. Classic is the default analog face. The optional seconds hand advances in one-second steps, with a separate audible tick setting that defaults to off.
- An Alarms button below the clock date opens an editor for up to four separately named and enabled alarms. A new alarm starts disabled at 07:00 with daily repeat in the clock's chosen zone. Six original tones are available offline, including three new tones. Foreground alarms due in the same minute ring in saved order, with Stop advancing the queue. [Tone sources](app/assets/audio/alarms/SOURCES.md)
- One-time, daily, and selected-weekday schedules. A one-time alarm saves its next valid date when enabled and switches off after playback or a missed occurrence. With permission, iPadOS schedules a notification for the one-time or daily alarm, or one repeating notification per selected weekday.
- Optional iPad authentication for eClock controls with a manual lock and relock on backgrounding or display reload. The clock, photo display, and audio Stop remain accessible. Authentication uses the operating system's configured biometrics or passcode.
- Opt-in photo screensaver in Display settings. The foreground clock shows a bundled full-screen photograph with live time on a repeating timer. Tap or press Escape to return. The four images rotate offline. [Photo credits](app/assets/screensaver/SOURCES.md)
- An optional Guided Access reminder on the iPad clock opens setup instructions until iPadOS confirms an active session. iPadOS starts the session and manages exit authentication.
- Temporary calendar-day previews show the selected date and its local prayer schedule. Today returns to the live view. The live clock and adhan follow their existing schedules.
- An iPad-only Xcode project targeting iPadOS 17 and later, with the clock, calendars, audio and local data packaged for a first launch offline.
- An About screen with the packaged version, UAE flag and founding attribution, plus an in-app privacy policy and restore defaults.
- Earlier builds introduced a saved adhan recording choice with offline recordings from the Grand Mosque in Makkah and the Prophet’s Mosque in Madinah, and device-local audio files for Al-Azhar and Al-Aqsa. Those builds used the then-bundled dawn call when a regular recording was available.
- A stop button during adhan playback. It ends the current call and leaves later calls enabled.
- Prayer-tile highlighting and optional offline adhan with a distinct Fajr recording.
- Adhan previews for regular prayers and Fajr in iPad Settings, and a separate Guided Access section with the system session status and instructions for securing exit.
- Optional offline Dirat Al-Duror seasonal wheel with a calendar launcher and return control.
- Optional device location inside Dirat Al-Duror for a session-only Suhail start, with a control to restore the 15 August Liwa reference.
- Offline city search for prayer times, with a saved city selection and its name above the schedule.
- A browser cache for reopening the clock, calendars, and city catalog after the first online visit.
- Optional prayer times below the calendar, calculated locally with the Hijri Calendar model.
- Thirty-six bundled language packs with Arabic as the default. Automatic numerals follow the language and explicit numeral choices remain independent.
- Separate primary and secondary calendar selectors, with Hebrew, Persian, Chinese, Japanese, and other browser-supported secondary calendars.
- Optional week numbers calculated from the selected first weekday and saved locally.
- Abu Dhabi and Dubai appear separately in the time-zone picker and use the same `Asia/Dubai` rules.
- Combined Gregorian and Hijri views in either primary order, with a saved Hijri correction of up to one day in either direction.
- Light, dark, and amber themes and four text sizes, with locally saved display preferences.
- Six typeface options including device-provided Dubai and Calibri, with distinct licensed offline fallbacks.
- Gregorian and calculated Hijri month views, with selected-zone Today, month and year navigation, and a saved first-weekday preference. The Hijri view uses the al-Tawfiqāt al-Ilhāmiyyah method from Hijri Calendar.
- Arabic-first clock display with device time, 12/24-hour format, optional seconds, selectable time zones, and locally saved clock preferences including numeral style.
- Foundation review with the repository assessment, technical risks, and open decisions.
- Proposed software design, requirements traceability matrix, and test plan for the 23 approved V1.0 requirements.
- Contribution and security policies.

### Changed

- Replace the previous adhan catalog with three offline voices. Bundle re-encoded regular calls by Ali bin Ahmed Al-Mulla and Mishary Rashid Alafasy, and Fajr calls by Abdulmajeed Al-Surayhi and Mishary Rashid Alafasy. Alafasy is the default. Link to the recording sources for Al-Mulla’s Fajr and Al-Surayhi’s regular call and keep on-device import for those slots. Schedule each selected muezzin only after both calls are available. Remove the old audio database and stale cached recordings at upgrade, and migrate saved selections while keeping other settings. [Recording credits](app/assets/audio/credits.html)
- Prepare the next bundled or imported adhan and schedule playback on the iPad audio device clock at the start of the timetable’s minute. Skip new starts after the first second. Physical iPad timing remains pending. [Adhan tests](docs/TEST-PLAN.md#t-cal-016)

- Build 15 sizes the next-prayer countdown at 50% of the fitted primary date's font size and leaves 30 CSS px below the preceding element. Visible and spoken Arabic use «تحين صلاة {prayer} بعد {duration}». [Countdown design](docs/SDD.md#next-prayer-countdown)
- The Alarm launcher and title bar hide together after five seconds of inactivity. Touch brings them back. The dashboard keeps enabled alarm times visible and the Alarm editor lists all saved alarms.
- Each clock weekday and date fits on one line and can grow by up to 10 CSS px. The time-zone picker and any fallback message sit in Clock settings.
- Build `1.0.0 (12)` always shows the analog seconds hand, keeps digital seconds optional, and returns automatically after ten seconds of the photo screensaver. The native adhan scheduler recovers failed schedule handoffs and resumes eligible interrupted playback.
- Build `1.0.0 (11)` links to the bilingual privacy policy from About and declares the local elapsed-time measurement used by the quartz tick in the Apple privacy manifest.
- Build `0.5.0 (10)` uses the native iPad viewport to place the clock above the calendar in portrait. Increase the date-to-Alarm gap by 10 CSS pixels.
- The clock uses a singular Alarm button with 3 extra CSS pixels of space below the date. The main clock digits, weekday, and dates grow by 5 CSS pixels. The 12-hour clock with seconds can use a smaller increase when Noto Sans Arabic reaches the available width.
- Candidate `0.5.0 (9)` schedules bundled adhan in native Swift on iPad using prayer instants for up to three civil days. Playback follows live time in the foreground, stops on backgrounding, and skips missed calls. Fajr keeps its distinct recording. Imported recordings retain the JavaScript due-minute trigger. [Adhan design](docs/SDD.md#prayer-times) · [Recording credits](app/assets/audio/credits.html)
- Sync the calculated Hijri date cycle and prayer-time model to Hijri Calendar `a35b13f`. Verify the Dirat Al-Duror seasonal tables and Suhail model against the same source, and render the Hijri ring from the revised tabular dates. [Calculation source status](docs/APP-STORE-RELEASE.md#release-status)
- Candidate `0.5.0 (8)` lists saved alarms vertically under the Alarms button and gives Arabic labels and alarm names room to shape and wrap. It retains Build 6 singleton migration and defaults prior alarm entries to daily repeat.
- The iPad dashboard disables double-tap zoom and preserves pinch zoom.
- Calendar day numerals grow to fit the available cell space in portrait and landscape. Paired cells keep both dates visible, with the secondary numeral smaller.
- Foreground adhan uses native iPad audio after launch with the saved setting. Browser sessions continue to use Web Audio activation.
- Candidate `0.5.0 (5)` now holds the iPad idle timer automatically for foreground eClock windows. The hold starts with the native view, survives temporary loss of focus, and releases when the last foreground window leaves.
- Dirat Al-Duror supports dragging the pointer tip outside the rim and formats the selected day in the configured primary and available secondary calendars.
- Candidate `0.5.0 (4)` enlarges the clock within the balanced layout while preserving the complete month grid, enabled extras, and 4 CSS px clock-to-calendar gap.
- Automatic dimming now compares the iPad's brightness with the highest valid reading since launch or opt-in. A reading under 35% triggers the temporary dark theme and smooth dimming after a sufficient relative drop. The saved theme and full brightness return when the screen recovers or the user turns the option off.
- One balanced iPad dashboard replaces the layout picker in candidate `0.5.0 (3)`. The clock and calendar are 4 CSS px apart to give the calendar more space. Full Arabic weekday names share an adaptive font size.
- The iPad header hides after five seconds of inactivity and reappears on touch. Settings stays available with keyboard focus and while open.
- Dirat Al-Duror displays seasonal details on a separate full page. Returning to the wheel preserves its selected date and Suhail location.
- The centered prayer title and city appear above one row of six tiles. Prayer times use the clock's 12/24-hour format and are centered in their tiles.
- The time-zone picker groups the bundled IANA geographic catalog by region. The calendar shades the last two weekdays according to the selected start day.
- The 24-hour clock shows four compact digits and smaller optional seconds. Day numbers in both calendar grids are bold.
- Expanded the README with project status, documentation links, and founding identity.
- Documented milestone outcomes and verification gates in the roadmap.
- Added bilingual founding attribution to the language policy and roadmap.

## Founding attribution

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.
