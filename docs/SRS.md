# eClock — Software Requirements Specification (SRS)

**Status** — Approved baseline with development and release acceptance in progress. **Target** — iPadOS 17 and later on iPad only, with iPad Pro on iPadOS 17.7.11 in the acceptance matrix. **Architecture** — Arabic-first, globally multilingual, offline-first app with a bundled WebKit engine for the clock and calendar.

## Foundational attribution

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

## Approved requirements and acceptance criteria

| ID | Requirement | Acceptance criterion |
|---|---|---|
| CLK-001 | 12/24-hour display | Switching format updates time correctly |
| CLK-002 | Optional digital seconds | Toggle changes the digital seconds display without changing clock time. The analog hand follows UI-011. |
| CLK-003 | Time-zone selection | IANA zone renders local date/time including DST |
| CLK-004 | Device clock | Display derives from system clock, not a required server |
| CAL-001 | Full Gregorian month | Correct weekday grid and leap-year handling |
| CAL-002 | Calculated Hijri calendar | Named, offline-capable algorithm is tested against reference fixtures, with observational caveat |
| CAL-003 | Highlight today | Correct day highlighted in selected time zone across midnight |
| CAL-004 | Month and year navigation | Previous/next operations work at year boundaries |
| CAL-005 | One-tap today | Returns to current month and today |
| CAL-006 | First weekday | Headers and grid shift with selected starting weekday |
| UI-001 | Arabic-first multilingual RTL/LTR | Arabic defaults; validated locale packs render in proper direction |
| UI-002 | One balanced responsive layout | The same dashboard adapts to portrait and landscape, maximizes the space available to the month grid, and has no layout selector |
| UI-003 | Light, dark, amber themes | Themes work and persist |
| UI-004 | Arabic-Indic/Western numerals | Independent digit preference applied consistently |
| UI-005 | Font-size control | Readability and no clipping within supported range |
| UI-006 | Landscape | Works on target iPad landscape |
| UI-007 | Portrait | Works on target iPad portrait |
| SYS-001 | Offline after first install | Clock/calendar/settings work with network disconnected after caching |
| SYS-002 | Save preferences | Preferences survive reload and relaunch |
| SYS-003 | Restore defaults | One action safely resets settings |
| SYS-004 | Home-screen installation | Safari Add to Home Screen launches intended app |
| SYS-005 | Display version | About shows actual packaged release |
| SYS-006 | No personal data collection | No tracking, analytics or personal-data export |

## Owner-approved iPad distribution refinement

The public distribution target is the App Store for iPadOS 17 and later. The original PWA installation and caching criteria above record the approved baseline. Apply these refinements to the iPad release.

| ID | Release acceptance criterion |
|---|---|
| SYS-001 | After installation completes, the first launch works with the network disconnected. The installed bundle provides the clock, calendars, settings, released locale packs, and required resources for the approved optional features. |
| SYS-004 | The signed app installs on an eligible iPad through Apple's distribution and launches the intended app from its own Home Screen icon. TestFlight supplies pre-release installation evidence. This supersedes the Safari Add to Home Screen procedure for the official release. |

The native app bundles the shared WebKit frontend. Browser builds remain available for local development and regression testing. References to browser capabilities in feature criteria apply to the app's WebKit runtime. References to cached essential resources mean bundled resources for the App Store build.

## Owner-approved alarms

| ID | Requirement | Acceptance criterion |
|---|---|---|
| CLK-005 | Optional alarms with independent repeat schedules | The Alarm button below the clock date opens all saved entries, up to four. Stack the enabled alarms under the button in saved order and keep Arabic names correctly joined and readable. Each alarm has a name, enabled state, time, choice of six original bundled tones with offline previews, and a schedule for once, daily, or selected weekdays. The list starts empty. New entries start disabled at `07:00` with daily repeat. Updates preserve a customized Build 6 singleton and treat Build 7 entries as daily when no repeat mode was saved. The live clock's selected zone governs alarms independently of calendar previews and adhan. For once, store the date of the next valid selected-zone civil occurrence after the current sample. Keep that date fixed until the alarm time changes or the alarm is enabled again. Disable the entry after Stop, the playback timeout, or a missed occurrence. For weekly, each selected weekday refers to its local day in the clock zone. In the foreground, queue simultaneously due alarms in saved order, and advance on Stop or the approximately 60-second ringing limit. Skip missed minutes. With permission, iPadOS schedules a standard local notification for a one-time occurrence, a repeating request for daily, or a repeating request per selected weekday, up to 28 requests for four weekly alarms. Remove obsolete requests when schedules change or entries are disabled or deleted. iPadOS controls delivery and sound under its notification and Focus settings. |

[Apple local notifications](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app) · [Alarm tone sources](../app/assets/audio/alarms/SOURCES.md)

## Owner-approved display refinements

- `CLK-001`, `CLK-002` · The 24-hour display joins the two hour digits and two minute digits without a colon. Optional seconds are smaller than those four digits and separated by a space. The 12-hour display uses colons.
- `CLK-003` · Show the time-zone selector and any unavailable-zone fallback message in Clock settings. Omit the time-zone label and fallback message from the dashboard.
- `UI-002` · The owner approved replacing the three selectable layouts with one balanced layout for build `0.5.0 (3)`. Keep the requirement ID and remove the Layout setting. Use a 4 CSS px gap between the clock and calendar in the native iPad dashboard, horizontally in landscape and vertically in portrait. This preserves visual separation while reserving space for the calendar. Fit the clock, month grid, enabled week numbers, prayer schedule, and Dirat Al-Duror launcher in both orientations without dashboard scrolling when Settings is closed.
- `UI-002` · Build `0.5.0 (4)` makes the clock as large as the available pane permits while keeping the full month, enabled week numbers, prayer schedule and Dirat Al-Duror launcher visible. Preserve the 4 CSS px separation.
- `CAL-001`, `CAL-002`, `CAL-006` · Day numbers in both month grids are bold. Use the full Arabic names for weekdays and adapt the weekday font size uniformly across the row so all seven names fit.
- `CAL-001`, `CAL-002`, `CAL-007`, `UI-005` · In build `0.5.0 (6)`, size primary day numerals to use the available room in each month cell. Keep secondary day numerals smaller in paired cells and size both lines to fit without overlap or clipping. Preserve the full month and enabled dashboard sections in portrait and landscape.
- `UI-005` · Keep each displayed clock weekday and date on one line. Add 10 CSS px to each line's existing font size when the available space allows. Reduce the increase as necessary to keep the complete text readable and preserve the full dashboard.
- `UI-006`, `UI-007`, `CLK-005` · In the installed iPad app, the app title, Settings control, and Alarm launcher share the five-second inactivity timer. Touch reveals them together. Keep both controls accessible by keyboard and assistive technology, and keep them visible during keyboard focus or while Settings or the Alarm editor is open. Preserve the dashboard layout. Enabled alarm schedules and any active Stop control remain visible during idle.
- `UI-006`, `UI-007` · Prevent double-tap zoom on native iPad reading and control surfaces while preserving pinch zoom, normal scrolling, and dedicated drag gestures.
- `UI-006`, `UI-007` · On iPad rotation, place the clock pane above the calendar in portrait and alongside it in landscape. Preserve the selected face, calendar state, controls, and 4 CSS px pane separation. Add 10 CSS px between the clock date and the Alarm button relative to build 9.
- `CAL-011`, `CAL-013` · Center the prayer schedule title, center the city on the following line when available, and place all six time tiles in one row beneath them.
- `CAL-014`, `CAL-015` · Dirat Al-Duror uses its own full-page view. Show the seasonal details on a separate full page with a return control that preserves the selected civil date and active Suhail location or reference. Returning to the dashboard restores the previously browsed month.
- `UI-012` · Use the exact Arabic names «محاق»، «هلال متزايد»، «تربيع أول»، «أحدب متزايد»، «بدر»، «أحدب متناقص»، «تربيع أخير»، «هلال متناقص» in lunar-cycle order. In Digital, reduce the phase label's preferred font size and both dimensions of the Moon SVG by 5 CSS px from the enlarged preview. Prefer a phase font size 5 CSS px below the fitted main date, with further reduction where needed for fit. Keep 30 CSS px between the phase and solar times, with a side-by-side layout permitted on dense displays. In Analog, fit the phase name and graphic inside each dial. Set the analog Moon disc diameter to two-thirds of its previous value and move its center 10 CSS px down along the dial centerline under the hands. In LTR show sunrise on the left and sunset on the right. In RTL show sunrise on the right and sunset on the left. Keep the sunrise and sunset readouts at their established text sizes.

| ID | Requirement | Acceptance criterion |
|---|---|---|
| CAL-007 | Single or combined calendar display | Gregorian is the default. Hijri can be shown alone. Combined modes display both dates with either calendar primary, and navigation follows the primary grid. |
| CAL-008 | Manual Hijri date correction | Saved controls advance or retard the displayed Hijri date by one day and restore the calculated date. Gregorian dates and the selected time zone remain independent. |
| CAL-009 | Additional secondary calendars | The user can pair either primary calendar with a secondary calendar available in the browser, including Hebrew, Persian, Chinese and Japanese where supported. Both dates refer to the same civil day. |
| CAL-010 | Optional week numbers | A saved setting displays a week number beside each row. The week starts on the selected weekday, and week 1 contains January 4 of the Gregorian week-year. |
| CAL-011 | Optional location-based prayer times | A setting enables a daily prayer schedule below the calendar. Settings → Location accepts an explicit device-location request or a manually selected city and shares the selection with the astronomy display. Prayer times are calculated locally using the approved Hijri Calendar model. The times follow the clock's 12/24-hour setting and are centered in their tiles. |
| CAL-013 | Offline prayer city selection | A user can find and select a bundled city in Settings → Location with offline resources available, including after reloading. The app saves the selected city identifier, displays the city above the prayer times, and calculates the schedule using that city's day, time zone and coordinates. |
| CAL-014 | Optional Dirat Al-Duror | A saved calendar setting defaults to off. Turning it on reveals a button below the calendar and any visible prayer schedule. The button opens the locally available seasonal wheel from Hijri Calendar. Dragging the date pointer from its tip outside the rim selects a civil day, and the view shows that day in the configured primary and available secondary calendars. A return button restores the previously viewed calendar month. |
| CAL-015 | Optional local Suhail start | An explicit action inside Dirat Al-Duror requests device location for that view. A usable position sets the annual Suhail start for the running app. The Liwa reference of 15 August is the default and can be restored from the wheel. A denied or missing fix preserves the active start. A position with no usable local date restores the Liwa reference. Only the Duror, seasonal winds, marine squalls and major seasons shift. The selected civil date, clock time zone and prayer location remain independent. The app neither stores nor transmits the coordinates. |
| CAL-016 | Prayer-time highlight and optional adhan | The matching prayer tile is marked during its scheduled minute even when sound is off. A saved setting defaults to off and enables adhan for the five prayers while eClock is in the foreground. The timetable and playback use the same rounded start minute. The installed iPad app prepares bundled and imported calls ahead of time and schedules playback on the audio device clock at the start of the displayed minute. The native scheduler starts a call only in its first second, without a web audio gesture or a due-minute display tick. Playback stops on leaving the foreground, and calls missed in the background are skipped. The browser development entry requires session audio activation. Each prayer type uses the matching available slot of the selected voice. Sunrise never triggers a call. |
| CAL-017 | Adhan recording selection and stop control | Save the selected voice independently of whether adhan is enabled. The public release provides both calls offline for Ali bin Ahmed Al-Mulla, Abdulmajeed Al-Surayhi, and default Mishary Rashid Alafasy. The draft bundles four cleared recordings and credits. Until distribution rights are available for Al-Mulla’s Fajr and Al-Surayhi’s regular call, their draft settings link to the corresponding sources and accept personal files. Schedule the regular call for Dhuhr, Asr, Maghrib, and Isha, and the Fajr call for Fajr. Require both recordings for the same selected muezzin before scheduling. Available recordings can be previewed individually. At upgrade, migrate old Ali Al-Mulla and Alafasy selections to their new profiles, default other old selections to Alafasy, and clear previously imported recordings and stale cached adhan audio. Preserve unrelated preferences. A stop control ends the current call immediately. A stopped call stays silent in that session and the saved setting governs later calls. |
| CAL-018 | Temporary civil-date preview | Selecting a populated month cell previews its civil date under the live clock and shows that date's prayer schedule for the active prayer location in its local time zone, when available. The live time instant and actual adhan follow their existing schedules. Today clears the preview and returns to the current view. The preview stays in memory for the running app. |
| CAL-019 | Optional next-prayer countdown | A saved control in Settings → Prayer times defaults to off and works independently of the daily timetable. Reuse the shared prayer location and offline Hijri Calendar calculation to find the next strictly future Fajr, Dhuhr, Asr, Maghrib, or Isha from live system time, including Fajr on the following local day after Isha. Show the localized prayer name and duration on one line at 50% of the fitted primary date's font size. Use «تحين صلاة {prayer} بعد {duration}» for both visible and spoken Arabic. Round the remaining duration up to a whole minute and show `HH:MM` with the selected numeral system and at least two digits per field. Leave exactly 30 CSS px between the countdown and the preceding element. Use the last visible date by default, the lunar and solar display when visible in Digital, or the dial when it contains the Moon in Analog. Use the live instant during calendar previews. The countdown operates independently of adhan and alarm playback. |
| UI-008 | Typeface selection | At most six independently saved typeface choices include Dubai and Calibri. Use the corresponding device font when available and provide a distinct, appropriately licensed offline typeface fallback for each choice. |
| UI-009 | Optional automatic dimming on iPad | A saved setting in the installed iPad app defaults to off. Track the highest valid device-reported screen brightness since launch or enabling the setting. For reference brightness `R`, enter the temporary dark theme and apply smooth content dimming with a minimum factor of 0.70 at a reading below 0.35 after a drop of at least `max(0.03, 0.25 × R)`. Restore the saved theme and full content brightness when the drop shrinks to half that trigger or less, when the reading reaches 0.35, or when the user turns dimming off. An invalid reading clears the reference and override. iPadOS Auto-Brightness can make the screen brightness respond to room lighting. The app reads screen brightness, leaves system display settings and the saved theme unchanged, and uses no camera or direct light sensor. |
| UI-010 | Optional photo screensaver | A saved setting under Display defaults to off. While the foreground clock dashboard is eligible, show a full-screen photo for ten seconds after each ten-minute clock interval, then return automatically. Show the current time in the selected time zone and format. Rotate four locally bundled photos. Tap the overlay, use the return control, or press Escape to return to the clock. Suspend the cycle and dismiss the overlay when the app leaves the foreground, the dashboard is replaced, Settings or the alarm editor opens, or an alarm or adhan is active. Begin a new ten-minute dashboard interval when eligible again. iPadOS controls the device lock. [Photo sources](../app/assets/screensaver/SOURCES.md) |
| UI-011 | Analog clock and optional quartz tick | Display settings offer digital and analog time. Upgrades default to digital. Analog has Classic, Instrument, and Railway faces with Classic as the default. The choice persists. Use the selected time zone and numerals and keep time available to assistive technology. The seconds hand is always visible in analog mode and advances six degrees per second. The digital seconds setting is independent. The tick sound defaults to off and can play while the analog clock is visible in the foreground. Suppress ticks during alarms, adhan, or while another view covers the clock. |
| UI-012 | Optional live lunar phase and local sunrise and sunset | A saved Display setting starts off for fresh settings, upgrades without a saved choice, and restored defaults. When enabled, show the live lunar phase below the Alarm controls on the digital clock and below the center of each analog dial. Use the live instant for the phase and account for the observing location when available. Show astronomical sunrise and sunset with the phase. Calculate them for the site's current civil day independently of prayer-method offsets. Format the results with the selected clock format and numerals, using the site's time zone. The astronomy display follows live time during calendar previews. It shares the saved city or available device fix from Settings → Location and works offline. Show the phase without a location and mark unavailable solar times. Restore an already authorized device fix automatically when there is no saved city and astronomy, the prayer timetable, or the countdown is enabled. Permission prompts require an explicit location action. Expose the localized phase name and solar times to assistive technology. |

The project owner adopted Hijri Calendar as the reference for prayer times and superseded `CAL-012`, the earlier Salatuk iOS comparison requirement.

## Owner-approved Version 1.1 display options

| ID | Requirement | Acceptance criterion |
|---|---|---|
| UI-013 | Ready-made display presets | Display settings offer Wall Clock, Bedside Clock, and Calendar within the existing balanced layout. Users explicitly apply a preset and can customize individual settings afterward. Wall Clock uses the Classic analog face. Bedside Clock uses the dark digital clock with digital seconds off. Calendar uses the digital clock, Gregorian primary and Hijri secondary dates, and shows the prayer timetable. The preset changes persist locally. Applying a preset preserves unrelated settings, including language, time zone, city, alarms, the night schedule, and adhan preferences. Wall Clock and Bedside Clock preserve the timetable setting. Existing installations keep their preferences until a preset is applied. |
| UI-014 | Optional scheduled dark theme | Display settings offer an off-by-default schedule with fixed hours or sunset to sunrise. Fixed hours start at `22:00` and end at `06:00` by default, follow the effective clock time zone, include the start, and exclude the end. Equal start and end times are inactive. The solar option uses local astronomical transitions calculated offline for the saved city or an authorized device location. Without valid transitions, it applies no override. A schedule must apply and expire while the foreground clock runs, reflect the live time after relaunch or return, and persist independently of presets and the saved theme. During scheduled hours the effective theme is dark. Outside them the saved theme and automatic dimming apply. Restoring defaults turns the schedule off. |

## Owner-approved Version 1.2 prayer options

| ID | Requirement | Acceptance criterion |
|---|---|---|
| CAL-020 | Inspect and adjust calculated prayer times | Settings shows the calculation method used for the current location. Save an integer correction of −30 to +30 minutes for each of the five prayers, with zero as the default and a reset to zero. Apply the corrections to the selected site's timetable, date previews, live countdown, adhan and prayer-linked alarm calculations before formatting. Keep calculated sunrise independent. Recompute when the location, local civil day or corrections change. |
| CLK-006 | Prayer-linked alarms | Within the four-alarm limit, let each alarm optionally follow one of the five daily prayers, from 120 minutes before to 120 minutes after. Apply the alarm offset to the adjusted live prayer instant. Recalculate offline for the current prayer location. Use the existing alarm editor, tones and foreground queue, and skip elapsed occurrences. Calendar previews leave the running schedule untouched. Without a calculable prayer instant, suspend the affected alarm schedule and show location guidance. With notification permission, maintain up to three upcoming dated iPadOS notifications per enabled prayer alarm, refreshed as eClock runs or returns to the foreground. |

## Owner-approved foreground behavior

| ID | Requirement | Acceptance criterion |
|---|---|---|
| SYS-007 | Keep the iPad screen awake | The installed iPad app holds off idle locking while an eClock window is in the foreground, independently of web content or saved settings. The hold survives transient loss of interaction while the view remains onscreen and is reasserted on activation. The last foreground window releases the app-wide hold when it backgrounds, disconnects, or detaches. Manual locking, Guided Access's Display Auto-Lock, and device power policy remain under iPadOS control. |

Users can reduce interruptions with an iPadOS Focus scheduled for eClock. Start a Guided Access session in eClock to restrict the iPad to the clock and require the configured Guided Access passcode or supported biometrics to end the session. eClock shows the active session status in Settings using UIKit. iPadOS starts and ends the session and performs authentication. Set a device passcode to protect the iPad at its Lock Screen. Guided Access has a separate Display Auto-Lock setting. Choose Never if available for a continuously visible session. [Schedule a Focus on iPadOS 17](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0) · [Guided Access on iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0) · [Apple Developer Technical Support on idle locking](https://developer.apple.com/forums/thread/815962)

The installed iPad app offers a saved, default-off Guided Access reminder in Display settings. When enabled, the reminder appears on the clock when iPadOS reports an inactive session or session status is unknown. Activating it opens the setup instructions. iPadOS handles session initiation and authentication.

The installed iPad app offers optional, default-off protection for Settings, calendar controls, Dirat Al-Duror, and the alarm editor. Require iPadOS device-owner authentication to enable, unlock, or turn off protection. Support the configured Face ID, Touch ID, or device passcode. Keep the clock, photo display, and audio Stop controls usable. Relock when requested, when the app becomes inactive, or when its display reloads. Restoring ordinary preferences preserves the protection setting. iPadOS retains control of Home, the app switcher, and device locking.

## Foundational localization policy

Arabic is the primary language. The architecture supports additional RTL, Latin, Cyrillic, East/South Asian and other scripts through Unicode, BCP 47, separate translation resources, CSS logical properties and bidirectional isolation. Language, direction, numerals, calendar, time zone and first weekday must be configurable independently. Languages must be validated before advertised as shipped. Bundle the released language resources for offline use. The exact V1 translation roster is not yet approved.

## Foundational identity

The official About screen must place the UAE flag centrally with its correct 2:1 proportions and unchanged orientation in RTL and LTR. Preserve the exact founding attribution in official project documentation, and distinguish subsequent contributors. Respect the MIT license; do not imply additional binding UI-attribution terms for third-party forks.

## Implementation constraints and tests

Use device system time and calculate the *selected time-zone* civil date independently of device zone. Avoid adding fixed 24-hour durations for calendar-day navigation across DST. Validate the selected Hijri calculation in the target runtime and document moon-sighting differences. The installed iPad app obtains essential assets from its package. Retain versioned service-worker caching for browser development checks under `/eClock/`. Do not assume background clock timers continue. Store validated versioned settings locally. Test leap years, DST, midnight, localization, portrait and landscape, themes, offline launch, reset, font scaling, accessibility, and 72-hour foreground reliability on real hardware. Release after the required acceptance cases pass. [App Store release plan](APP-STORE-RELEASE.md)

## Deferred scope

Weather, environmental sensors, external calendar integration and cloud services are deferred.

One proposal for future display preservation is to move the clock slightly at intervals while keeping the time visible and preserving the foreground idle-timer hold.
