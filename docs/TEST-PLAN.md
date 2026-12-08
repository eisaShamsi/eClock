# eClock Software Test Plan

**Status** — The owner confirmed the TestFlight upload of `0.5.0 (2)` and reported successful use of `0.5.0 (5)` and working alarm playback in build 6 on an iPad. The owner reported broken Arabic alarm names, dashboard double-tap zoom, and unavailable adhan playback in build 7. Build `1.0.0 (12)` is the current candidate for Version 1.0. Its signed distribution and full physical iPad acceptance remain to be verified. [Current evidence](REQUIREMENTS-TRACEABILITY.md#current-milestone-coverage) · [Release plan](APP-STORE-RELEASE.md)

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

## Scope and environments

The [SRS](SRS.md) defines the required behavior. The [traceability matrix](REQUIREMENTS-TRACEABILITY.md) maps all 23 approved requirements to the cases below. The [design description](SDD.md) proposes implementation details, and the [roadmap](ROADMAP.md) sequences the work. Values, limits, and translation packs awaiting owner decisions use the approved choices when tests are implemented. Test scripts, tools, and proposed evidence formats can evolve with the implementation.

| Environment | Use | Evidence |
| --- | --- | --- |
| Unit tests in a pinned Node.js LTS version | Inject clock instants and use versioned fixtures for civil dates, Hijri conversion, number formatting, and settings validation. Use the built-in `node:test` runner for pure modules. | CI job or local run output with commit, runtime, fixture version, and pass/fail per case. |
| Automated browser tests with Playwright WebKit and a Chromium smoke run | Serve the shared frontend from a local test origin under `/eClock/`. Use isolated browser profiles and separate versions. Simulate service-worker asset failures at the test origin and inspect its logs. | Browser version, test results, request logs, and failure traces. |
| Xcode on macOS and iPad simulator | Build the iPad target and inspect the package, deployment settings, version information, entitlements, local resources, and in-app permissions. Use the simulator to check app startup, resource paths, rotation, and layout. | Xcode and SDK versions, build configuration, archive identifier, bundle metadata, package-validation results, and simulator results. |
| Physical iPad Pro on iPadOS 17.7.11 and a physical iPad on a newer supported release | Install the signed candidate through Apple distribution for testing. Verify Home Screen launch, first offline launch, touch, VoiceOver, rotation, storage, location, audio, signed updates, and clock recovery. Follow the 72-hour procedure on the legacy iPad Pro. | Model and iPadOS build, signed app version and build number, installation method, orientation, storage and network conditions, expected and observed outcomes. |

Browser automation and simulator results supply regression evidence. The iPadOS compatibility claim requires hardware evidence on the specified device and software version. Record a blocked target run when that environment is unavailable. Apple lists the 10.5-inch iPad Pro and second-generation 12.9-inch iPad Pro for iPadOS 17.7.11. Check what TestFlight or current Xcode can install on the target device at the time of the run. [Apple release information](https://support.apple.com/en-us/127112) · [Release plan](APP-STORE-RELEASE.md)

## Clock tests

### T-CLK-001

With injected local times of midnight, noon, and 23:59, toggle between 12- and 24-hour formats. Check the four-digit 24-hour sequence without a colon, including midnight `0000` and its Arabic-Indic equivalent. Check the colon and day-period label in 12-hour mode. Verify that the instant and selected zone are preserved.

### T-CLK-002

Toggle seconds on and off at an injected value of 59 seconds, then cross the minute boundary. Verify second visibility and correct hour/minute progression with the same clock source. In 24-hour mode, verify that the seconds appear smaller than the four main digits and are separated by a space. In 12-hour mode, verify the colon before seconds.

### T-CLK-003

Keep the clock instant and device zone constant while selecting different IANA zones. Check date and time in a DST-observing zone, a fixed-offset example such as `Asia/Dubai`, and a zone with a fractional offset such as `Asia/Kathmandu` where selectable. For `America/New_York`, assert the spring jump from 01:59 to 03:00 on March 8, 2026, at 07:00 UTC and the fall repetition from 01:59 to 01:00 on November 1, 2026, at 06:00 UTC. Check the date when the selected zone and device zone fall on different civil days. Use fixed UTC fixtures keyed to published zone data and repeat representative results on the target WebKit.

Verify that device time and UTC precede the geographical groups, that new selections resolve in the browser, and that a saved IANA zone unavailable on an older browser remains recorded while the app shows device time and a fallback message.

Select Abu Dhabi and Dubai at the same instant. Verify their distinct localized labels and saved values, and assert identical local time and civil date across midnight because both resolve to `Asia/Dubai`.

### T-CLK-004

Change the injected system clock forward and backward while the app is running. Check that display updates track the current system time instead of an accumulated tick count. On the iPad, disable network access, revisit the app after sleep or foreground return, and verify immediate resynchronization according to the displayed precision. Confirm the runtime has no time-server dependency.

### T-CLK-005

1. Launch with fresh settings. Open **Alarm** beneath the clock date and verify the empty list and absence of an iPadOS notification prompt. Add four entries. Confirm each starts disabled, daily, at `07:00`, and deletion frees a slot. Edit names, times, tones, repeat modes, and enabled states independently. Verify the saved stack under the launcher, in saved order, with long Arabic and mixed-script names at 130% in both orientations. Include the default label «المنبّه» and a custom name such as «تنبيه الفجر» in the editor, summary, and ringing display. Check for letters joining and for readable wrapping. Preview all six tones offline. Reload to check the saved list and order, then restore defaults and check the empty list.
2. Update from Build 6 with an enabled singleton alarm and with an inactive customized singleton. Preserve its time, tone, and enabled state in the first entry. Check that unchanged singleton defaults produce an empty list. Update from Build 7 and verify that its independent alarm IDs, names, settings, and order persist with daily repeat. Reopen without duplicating any rows.
3. Select a clock zone different from the device zone, preview another calendar day, and choose a prayer location in a third zone. Set two enabled alarms of different repeat modes for the same minute and a disabled alarm for that minute. Verify that enabled alarms use the live clock's wall time and ring in saved order. Check the accessible name and Stop control. Use Stop to advance to the next alarm, then check its approximately 60-second limit. Repeat with timeout advancing the queue. Verify independent prayer scheduling, calendar preview, and operation using touch, keyboard, and VoiceOver.
4. Enable a one-time alarm with its time ahead of the current selected-zone sample, then at or behind the sample. Verify that the recorded date is the next valid civil occurrence, including across midnight and a skipped daylight-saving minute. Reload and edit its name or tone without moving a future date. Edit its time and re-enable it to verify recomputation in each case. Cross distinct scheduled occurrences and verify it switches off after Stop, after timeout, and after a missed minute or a cold launch after the occurrence. Verify that a passed date is never moved forward without editing the time or re-enabling it.
5. Select weekly days spanning the displayed week boundary and verify exact local days, including when the device uses a different zone. Change the preferred first weekday and verify that the localized list reorders without changing the saved days. Check that the last selected day cannot be removed from a weekly schedule. Test clock jumps and a repeated daylight-saving minute in the foreground. Verify one occurrence per alarm and civil day and no missed-minute replay. Switch another eClock window to background and verify a currently foreground ring remains audible. [Alarm timing tests](../tests/unit/alarm-timing.test.js) · [Audio playback tests](../tests/unit/alarm-audio.test.js)
6. In the installed app, request notifications through an explicit alarm action. Exercise refusal and grant, then verify foreground alarms still work after refusal. With permission and device sounds on, background or lock the disconnected iPad and verify delivery for one-time, daily, and selected-weekday cases with identifiable names and tones. Verify that changing repeat, time, or zone replaces obsolete requests, that disabled or deleted rows leave no pending requests, and that unrelated notifications and unchanged alarm requests remain. Verify cleanup of the Build 6 singleton and Build 7 daily request when migrated to another mode. In a Debug build, verify the pending list includes as many as 28 child requests for four fully selected weekly alarms. Confirm no foreground duplicate system banner or tone.
7. Record background delivery across spring and autumn daylight-saving changes independently of foreground results. Repeat with Focus and with iPadOS sounds disabled, and record each configuration. Verify all six WAVs at the root of the signed archive. Start on the target iPadOS 17.7.11 device and repeat on a newer supported version. [Apple local notifications](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app) · [Apple calendar triggers](https://developer.apple.com/documentation/usernotifications/uncalendarnotificationtrigger) · [Tone sources](../app/assets/audio/alarms/SOURCES.md)

## Calendar tests

### T-CAL-001

Verify every day appears once in the Gregorian month grid with the expected weekday, leading and trailing positions, and 28-, 29-, 30-, and 31-day month lengths. Include a leap February and a common February, plus Gregorian century rules within the supported range. February 29, 2024 is Thursday. The year 2000 is leap, and 1900 and 2100 are common. Cover pure grid generation and at least one browser-rendered month.

### T-CAL-002

For the approved calculated Hijri method, verify conversion of fixed civil dates and month starts against independent reference fixtures for that exact algorithm, epoch, and supported range. Version fixtures with the reference citation or revision, algorithm identifier, epoch/day boundary, and expected values. Include 29- and 30-day month transitions, the end of the year, leap-year behavior, two-way conversion where applicable, and the approved range edges. Check offline rendering and navigation in the installed app on the target iPad. Verify that the method is named and the moon-sighting caveat is available offline in each shipped language. Confirm that fixture expectations were obtained independently of the code under test.

Verify the archived v5 tabular variant of *al-Tawfiqāt al-Ilhāmiyyah* against `islamic-civil`. The Friday epoch is JDN 1948440. Verify the absence of 15-12-30 AH and the presence of 16-12-30 AH, including equivalent boundaries in later cycles. Check the Gregorian and Hijri month grids, manual adjustment and Dirat labels. Use JDN or proleptic Gregorian dates for fixtures before October 1582. [Source revision](SDD.md#calculation-source-revision) · [Hijri fixtures](../tests/unit/hijri.test.js)

### T-CAL-003

Open the month containing today and advance the clock from `2026-01-01T19:59:59Z` to `2026-01-01T20:00:00Z` with `Asia/Dubai` selected and the device zone set to `America/Los_Angeles`. Today moves from January 1 to January 2 in Dubai while the device remains on January 1. Repeat using calculated Hijri and verify exactly one current-day marker when today is in the visible month. Check the update after foreground return and repeat the date change at a month boundary.

### T-CAL-004

In both calendars, navigate forward and backward one month and one year, including the last-to-first month boundary in each direction. Check the month and year labels and grid contents, then reverse the sequence to confirm the original month is recovered. Add DST-adjacent Gregorian fixtures and exercise the approved navigation bounds.

### T-CAL-005

Browse to a different month and year, then activate Today once. Verify that the view returns to the selected zone's current month with today highlighted. Repeat in both calendars with a selected zone whose date differs from the device zone. Confirm that locale, numeral system, and first weekday are preserved.

### T-CAL-006

Select each supported first weekday and verify that both weekday headers and matching day cells shift together. Exercise a month whose first day lies away from the first column, both supported calendars, and representative RTL and LTR directions. Confirm that changing the first weekday preserves the selected calendar and zone.

Confirm that the last two headings and their populated cells are shaded for each start day. Saturday starts end on Thursday and Friday, and Sunday starts end on Friday and Saturday. Verify that Today remains distinct in a shaded column.

### T-CAL-007

Start with a fresh Gregorian view, then exercise Hijri alone and both primary/secondary orders. In each combined view, compare clock dates, today's marker, and both day numbers in occupied cells against known civil pairs. Inspect the secondary month range when it crosses a month or year. Navigate by month and year, rotate the display, and return to Today. Verify that grid navigation follows the primary calendar and that both views follow the selected time zone.

Under the clock in paired mode, check that the weekday appears once on a centered line above the primary and secondary dates. Switch back to a single calendar and check that the weekday appears within its localized date line. Repeat across a selected-zone midnight and in locales with different weekday positions in the single-date format.

### T-CAL-008

At 2026-02-18 in the selected time zone, verify that the tabular Hijri date is 1 Ramadan 1447. The decrement must show 29 Shaʽban, the increment must show 2 Ramadan, and reset must restore 1 Ramadan. Check both combined views, including primary-month selection, weekday alignment, and today's marker when the correction changes the Hijri month. Verify that the Gregorian date stays February 18, the controls stop at one day in either direction, and the saved correction survives reload.

### T-CAL-009

Pair both primary calendars with each resolved secondary calendar. Compare cell days and clock dates at the same civil ordinal. Include Hebrew and Chinese leap months, the Japanese era boundary on 1 May 2019, and Nowruz in the Persian calendar. Confirm that a saved option remains selected when a browser cannot resolve it, that the UI explains its availability, and that the primary calendar continues to work.

### T-CAL-010

Enable week numbers and check that each row receives one localized number. Check a December/January boundary for all seven starting weekdays, including Monday against ISO 8601. Repeat with a Hijri primary and a secondary calendar. Confirm that switching the first weekday recalculates the numbers, that the added column preserves weekend shading, and that disabling the setting or reloading preserves the chosen visibility.

### T-CAL-011

Verify that prayer times start off and that **Settings → Location** presents both location choices. Choose a city and verify that focus stays in Settings and the schedule updates below the calendar when enabled. Request device location explicitly. Simulate permission granted, denied, and unavailable, and retry after revoking an existing permission. Reject a late device-location result after choosing a city. Confirm that the app sends no coordinates or prayer requests to external services. Verify locale and numeral formatting for all six events. Check centered times, four compact digits in 24-hour mode, and colons and day periods in 12-hour mode. Test the current prayer day across midnight and a daylight-saving transition. Reproduce in the target browser. [Upstream calculation model](https://hijricalander.com/prayer-times.js) · [Fixed calculation fixtures](../tests/unit/hijri-prayer-calculator.test.js) · [IACAD Dubai calendar sample](https://iacad.gov.ae/assets/b4d53ecb/ramadan-in-dubai-2026-ad-1447-ah.aspx#page=3)

Compare all six calculated times against the approved Hijri Calendar reference with the same date, location, elevation, time zone, and method. Use a published city timetable as a separate spot check and record the difference for each event. [Calculation tests](../tests/unit/hijri-prayer-calculator.test.js) · [Dubai spot check](../tests/unit/prayer-schedule.test.js)

With a selected city, verify that the prayer title, city label, and six tiles form three distinct lines in that order. Check that the title and city are centered over the six-tile row and that all times remain readable in portrait and landscape. Repeat with a long city name and RTL and LTR text.

### T-CAL-013

With the installed iPad app disconnected from the network, type in the city field in **Settings → Location**. Verify that suggestions appear as the query changes, that tapping a suggestion or selecting it with the keyboard commits the city, and that dismissing suggestions preserves the saved city. Enable prayer times and confirm that the field and name above the schedule show the selection after an offline cold launch. Change the city while offline. Use a device zone and clock display zone different from the chosen city and check each schedule against the chosen city's zone. Verify that searching and selecting a city make no location requests and that refused permission preserves the manual schedule. In the browser harness, repeat after a successful service-worker installation under `/eClock/` and reopen by both reload and a new tab.

### T-CAL-014

1. Start with fresh preferences and verify that the Dirat Al-Duror launcher is hidden. Enable it in calendar settings and check its position both with and without the prayer schedule. Browse to a different month, open Dirat Al-Duror, and confirm that its initial date is today in the selected clock time zone. Select another day through the controls and wheel with touch and keyboard. Check the end of Al-Masariq on 14 August and the new cycle on 15 August in a common and leap cycle. [Calendar model tests](../tests/unit/duror-calendar.test.js)
2. On the target iPad, check that the wheel and its date and location controls fit the visible screen in both orientations with Settings closed. Open the seasonal details and confirm they occupy a separate full-page view. With long content, scroll the details and verify that the return control stays available. Check that the details open for the wheel's selected date and reflect its active Suhail start.
3. Return to the wheel and verify that its selected date and active local Suhail start or Liwa reference are unchanged. Check focus after returning to the wheel and again after returning to the browsed dashboard month. Repeat with RTL and LTR and verify localized labels and numerals. Reload to verify the enabled preference. Disable the feature while the wheel is open and verify that the calendar returns and the launcher is hidden. Repeat the launch and navigation offline in the installed app, then repeat in the browser harness after its service worker has cached the app.
4. With Settings closed, grab the date pointer by its tip outside the rim and drag clockwise and counterclockwise with touch. Check that the pointer follows the drag, selects the correct civil day after release, and stays inside the visible view at both year boundaries. Verify keyboard date controls remain usable. Repeat in portrait and landscape.
5. Configure Gregorian only, Hijri with a Gregorian secondary, and a primary calendar with an available additional secondary such as Hebrew. In each mode, compare the wheel's date readout after dragging against the same civil day in the dashboard calendar. Exercise the Hijri day correction and confirm it affects only the applicable configured date labels.

### T-CAL-015

1. Open the wheel with fresh preferences and with location permission already granted. Verify that the Liwa reference starts on 15 August and that opening or navigating the wheel makes no location request. Activate the wheel's location action and check the browser permission flow.
2. Supply coordinates and compare the resulting start with the pinned model. Include 12° N (26 July), 23° N (15 August), 30° N (24 August), 36° N (9 September), and 36.5° N at 36.3° E (the Damascus regional table date of 20 September). Confirm that a valid fix at 0° latitude and 45° E uses the Aden regional table date of 7 August. For a nonzero offset in a common and a leap year, compare the four shifted rings with their reference dates. Check that the remaining rings and the selected civil date are unaffected, including across a midnight in a different clock time zone.
3. Simulate denied permission, unavailable location and missing browser support in a fresh session. Verify that the wheel explains each outcome and remains usable with the Liwa reference. After a successful fix, simulate a denied or unavailable retry and verify that the previous local start remains active. Supply a fix above 37° N and verify that it clears that local start and identifies Liwa. Apply a local start again, then use the restore control and verify the 15 August start. Reload and verify the reference again. Check that a late response after resetting or leaving the view cannot change the wheel's anchor.
4. Set a different prayer location and open the wheel. Verify that the wheel requests its own fix and that it leaves the prayer city and times intact. Inspect storage and app requests for coordinate persistence or transmission. Exercise the date controls, return to the browsed month, and rerun the [base wheel procedure](#t-cal-014).
5. Launch the installed app with networking disconnected. Check that the reference wheel remains usable and that the local date is available when iPadOS supplies a position. Verify the permission and fallback paths on the physical iPad. Repeat in the browser harness after its service worker has cached the app.

[Reference location model](https://hijricalander.com/hijri.js) · [Design](SDD.md#dirat-al-duror) · [Location model fixtures](../tests/unit/suhail.test.js)

### T-CAL-016

1. Start with fresh preferences and a manual prayer city. Move an injected clock across the five scheduled minutes and sunrise. Confirm that each prayer tile is marked during its minute, with readable time and status in each theme, and that sunrise has no prayer mark. No audio should play with the default preference.
2. Turn on the adhan in Prayer times settings. Verify the Fajr recording includes «الصلاة خير من النوم». Dhuhr, Asr, Maghrib and Isha use the regular recording. Change the clock format or display zone without changing the prayer city and verify the trigger still follows that city's prayer minute. Include a daylight-saving or midnight boundary. In the browser harness, use the session audio activation control if the browser requires a user gesture.
3. Refresh the display within the matching minute and move the device clock backward across a previously played event. Verify that playback is not repeated in that session. Hide the app across a prayer minute, return after that minute, and verify that no missed call is replayed. Toggle the adhan off during playback and verify that it stops and the tile highlight remains.
4. On the physical iPad, save the opt-in and a manual city. Disconnect networking, close eClock, and reopen it before a scheduled prayer with the display in the foreground. Let the prayer minute arrive without using the preview or audio activation controls. Verify that the saved recording plays exactly once. Repeat for a regular prayer and Fajr, and after briefly interrupting the app. Cross a later scheduled minute with eClock backgrounded or the iPad locked, then reopen after the minute and verify that the adhan is skipped. Repeat in the cached browser harness with its session audio activation policy. [Prayer schedule tests](../tests/unit/prayer-schedule.test.js) · [Adhan timing tests](../tests/unit/adhan-timing.test.js)
5. On the physical iPad, repeat scheduled foreground playback with Silent Mode off and on. Verify the sound through the built-in speaker at a nonzero media volume. Check a selected external audio output when available. If the sound is inaudible, record the selected source, output, media volume, Silent Mode, app visibility, and whether the prayer tile highlighted at the expected time. Compare the bundled preview with the scheduled playback. Repeat with Guided Access active and touch enabled. [Apple playback audio session](https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/playback) · [Guided Access exit verification](#guided-access-exit-verification)
6. Reject the first native schedule submission, then verify that resubmitting the same plan preserves automatic playback without duplicates. Exercise the retry with a hidden document that becomes visible. Simulate a temporary playback failure in the active prayer minute and verify bounded retries. For a JavaScript-triggered imported track, check that the retries keep the same playback token. Stop before a retry, switch off adhan, and leave the foreground in separate runs. Verify that canceled or expired calls stay silent. Let a retry succeed and confirm one full call, then verify that Stop prevents a restart. Exercise a scheduled call while an alarm is ringing and while the photo screensaver is visible. Check a later prayer after a system audio interruption or media reset. [Native playback regression tests](../tests/unit/adhan-audio.test.js)
7. With device location already authorized and no saved city, relaunch while disconnected. Verify that a location fix restores the schedule when iPadOS provides one. Simulate an unavailable initial fix, then return to the foreground and confirm the schedule recovers when a fix succeeds. Repeat without authorization and verify that the automatic restore never prompts. Select and save a manual city and check that an offline relaunch uses it without requesting device location. [Location regression tests](../tests/unit/prayer-location.test.js)
8. In the Debug iPad simulator smoke check, send the native bridge a near-future UTC instant paired with a bundled recording. Let the Swift timer start playback without a JavaScript due-minute callback or preview, and use successive native player readings to verify that playback position advances. Simulate interruption and resumption while checking that the player pauses and starts from the same position. Invoke Stop, verify playback ends, and check that the same call stays stopped. Retain the separate physical iPad checks for offline playback from saved preferences, audio routing, and foreground transitions. [Simulator smoke workflow](../.github/workflows/ios-build.yml)

### T-CAL-017

1. Open Prayer times settings with a fresh profile, then repeat with a legacy preference record. Confirm the default recording and all five named choices. Switch through every choice, reload, and verify persistence. Check that selection leaves the city, clock zone, prayer schedule, and playback switch unchanged. Check that an invalid saved identifier resolves to the default. [Preference tests](../tests/unit/clock-preferences.test.js)
2. Disconnect after installation and launch the iPad app before a scheduled prayer. For the default, Grand Mosque, and Prophet’s Mosque options, verify that the regular call starts automatically with the expected recording and that Fajr uses the separate bundled dawn track. Verify that the package contains `adhan.mp3`, `adhan-fajr.mp3`, `adhan-makkah.mp3`, and `adhan-madinah.mp3` plus bilingual credits that open offline. With network access restored, check that each entry names the creator and source, links to the recording's license and original publication, and records any edits. Verify that the stated license authorizes distributing each bundled file with those edits. [Recording credits](../app/assets/audio/credits.html)
3. Select Al-Azhar and Al-Aqsa with empty local storage. Check for an instruction to add a recording and silence at scheduled times. Add identifiable regular and Fajr fixture files, test that each is scoped to its choice and prayer slot, and confirm both play after an offline reload. For a choice with only a supplied Fajr file, confirm that Fajr plays and regular calls remain silent. Restore the regular file and remove the Fajr file to verify the bundled Fajr fallback. Remove both files and verify the empty state across reload. Repeat an addition while offline. Exercise an unreadable file and a failed storage write and check that the error is announced and the previous valid file remains available. Inspect app requests for absence of uploads and verify the files are stored in IndexedDB.
4. At a scheduled prayer, activate Stop and confirm playback ends immediately, the control hides, and the prayer highlight and playback switch stay active. Keep the clock within the same minute and refresh the display to confirm that the stopped event does not restart. Trigger a later prayer and verify that playback resumes as scheduled. Repeat with a supplied file and a bundled track. [Adhan timing tests](../tests/unit/adhan-timing.test.js)
5. Repeat in the installed app on the target iPad. Check Arabic RTL and English LTR with touch, keyboard, and VoiceOver in portrait and landscape. Verify visible focus and accessible names for the recording selector, file controls, and stop button. Check the announced 'recording needed' and file error states, localization of the Fajr fallback message, and keyboard and VoiceOver access to the stop button as it appears during playback. Review that the bilingual credits distinguish the bundled sources from any files added on the device.
6. Offline on the installed iPad, use the regular and Fajr previews for each available recording type. Identify the actual source, exercise Stop, and check that a missing imported track leaves the appropriate preview unavailable. Verify that previewing outside a prayer minute leaves the next scheduled call available and that a preview near a live prayer does not produce overlapping audio.
7. Select Mishary Rashid Alafasy and confirm the option explains local import and offline playback while eClock is open. Add a regular recording, verify it plays for regular prayers, and confirm Fajr is silent until its separate file is added. Repeat with only a Fajr recording and confirm regular prayers remain silent. Reload offline, verify both files are scoped to this choice, then remove each independently and confirm the appropriate preview and scheduled playback become unavailable. Verify that the default Fajr recording is never substituted for this choice. [Audio regression tests](../tests/unit/adhan-audio.test.js)

### T-CAL-018

1. Set a fixed live instant, configure a clock zone different from the active prayer city's zone, enable prayer times, and select a different day from a populated cell. Check that the date under the clock shows the selected civil day in the configured calendars. Compare the displayed prayer timetable with the selected city's schedule for that day. Confirm that the live clock keeps ticking and the current day remains marked while visible in the month.
2. Select another day in a different month and repeat in a paired Hijri or Gregorian view with correction where applicable. Activate a selectable day using touch, keyboard, and VoiceOver. Change between RTL and LTR and check the day feedback and localized date. Select Today and verify that the preview clears and the app returns to the current month and today's view. Cold-launch to verify that the preview was not persisted. Repeat with no prayer location and after an offline launch.
3. While previewing another day, move the injected clock across a prayer minute belonging to the preview schedule alone. Confirm that adhan stays silent. Next move across a real prayer minute in the active prayer location and verify normal adhan playback under the existing opt-in and foreground rules. Include a current-day transition where the clock and prayer city are on different dates. [Adhan procedure](#t-cal-016)

## Interface tests

### T-UI-001

Start with fresh settings and verify `ar-AE` and RTL. Switch through the bundled roster, checking the resolved `lang`, direction, and preservation of the browsed calendar month. Verify that each pack has the Arabic pack's message keys. Review texts for native usage, correct shaping and glyph coverage, mixed-direction isolation, and logical reading order. Check selected-zone date and weekday names, native numeral defaults, 12-hour day periods, and localized labels in both calendar views. Verify the compact RTL time layout and inspect long labels in both orientations at the largest font scale, with VoiceOver in the installed app. Simulate an invalid saved locale and confirm that Arabic returns while valid independent preferences persist. [Language policy](LANGUAGE-POLICY.md) · [Preference independence](#t-fnd-001)

### T-UI-002

1. Start with both fresh preferences and a profile from build 2 that had a different layout selected. Verify that Settings has no Layout control and that both profiles use the same balanced responsive layout. Confirm that unrelated preferences persist.
2. In the installed iPad app, verify the largest clock that fits its pane without clipping the time, date, or optional seconds. Keep the full month grid and enabled extras visible. Measure the 4 CSS px gap between the clock and calendar edge boxes horizontally in landscape and vertically in portrait, in RTL and LTR. Repeat with optional sections off and with them all enabled, with long dates and at 130% font size. Use [T-UI-006](#t-ui-006) and [T-UI-007](#t-ui-007) for full-page fit.
3. In Arabic, check that the seven full weekday names remain visible without abbreviations, clipping, or wrapping into adjacent headings. Inspect the computed font size across the same row to confirm all seven headings match. Repeat with each primary calendar, optional week numbers, a changed first weekday, both orientations, and the largest supported text setting. Run responsive browser checks with the native layout fixture and repeat the interaction on the target iPad.

### T-UI-003

Select light, dark, and amber. Check each palette in the app views, including settings, About, and the marker for today. Reload and relaunch to confirm the selected theme persists. Include representative screenshots for both directions and apply the accessibility checks in [T-FND-003](#t-fnd-003).

### T-UI-004

Verify that automatic numerals select `arab` in Arabic and `latn` for the other five packs. Choose Arabic-Indic (`arab`) or Western (`latn`) digits explicitly, switch languages in both directions, and reload. The override must persist. Verify time, dates, the calendar grid, adjustment values, and size labels in both calendar systems. Keep the selected calendar and time zone, and restore automatic numbering to check that it resumes following the language.

### T-UI-005

Exercise the minimum, normal, and maximum supported font settings and any intermediate boundary needed to reproduce layout regressions. Check clock, calendar, settings, and About in both orientations, with long translations and formatted dates. Verify readable content and that clipping or overlap cannot hide labels, values, or controls.

In a six-row month with two-digit days, check that the primary numerals use the room available in their cells. In a paired month, verify that the secondary numeral remains smaller and both lines stay within each cell without overlap or clipping. Repeat in both orientations with a Gregorian and a Hijri primary, Arabic-Indic and Western numerals, and optional week numbers, the prayer schedule, and the Dirat Al-Duror launcher both enabled and disabled. The complete calendar and enabled sections must continue to fit with Settings closed.

### T-UI-006

In the installed app on the target iPad in landscape, operate clock settings, both calendars and their controls, and About by touch. Repeat at representative text sizes. Rotate into landscape mid-session and confirm that settings and the visible calendar context survive.

With Settings closed and a valid prayer city selected, check a six-row month with both calendars, week numbers, prayer times, and the Dirat Al-Duror launcher enabled. Repeat at the default and largest text sizes. Confirm that the dashboard fits without page scrolling and that the centered prayer title and city appear above one row of six time tiles. Check for clipped values and overlapping controls. Use a long city name and representative RTL and LTR languages. Capture the actual iPad content bounds and screenshot.

Starting with the header visible, wait five seconds without touch or keyboard input and verify the app title and Settings control hide while the calendar and clock stay in place. Touch the dashboard and confirm the header reappears. Verify interaction restarts the timer. Leave Settings open for more than five seconds and confirm its controls and scrolling remain usable. Use a hardware keyboard and VoiceOver to reach Settings after the idle period. Keep focus on a header control and verify it stays visible beyond the timeout.

### T-UI-007

Repeat the full target-device interaction, header timing, and screen-fit checks from [T-UI-006](#t-ui-006) in portrait. Rotate the installed app landscape → portrait → landscape without leaving it. In portrait the clock pane is above the calendar. Verify long labels, larger text settings, access to controls, and preservation of the selected date and face. Verify 17 CSS px between the last date and the Alarm button, 10 more than build 9.

### T-UI-008

Verify that settings offer six typeface choices at most and include Dubai and Calibri. Select each choice and verify its independent persistence after reload. In a runtime without the matching brands, cover Arabic and Latin samples for each choice and record the distinct offline fallback from WebKit's rendered fonts or an equivalent inspection. Confirm the typeface changes visibly between choices where the selected fonts cover the same glyphs. Verify each bundled asset, source attribution, and distribution license. Repeat with available device brands, offline launch, both numeral systems, the largest text size, and both orientations. Inspect bold day numerals in both calendars. [Typeface sources and licenses](../app/assets/fonts/SOURCES.md)

### T-UI-009

1. Launch the installed iPad app with fresh settings. Confirm Automatic dimming is off and that the localized explanation matches device behavior. Verify the control is absent in the browser harness. Opt in, relaunch, and verify the setting persists. Restore defaults and confirm it is off again.
2. Select the light theme and supply controlled readings `0.40 → 0.32 → 0.29 → 0.34 → 0.35`. Expect light, light, dark, dark, and light, respectively. In dark mode check for smooth content dimming with a minimum factor of 0.70. In light mode check full content brightness. Verify that the initial reading only establishes the reference and that successive lower readings preserve it.
3. Start a fresh sequence `0.25 → 0.1875 → 0.21 → 0.21875`. Expect light, dark, dark, and light. The first crossing equals one-quarter of the reference and the last equals half that drop. Repeat with `0.10 → 0.08 → 0.06 → 0.09` to test the minimum 0.03 trigger. Provide an invalid reading during an override and confirm immediate restoration. Verify that the next valid reading establishes a fresh reference, and that disabling and re-enabling the setting and relaunching do the same.
4. Repeat with the amber theme, then turn off automatic dimming while dark is active and verify that the amber theme and full content brightness return. Relaunch to confirm that the chosen theme persists. Repeat with dark selected to check that the filter still applies and full content brightness returns. On iPad, temporarily disable system Auto-Brightness and move the slider to verify that the app reacts to manual changes and leaves the system setting unchanged when dimming is toggled.
5. Enable iPad Auto-Brightness and move the foreground app between brighter and darker rooms. Let iPadOS brightness settle and check the effective theme and content factor against the actual reading and reference. Move the app to the background, change brightness, and verify it reads the current value upon return. Record the iPad model, OS, system setting, reported brightness, reference, saved and rendered themes, and observed factor. Repeat without networking and check that the clock, month, prayer tiles, and settings stay readable.

### T-UI-010

1. Verify that **Settings → Display → Photo screensaver** defaults to off. Enable it and close Settings. Confirm that the clock remains visible for ten minutes, then a full-screen photo appears with live time. Confirm that the photo stays visible just before ten seconds, then the dashboard returns automatically at the ten-second deadline. Verify that the next four overlay entries cycle through the four photos in order and wrap to the first scene. Use a controlled timer for browser automation and the actual ten-minute intervals on the physical iPad.
2. While the photo is visible, verify clock ticks, the selected time zone, and both 12/24-hour formats and numeral systems. Check time readability and the return control on each image in portrait and landscape. Dismiss via tap, the focused return control, and Escape, checking that focus returns appropriately and that a new ten-minute dashboard interval begins. Verify with VoiceOver that it can reach the return control and the underlying dashboard is inaccessible while the overlay is open.
3. Interrupt the dashboard phase with Settings, the alarm editor, Dirat Al-Duror, a ringing alarm, or adhan playback. Confirm that the overlay waits until the dashboard has been eligible for another ten minutes. Trigger an alarm or adhan while the photo is visible and confirm that the overlay closes, the clock returns, and its Stop control remains usable. Background the app during each phase and verify that returning starts a fresh dashboard interval. Test the native idle-timer behavior separately. [Keep-awake procedure](#t-sys-007)
4. Relaunch offline with the setting enabled and verify that all four images load without remote asset requests. Repeat after warming the browser development cache under `/eClock/`. Disable the setting and relaunch, then restore defaults and confirm that the screensaver stays off in each case. [Photo credits](../app/assets/screensaver/SOURCES.md)

### T-UI-011

1. Launch with fresh or build 9 settings and verify the digital default. Select Analog and confirm Classic is the default face. Select Instrument and Railway. Relaunch, switch to Digital, and return to Analog to verify the previous face is restored. Repeat offline and restore defaults.
2. Select a zone with a non-whole-hour UTC offset and verify the hands against digital time. With Show seconds turned off in Digital, switch to each Analog face. Check that the seconds hand is always visible, advances in discrete six-degree steps, and crosses 59 to 0. Return to Digital and confirm the saved preference still controls the digits. Test numeric systems, RTL and LTR, both orientations, and a six-week calendar with four alarms and all enabled extras at maximum font scale. Confirm VoiceOver reads the live time once.
3. Confirm the tick defaults to off. Enable tick sound with digital seconds still turned off. Verify one audible click per foreground second, including after relaunch on the physical iPad. Switch to digital, start alarm or adhan audio, launch the photo display, and background the app. Verify that ticks pause and resume without replay. Record the route, device mute and sound settings, and whether the click is audible at a useful volume without interfering with longer audio. In the browser harness, verify playback after a user activation.

### T-UI-012

1. Inject independently sourced UTC instants for a new moon, first quarter, full moon, and last quarter. Sample the dates between them to verify the waxing and waning names and direction of the lit portion. Verify the conventional orientation without a site. Use reference placements from both hemispheres to compare the illuminated fraction within 0.001 and the orientation relative to the local vertical within 0.5°. Keep the reference, UTC instant and observer coordinates with each fixture. [U.S. Naval Observatory moon phases](https://aa.usno.navy.mil/data/MoonPhases) · [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)
2. In **Settings → Location**, choose a bundled city and verify the astronomical sunrise and sunset for its local civil day. Compare fixed coordinates for Abu Dhabi, New York on its DST transition, and Kiritimati across the date line with independent event times within two minutes. Use a clock zone on a different civil day, exercise the site's midnight, and verify that events use the site's zone. Switch to a device fix and verify its device-zone times. Verify the selected 12/24-hour and numeral options, and test a site where the prayer schedule uses a method offset. Select and clear a calendar preview and confirm the astronomy display follows the live date. [U.S. Naval Observatory rise and set calculator](https://aa.usno.navy.mil/data/RS_OneDay)
3. Launch offline without a city or device fix and verify the live phase remains available. Confirm that the display uses local resources and permission prompts require an explicit location action. Choose a city offline and check it persists across a release-bundle relaunch. Check silent restoration with device location already authorized. With device location denied, restore defaults to clear the saved city and verify that the times become unavailable. Use a polar site without a rise or set that day and distinguish the unavailable event from midnight.
4. Check the placement below the Alarm controls in Digital and below the center inside Classic, Instrument, and Railway. Use Arabic and English, both orientations, the largest text size, each theme, and a dashboard with six calendar rows, four alarms, the prayer schedule and Dirat Al-Duror enabled. Confirm that hands, phase graphic, date, controls, and schedule remain readable without clipping or overlap. With VoiceOver, verify that the phase and solar times or their availability are announced once per view without announcing the decorative graphics.

## System tests

### T-SYS-001

Install the signed iPad release candidate but keep it unopened. Turn off Wi-Fi and cellular access as applicable and verify disconnection before first launch from the app icon. Use the clock, both calendars, settings, each shipped locale, and About. Test the lunar and solar display, offline city search, prayer times, bundled adhan, the reference wheel, alarm tone previews, screensaver photos, and recording credits. Force-quit and cold-launch again while still disconnected. Repeat after a signed update using the native procedure in [T-FND-004](#t-fnd-004). Run and record browser offline regressions separately after the browser cache is ready.

### T-SYS-002

Change every supported preference, then close and relaunch the installed app. Compare persisted preferences and rendered state, including after offline relaunch and a signed update. With integration fixtures, verify recovery from missing, malformed, out-of-range, and older-schema settings. Confirm the app migrates valid older values and fills invalid fields from defaults.

Open a newer-schema record in an older build. Verify that the build starts with defaults and shows that changes are session-only. Edit a preference and check that the new value is used during the session. Check that the raw stored value exactly matches the original string after opening, editing, and reloading. Reopen with the newer build and verify that it restores the original saved preferences.

Simulate denied storage and a failed write. Verify the app remains usable for the session and reports the unsaved state. In two clients sharing storage, submit successive changes to distinct preferences and verify that both changes survive while both clients converge on the saved record.

### T-SYS-003

Change every supported preference and activate Restore Defaults once. Compare the resulting preferences and UI with the approved current default set, and check that the result survives reload offline. Repeat the explicit reset from the older build with a newer-schema fixture. Verify that the reset replaces the record with the running build's default settings and restores normal saving for that build. Verify that the installed app and essential cached resources remain usable offline. Exercise recovery from a storage write failure in the automated environment.

### T-SYS-004

Inspect the signed archive for the iPad device family, iPadOS 17.0 deployment target, unique bundle identifier, native app icon, and display name. Install on the target iPad through TestFlight for pre-release acceptance. Verify that the independent app icon launches the intended clock and calendar, confirm the bundle version in About, then close and relaunch. Record the installation source and repeat the disconnected launch in [T-SYS-001](#t-sys-001). If TestFlight cannot install on the legacy target, record that limitation and use a signed Xcode device build for the separate runtime checks. Keep Apple distribution evidence distinct from direct-installation evidence.

### T-SYS-005

Compare the version and build shown in About with the signed bundle metadata. Verify both values before and after a signed update, and again on an offline cold launch.

### T-SYS-006

Inspect source, signed archive, local storage, IndexedDB, app-level network logs, and the packaged bilingual policy. Cover a clean installation, normal use, location permission allowed and denied, file addition and removal, a signed update, and offline use. Distinguish Apple installation and updates or manually opened support/license links from in-app runtime requests. Verify no data uploads, trackers, analytics, or unnecessary network requests from app features. Check that location coordinates remain in memory and the optional city identifier and imported audio remain local. Verify the public policy URL and its corresponding in-app policy. Store evidence without personal identifiers or unrelated traffic. [Privacy policy](PRIVACY.md)

### T-SYS-007

1. Record the iPad model, OS, configured Auto-Lock interval, and current power settings. With Guided Access off and a finite Auto-Lock interval, install a fresh candidate and open it offline. Leave it untouched for longer than the actual configured interval and verify that the clock stays visible and keeps updating. Repeat after an upgrade from build 4 with the legacy keep-awake setting turned off.
2. Briefly open and dismiss Control Center or a permission sheet, then wait longer than Auto-Lock again. Confirm that the hold survives transient foreground inactivity and is reasserted when focus returns. Use the native harness to verify the idle-timer hold before WebKit finishes loading. Switch to another app or the Home Screen and confirm that eClock's native hold is released. Return to eClock and repeat the timed check. With multiple eClock windows visible, close or background one, verify the remaining foreground window retains its hold, then close the last window and verify release. Record the result of manual locking separately.
3. Test a separate Guided Access session when available. In iPadOS Settings → Accessibility → Guided Access → Display Auto-Lock, check the configured interval and select Never if offered for an always-on session. Record the actual setting and result. Repeat outside Guided Access for the baseline. Where supported, repeat after changing the device's power settings to distinguish system behavior from a foreground idle-timer failure. [UIKit idle timer](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [Guided Access on iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0) · [Apple Developer Technical Support on power policy](https://developer.apple.com/forums/thread/815962)

### Guided Access exit verification

1. On the target iPad, set an iPad passcode and a Guided Access passcode in iPadOS Settings. With Guided Access enabled in iPadOS but no session running, open eClock Settings → Display → Guided Access and verify the inactive status and setup instructions. Use the usual Home or app-switching gesture to confirm ordinary exit in this state. [iPad passcode guide for iPadOS 17](https://support.apple.com/guide/ipad/set-a-passcode-ipad997daf9f/17.0/ipados/17.0)
2. Open eClock and start Guided Access with the device's top or Home button shortcut. Confirm the status updates to active and normal Home or app-switching actions keep eClock onscreen. Attempt to end the session and cancel authentication. Verify the session stays active. End it using the Guided Access passcode and confirm normal exit and the inactive status return. On iPadOS 17, use a triple-click for the passcode flow. On each available supported model, enable its Guided Access Face ID or Touch ID option and repeat with a double-click for biometric authentication. Record the actual OS, model, session states and authentication method without recording credentials. [Guided Access on iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)
3. Verify that the clock reminder is off by default. Enable it and verify the reminder with an inactive session. Activate the reminder and check that it opens Guided Access instructions in Settings. Relaunch and verify the preference persists, then start a Guided Access session and verify the reminder disappears. End the session and check it returns. Verify that the browser harness presents neither the native status nor the reminder.
4. Separately lock the iPad outside Guided Access and confirm iPadOS requires the configured device authentication to unlock it. Record any tested restart or app interruption separately from normal session exit. [Apple iPadOS sandboxing](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1)

### eClock controls protection

1. On the installed iPad, verify protection is off by default. Open Settings → Display → Protect eClock controls. Cancel the system authentication prompt on enablement and verify the setting stays off. Enable it with configured device authentication. Verify Settings, calendar controls, Dirat Al-Duror, and the alarm editor are gated by touch, keyboard, and VoiceOver. Check that the clock keeps ticking, the photo display remains available, and the alarm and adhan Stop controls remain usable.
2. Authenticate to reopen the controls with the device passcode. Repeat with Face ID or Touch ID on the available supported device models. Cancel an unlock attempt and confirm the controls remain locked. Relock manually, then repeat after backgrounding and after reopening the app. Check that relocking closes Settings or Alarms and returns from Dirat Al-Duror to the clock. Restore ordinary preferences while authenticated and verify protection remains enabled. Verify turning protection off also requires device authentication. Check that the browser harness offers no native protection control. [Apple device-owner authentication](https://developer.apple.com/documentation/localauthentication/lapolicy/deviceownerauthentication)
3. With Guided Access inactive and eClock controls locked, use Home or the app switcher. Verify that normal iPadOS navigation remains available. Run [Guided Access exit verification](#guided-access-exit-verification) separately for OS-level restrictions.

### Native iPad touch zoom

In each orientation, double-tap the clock and calendar surfaces and check that the viewport scale remains unchanged. Pinch to zoom on the same surfaces and verify zoom is still available. Repeat around the alarm summary and Settings controls. Check normal tap activation, Settings scrolling, and dragging the Dirat Al-Duror pointer. Use a physical iPad for gesture evidence.

## Foundational verification

The following cases verify constraints already present in the SRS or foundational project policies. They have no additional SRS requirement IDs.

### T-FND-001

Set explicit numeral, calendar, time zone, first weekday, and 12-hour choices, then switch between Arabic and an LTR language. Assert that the UI language and its automatic direction update and that the independently selected values persist. Change the numeral policy back to automatic and verify that only the effective digits now follow the language. The separate SRS direction-control check remains pending. After caching has been implemented and verified, repeat with the network disconnected.

### T-FND-002

Verify the official About screen includes both exact founding attribution lines and shows the UAE national flag between branding and developer attribution. Check that the flag remains horizontally centered with an official 2:1 width-to-height ratio, a red vertical hoist band in the left quarter, and equal green, white, and black horizontal bands from top to bottom in both directions and orientations. Compare red `#C8102E`, green `#00843D`, white `#FFFFFF`, and black `#000000` and the geometry against the official reference. Verify that project documentation distinguishes the founder from contributors and that the official release preserves the MIT notice. [UAE flag guideline](https://vig.gmo.gov.ae/en/guideline/the-uae-flag) · [UAE Cabinet flag usage guide](https://uaecabinet.ae/en/download-publication/the-uae-flag-usage-guideline#page=11)

### T-FND-003

On the target iPad, operate settings, calendar navigation, and About with VoiceOver and a connected keyboard. Check labels, control states, focus order and visibility, today semantics, meaningful reading order under RTL and LTR, text scaling, and contrast in the three themes. Verify that clock ticks leave focus intact and avoid repeated screen-reader announcements. Pair the manual review with browser accessibility checks for relevant states and document the criteria and device evidence.

### T-FND-004

For the iPad release, install two consecutively signed builds with the same bundle identifier. Save representative choices and add a local adhan file in the first build. Inspect each archive for its matching assets, then install the update. Reopen offline and verify About metadata, preservation of settings and recordings, and matching locales, fonts, audio, images, and credits. Test interruption during Apple installation or update when practicable. Check that the final installed version has a coherent asset set and that it launches offline. Include a fresh first launch with no prior app data.

For browser regressions, serve two builds under the same scoped test URL. Interrupt essential asset fetches for the second build and verify the existing cached build still launches offline. Retry with two controlled clients and a complete second build and verify activation after the earlier clients leave scope. Exercise interrupted first precaching, a stale deployment response, a deliberately deleted cache entry, and cleared site data. Record cache recovery with the same build available and with the test host serving a newer build.

### T-FND-005

Run the exact signed release candidate in the foreground for 72 continuous hours on the target legacy iPad. Keep the device powered and prevent auto-lock for this test, select a documented time zone, and keep the app disconnected. Record build, hardware, OS, setup, and checkpoint times. At startup, at scheduled checkpoints no more than 12 hours apart, across a selected-zone date rollover, and at completion, compare the visible time to the device system clock projected into the selected zone at the app's displayed precision. Confirm date and calendar markers update correctly, the app responds to touch, and there are no hangs, unexplained reloads, blank screens, or unusable rendering. Use continuous observation evidence such as an external time-lapse or test-only instrumentation to document the foreground run without introducing telemetry into the release. An interruption to the required foreground run invalidates that continuous run. Verify lock, sleep, and resume in a separate [T-CLK-004](#t-clk-004) session.

## Evidence and release workflow

1. Use the requirement and case IDs in implementation pull requests. Attach unit and browser evidence for changed behavior and keep fixtures deterministic by injecting time and constraining test origins.
2. Test the browser harness under a local `/eClock/` route. Record the native archive identifier, checksum, source commit, version, build number, Xcode and SDK versions, fixture provenance, and its TestFlight build when available. Keep browser, simulator, and physical results distinct.
3. Record each case as passed, failed, or blocked against that artifact. For failures, record observed behavior and link the corrective change and subsequent run. Record the exact reason for blocked tests, including unavailable hardware or a pending decision.
4. Release V1.0 only after the approved requirements and SRS-required checks pass, including physical iPad results and the 72-hour run. Obtain owner approval before submitting the reviewed App Store artifact and preserve its acceptance evidence. [App Store release plan](APP-STORE-RELEASE.md)
