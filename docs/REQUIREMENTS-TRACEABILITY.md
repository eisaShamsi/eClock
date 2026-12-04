# eClock Requirements Traceability

**Status** — The 23 original requirements preserve the approved [SRS](SRS.md) baseline. Owner-approved display refinements are tracked in milestone coverage. Release acceptance on the target device is pending.

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

## Current milestone coverage

| Requirement | Implemented scope and automated coverage |
| --- | --- |
| `CLK-001`, `CLK-002` | 12/24-hour and seconds controls use time-zone-aware formatting. Tests cover midnight, noon, seconds, and the next displayed time boundary. [Formatting and civil time](../tests/unit/clock.test.js) · [Refresh scheduling](../tests/unit/controller.test.js) |
| `CLK-003`, `CLK-004` | The display uses the device system clock with the device or selected IANA zone. Abu Dhabi and Dubai are separate selections with the same `Asia/Dubai` civil time. Fixtures cover DST transitions, cross-zone midnight, and clock jumps. [Time-zone checks](TEST-PLAN.md#t-clk-003) · [Formatting and civil time](../tests/unit/clock.test.js) · [Refresh scheduling](../tests/unit/controller.test.js) |
| `CAL-001`, `CAL-002` | Complete Gregorian and calculated Hijri months. Domain tests cover Gregorian leap centuries, the Hijri epoch, upstream fixtures, and the Type Ic 30-year cycle. [Gregorian dates](../tests/unit/gregorian.test.js) · [Hijri dates](../tests/unit/hijri.test.js) |
| `CAL-003`, `CAL-004`, `CAL-005`, `CAL-006` | Both calendars use the selected-zone date marker, support month and year navigation and return to Today, and rearrange the grid with the preferred first weekday. [Calendar state](../tests/unit/calendar-state.test.js) · [Gregorian dates](../tests/unit/gregorian.test.js) · [Hijri dates](../tests/unit/hijri.test.js) |
| `CAL-007`, `CAL-008` | Four single/combined modes, primary-calendar navigation, same-day dual cells, and saved Hijri correction of up to one day in either direction. [Combined calendar procedure](TEST-PLAN.md#t-cal-007) · [Correction procedure](TEST-PLAN.md#t-cal-008) · [Calendar state](../tests/unit/calendar-state.test.js) · [Preference persistence](../tests/unit/clock-preferences.test.js) |
| `CAL-009`, `CAL-010` | Browser-supported secondary calendars use the same civil day as the main grid. Optional week numbers follow the preferred start weekday with a January 4 rule. [Secondary calendars](TEST-PLAN.md#t-cal-009) · [Week numbering](TEST-PLAN.md#t-cal-010) |
| `CAL-011` | Optional prayer times below the calendar use the local Hijri Calendar model with automatic or manual location. Time uses the clock's selected format. [Prayer schedule checks](TEST-PLAN.md#t-cal-011) · [Calculation tests](../tests/unit/hijri-prayer-calculator.test.js) |
| `CAL-012` | Superseded by the project owner's adoption of Hijri Calendar as the prayer-time reference under `CAL-011`. [Owner-approved scope](SRS.md#owner-approved-display-refinements) |
| `CAL-013`, `SYS-001` | The browser cache includes the bundled city catalog. Manual selection saves the city identifier, shows its name and calculates using its zone. Standalone installation and physical iPad acceptance remain pending. [Offline city checks](TEST-PLAN.md#t-cal-013) · [Offline release design](SDD.md#offline-and-release) |
| `CAL-014`, `SYS-001`, `SYS-002` | Opt-in Dirat Al-Duror view with bundled seasonal data, localized date controls and a return to the browsed month. [Feature checks](TEST-PLAN.md#t-cal-014) · [Calendar model tests](../tests/unit/duror-calendar.test.js) · [Preference tests](../tests/unit/clock-preferences.test.js) |
| `CAL-015`, `CAL-003`, `SYS-001`, `SYS-006` | Explicit wheel-scoped device-location request, a session-only Suhail start, and restoration of the Liwa reference. Verification covers independent prayer location, selected-zone civil dates, and offline fallback. [Local Suhail procedure](TEST-PLAN.md#t-cal-015) · [Location model fixtures](../tests/unit/suhail.test.js) · [Seasonal model design](SDD.md#dirat-al-duror) |
| `CAL-016`, `SYS-001`, `SYS-002` | A highlight for each prayer minute and opt-in foreground adhan with separate Fajr and regular recordings. The recordings are cached locally and audio activation is session-scoped. [Adhan procedure](TEST-PLAN.md#t-cal-016) · [Prayer schedule tests](../tests/unit/prayer-schedule.test.js) · [Recording credits](../app/assets/audio/credits.html) |
| `UI-001` | Arabic defaults in a 36-pack development catalog covering four RTL languages and multiple LTR scripts. Target-device and native-speaker reviews are pending. [Language policy](LANGUAGE-POLICY.md) · [Localization checks](TEST-PLAN.md#t-ui-001) |
| `UI-002`, `UI-006`, `UI-007` | Balanced, clock-first, and calendar-first layouts retain clock and calendar access and preserve reading order across viewport orientations. Target iPad acceptance is pending. [Layout procedure](TEST-PLAN.md#t-ui-002) · [Landscape](TEST-PLAN.md#t-ui-006) · [Portrait](TEST-PLAN.md#t-ui-007) |
| `UI-003`, `UI-005` | Light, dark, and amber themes and text sizes of 90%, 100%, 115%, and 130% are independently selectable and saved. [Preference tests](../tests/unit/clock-preferences.test.js) · [Theme procedure](TEST-PLAN.md#t-ui-003) · [Text-size procedure](TEST-PLAN.md#t-ui-005) |
| `UI-008` | Six independently saved typefaces, including device-provided Dubai and Calibri with a bundled fallback. [Owner-approved refinement](SRS.md#owner-approved-display-refinements) · [Typeface procedure](TEST-PLAN.md#t-ui-008) · [Preference tests](../tests/unit/clock-preferences.test.js) |
| `UI-004`, `SYS-002` | The clock, date, calendar, and numeric controls use the selected numeral system. Automatic numerals follow the language and explicit choices survive language changes and reloads. Full release acceptance includes all remaining views and preferences. [Numeral checks](TEST-PLAN.md#t-ui-004) · [Preference persistence](../tests/unit/clock-preferences.test.js) |

## Approved V1.0 requirements

The requirement and acceptance criterion columns reproduce the SRS wording. Each test link leads to the planned procedure and expected result. Record evidence against the implementation commit or release artifact in its pull request and release checklist, per the [test plan](TEST-PLAN.md#evidence-and-release-workflow).

| ID | Requirement | Acceptance criterion | Proposed design | Planned verification evidence |
| --- | --- | --- | --- | --- |
| CLK-001 | 12/24-hour display | Switching format updates time correctly | [Clock formatting](SDD.md#clock-and-calendar) | [T-CLK-001](TEST-PLAN.md#t-clk-001) — formatter fixtures and UI toggle |
| CLK-002 | Optional seconds | Toggle changes displayed seconds without changing clock | [Clock rendering](SDD.md#clock-and-calendar) | [T-CLK-002](TEST-PLAN.md#t-clk-002) — seconds visibility and minute rollover |
| CLK-003 | Time-zone selection | IANA zone renders local date/time including DST | [Clock and civil time](SDD.md#clock-and-calendar) | [T-CLK-003](TEST-PLAN.md#t-clk-003) — DST and cross-zone date fixtures, target WebKit reproduction |
| CLK-004 | Device clock | Display derives from system clock, not a required server | [Time source and refresh](SDD.md#clock-and-calendar) | [T-CLK-004](TEST-PLAN.md#t-clk-004) — injected time jumps and target offline resumption |
| CAL-001 | Full Gregorian month | Correct weekday grid and leap-year handling | [Gregorian calendar](SDD.md#clock-and-calendar) | [T-CAL-001](TEST-PLAN.md#t-cal-001) — civil-date fixtures and rendered grids |
| CAL-002 | Calculated Hijri calendar | Named, offline-capable algorithm is tested against reference fixtures, with observational caveat | [Calculated Hijri calendar](SDD.md#clock-and-calendar) | [T-CAL-002](TEST-PLAN.md#t-cal-002) — independent method-specific fixtures, target rendering, caveat |
| CAL-003 | Highlight today | Correct day highlighted in selected time zone across midnight | [Civil date and calendar view](SDD.md#clock-and-calendar) | [T-CAL-003](TEST-PLAN.md#t-cal-003) — zoned midnight and foreground return in both calendars |
| CAL-004 | Month and year navigation | Previous/next operations work at year boundaries | [Calendar navigation](SDD.md#clock-and-calendar) | [T-CAL-004](TEST-PLAN.md#t-cal-004) — reversible month/year grid navigation |
| CAL-005 | One-tap today | Returns to current month and today | [Calendar navigation](SDD.md#clock-and-calendar) | [T-CAL-005](TEST-PLAN.md#t-cal-005) — single activation and correct selected-zone marker |
| CAL-006 | First weekday | Headers and grid shift with selected starting weekday | [Calendar grid](SDD.md#clock-and-calendar) | [T-CAL-006](TEST-PLAN.md#t-cal-006) — header and cell alignment in both calendars |
| UI-001 | Arabic-first multilingual RTL/LTR | Arabic defaults; validated locale packs render in proper direction | [Locale packs, direction, and typography](SDD.md#localization) | [T-UI-001](TEST-PLAN.md#t-ui-001) — fresh start, released pack review, RTL/LTR rendering |
| UI-002 | Three layouts | All three selectable and responsive | [Responsive layouts](SDD.md#interface-and-identity) | [T-UI-002](TEST-PLAN.md#t-ui-002) — selection and usability of each layout at target sizes |
| UI-003 | Light, dark, amber themes | Themes work and persist | [Themes](SDD.md#interface-and-identity), [preferences](SDD.md#preferences) | [T-UI-003](TEST-PLAN.md#t-ui-003) — theme rendering and persistence |
| UI-004 | Arabic-Indic/Western numerals | Independent digit preference applied consistently | [Independent number formatting](SDD.md#localization) | [T-UI-004](TEST-PLAN.md#t-ui-004) — Arabic-Indic and Western digits across locales and calendars |
| UI-005 | Font-size control | Readability and no clipping within supported range | [Typography and scaling](SDD.md#interface-and-identity) | [T-UI-005](TEST-PLAN.md#t-ui-005) — font-size endpoints and stressed layouts |
| UI-006 | Landscape | Works on target iPad landscape | [Responsive layouts](SDD.md#interface-and-identity) | [T-UI-006](TEST-PLAN.md#t-ui-006) — landscape interaction on the target iPad |
| UI-007 | Portrait | Works on target iPad portrait | [Responsive layouts](SDD.md#interface-and-identity) | [T-UI-007](TEST-PLAN.md#t-ui-007) — portrait interaction on the target iPad |
| SYS-001 | Offline after first install | Clock/calendar/settings work with network disconnected after caching | [Versioned service worker and app assets](SDD.md#offline-and-release) | [T-SYS-001](TEST-PLAN.md#t-sys-001) — disconnected launch and all essential views and packs |
| SYS-002 | Save preferences | Preferences survive reload and relaunch | [Versioned local settings](SDD.md#preferences) | [T-SYS-002](TEST-PLAN.md#t-sys-002) — reload, relaunch, migration, and downgrade preservation |
| SYS-003 | Restore defaults | One action safely resets settings | [Defaults and persistence](SDD.md#preferences) | [T-SYS-003](TEST-PLAN.md#t-sys-003) — single-action reset and unaffected offline assets |
| SYS-004 | Home-screen installation | Safari Add to Home Screen launches intended app | [Web app manifest and release path](SDD.md#offline-and-release) | [T-SYS-004](TEST-PLAN.md#t-sys-004) — install and standalone scope on the target iPad |
| SYS-005 | Display version | About shows actual packaged release | [About](SDD.md#interface-and-identity), [packaged version](SDD.md#offline-and-release) | [T-SYS-005](TEST-PLAN.md#t-sys-005) — comparison against release version across offline use and update |
| SYS-006 | No personal data collection | No tracking, analytics or personal-data export | [Application boundary](SDD.md#architecture), [local settings](SDD.md#preferences) | [T-SYS-006](TEST-PLAN.md#t-sys-006) — network, source, assets, and storage audit |

## Cross-cutting SRS and policy checks

| Baseline provision | Proposed design | Planned verification evidence |
| --- | --- | --- |
| [SRS localization policy](SRS.md#foundational-localization-policy) and [language policy](LANGUAGE-POLICY.md) | [Localization and independent fields](SDD.md#localization), [preferences](SDD.md#preferences) | [T-FND-001](TEST-PLAN.md#t-fnd-001) — independent language, direction, numerals, calendar, time zone, and first weekday |
| [SRS identity](SRS.md#foundational-identity), [identity policy](IDENTITY.md), and [MIT License](../LICENSE) | [About and identity](SDD.md#interface-and-identity) | [T-FND-002](TEST-PLAN.md#t-fnd-002) — attribution, flag geometry, placement and colors, contributor distinction, MIT notice |
| [SRS constraints](SRS.md#implementation-constraints-and-tests) — accessibility | [Interface accessibility](SDD.md#interface-and-identity) | [T-FND-003](TEST-PLAN.md#t-fnd-003) — automated checks, keyboard and VoiceOver evidence |
| [SRS constraints](SRS.md#implementation-constraints-and-tests) — versioned service worker under GitHub Pages `/eClock/` | [Cache and update lifecycle](SDD.md#offline-and-release) | [T-FND-004](TEST-PLAN.md#t-fnd-004) — interrupted updates, multiple clients, and cache recovery |
| [SRS constraints](SRS.md#implementation-constraints-and-tests) — 72-hour foreground reliability | [Time source](SDD.md#clock-and-calendar), [offline release](SDD.md#offline-and-release) | [T-FND-005](TEST-PLAN.md#t-fnd-005) — continuous target-hardware run with recorded checkpoints |
