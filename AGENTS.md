# eClock — Codex Instructions

## Purpose
Build eClock as an Arabic-first, globally multilingual, offline-first open-source clock and calendar for iPadOS 17 and later. Distribute the iPad app through the App Store. Bundle the WebKit clock and calendar locally in the native app. Keep the legacy iPad Pro running iPadOS 17.7.11 in the hardware acceptance matrix.

## Foundational identity
طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

Keep the UAE national flag centered in the About screen, with the official 2:1 aspect ratio and correct orientation across RTL and LTR.

## Approved v1 functional baseline
- CLK-001: 12/24h formats; CLK-002: optional digital seconds and an always-visible analog seconds hand; CLK-003: selectable time zone; CLK-004: use device system time; CLK-005: up to four named alarms with once, daily, or selected-weekday schedules in the live clock time zone, six offline tones, foreground queueing, and permission-based iPad notifications.
- CAL-001: full Gregorian month; CAL-002: documented calculated Hijri calendar; CAL-003: highlight today; CAL-004: navigate months and years; CAL-005: return to today; CAL-006: first weekday selection; CAL-018: temporary civil-date preview, independent of live time and adhan; CAL-019: saved, default-off next-prayer countdown using the live schedule and independent of timetable visibility.
- UI-001: Arabic-first, multilingual RTL/LTR; UI-002: one balanced responsive layout; UI-003: light/dark/amber themes; UI-004: Arabic-Indic/Western numerals; UI-005: font scaling; UI-006: landscape; UI-007: portrait; UI-010: opt-in offline ten-second photo screensaver after ten minutes of eligible clock display with live time; UI-012: saved, default-off lunar phase and local sunrise and sunset in both clock styles.
- SYS-001: offline after initial install; SYS-002: persistent settings; SYS-003: restore defaults; SYS-004: App Store installation and Home Screen launch following the owner's distribution decision; SYS-005: version display; SYS-006: no personal data collection; SYS-007: unconditional native foreground keep-awake, independent of web runtime and settings.

## Internationalization
Use UTF-8, BCP 47 locale tags, RTL/LTR bidirectional isolation, CSS logical properties and Intl-based date/number formatting where validated. Plan for Arabic, other RTL scripts, Latin, Cyrillic, CJK and further scripts. Keep locale, numerals, calendar, zone and first weekday independent. Do not claim a translation is supported until reviewed.

## Development principles
- Preserve the official founder identity while respecting the MIT license and contributors.
- Prefer modular HTML/CSS/JavaScript with minimal dependencies.
- Keep essential resources available offline and avoid unnecessary third-party requests or tracking.
- Use time-zone-aware calendar-day logic and test DST boundaries.
- Explicitly document Hijri algorithm and observational differences.
- Test on real iPadOS 17.7.11 before asserting compatibility.
- Do not implement extra features without owner approval.
- Work in reviewable changes and maintain documentation, test coverage and requirements traceability.
- Keep Guided Access session control and authentication in iPadOS. The native app may show system status and an opt-in setup reminder.
- Keep optional eClock control protection limited to the app's controls. Use iPadOS device-owner authentication, preserve the clock and Stop actions, and relock on backgrounding or document reload. iPadOS controls the Home gesture and app switching.
- Prevent double-tap zoom on native iPad reading and control surfaces while preserving pinch zoom.
- Never claim a feature is complete without test evidence.
