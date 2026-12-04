# Changelog

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

## Unreleased

### Added

- Optional automatic dimming in the iPad app based on current screen brightness, with room-light response when iPad Auto-Brightness is enabled.
- An iPad-only Xcode project targeting iPadOS 17 and later, with the clock, calendars, audio and local data packaged for a first launch offline.
- An About screen with the packaged version, UAE flag and founding attribution, plus an in-app privacy policy and restore defaults.
- Saved adhan recording choice, with offline recordings from the Grand Mosque in Makkah and the Prophet’s Mosque in Madinah, and device-local audio files for Al-Azhar and Al-Aqsa. Missing Fajr tracks use the bundled dawn call when a regular recording is available.
- A stop button during adhan playback. It ends the current call and leaves later calls enabled.
- Prayer-tile highlighting and optional offline adhan with a distinct Fajr recording.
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
- Balanced, clock-first, and calendar-first layouts, with light, dark, and amber themes and four text sizes. Display preferences are saved locally.
- Six typeface options including device-provided Dubai and Calibri, with bundled Noto typefaces and fallback.
- Gregorian and calculated Hijri month views, with selected-zone Today, month and year navigation, and a saved first-weekday preference. The Hijri view uses the al-Tawfiqāt al-Ilhāmiyyah method from Hijri Calendar.
- Arabic-first clock display with device time, 12/24-hour format, optional seconds, selectable time zones, and locally saved clock preferences including numeral style.
- Foundation review with the repository assessment, technical risks, and open decisions.
- Proposed software design, requirements traceability matrix, and test plan for the 23 approved V1.0 requirements.
- Contribution and security policies.

### Changed

- Fixed app header and centered, full-screen clock and calendar across all three iPad layouts, including optional week numbers, prayer times in one row, and the Dirat Al-Duror launcher.
- Full-screen Dirat Al-Duror with its wheel, date navigation, and location controls visible in portrait and landscape.
- Prayer times use the clock's 12/24-hour format and are centered in their tiles.
- The time-zone picker groups the bundled IANA geographic catalog by region. The calendar shades the last two weekdays according to the selected start day.
- The 24-hour clock shows four compact digits and smaller optional seconds. Day numbers in both calendar grids are bold.
- Expanded the README with project status, documentation links, and founding identity.
- Documented milestone outcomes and verification gates in the roadmap.
- Added bilingual founding attribution to the language policy and roadmap.

## Founding attribution

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.
