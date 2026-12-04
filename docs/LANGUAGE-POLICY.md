# eClock — Language Policy

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

Arabic is the primary and default language. Use UTF-8, BCP 47 locale identifiers, Unicode bidirectional isolation, CSS logical properties, and locale-aware formatting. The architecture accommodates RTL scripts (including Persian, Urdu, and Hebrew), Latin, Cyrillic, CJK, and other writing systems. Keep the language, numbering, calendar, time zone, and first weekday independently configurable.

The development catalog includes 36 bundled language packs. The roster retains all six United Nations official languages and adds widely used languages from a range of scripts and regions. The Chinese interface uses Simplified Chinese, and the Punjabi interface uses Gurmukhi. Release support requires native-speaker review, correct rendering in the applicable script and direction, and verification on the target iPad. [United Nations official languages](https://www.un.org/en/our-work/official-languages) · [Locale registry](../app/js/i18n/locales.js)

| Direction | Locale tags |
| --- | --- |
| RTL | `ar-AE`, `fa-IR`, `he-IL`, `ur-PK` |
| LTR | `am-ET`, `az-AZ`, `bn-BD`, `cs-CZ`, `de-DE`, `el-GR`, `en-US`, `es-ES`, `fil-PH`, `fr-FR`, `hi-IN`, `hu-HU`, `id-ID`, `it-IT`, `ja-JP`, `ko-KR`, `ms-MY`, `my-MM`, `nl-NL`, `pa-Guru-IN`, `pl-PL`, `pt-BR`, `ro-RO`, `ru-RU`, `sv-SE`, `sw-KE`, `ta-IN`, `th-TH`, `tr-TR`, `uk-UA`, `vi-VN`, `zh-CN` |

Choosing a language changes interface text and formatting. Automatic numerals select native digits for Arabic, Persian, Bengali, and Burmese across browsers. The other packs use the locale's default digits. An explicit Western or Arabic-Indic choice remains in place when the language changes. The calendar, time zone, first weekday, and hour format retain their own values. Initial defaults for these settings are Gregorian, device time, Saturday, and the 24-hour clock. Use Arabic when a saved locale is unavailable.

Bundle every released translation pack with the iPad application and verify language switching on a disconnected first launch. The browser harness caches its own copy for regression tests. Record translation and device verification before advertising release support. [Localization test plan](TEST-PLAN.md#t-ui-001)
