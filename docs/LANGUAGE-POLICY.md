# eClock — Language Policy

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

Arabic is the primary and default language. Use UTF-8, BCP 47 locale identifiers, Unicode bidirectional isolation, CSS logical properties, and locale-aware formatting. The architecture accommodates RTL scripts (including Persian, Urdu, and Hebrew), Latin, Cyrillic, CJK, and other writing systems. Keep the language, numbering, calendar, time zone, and first weekday independently configurable.

The initial development catalog covers the six United Nations official languages. The Chinese interface uses Simplified Chinese. All six packs are included in the application source. Release support requires native-speaker review, correct rendering in the applicable script and direction, and verification on the target iPad. Additional languages follow the same checks. [United Nations official languages](https://www.un.org/en/our-work/official-languages)

| Language | BCP 47 tag | Default direction | Automatic numerals |
| --- | --- | --- | --- |
| العربية | `ar-AE` | RTL | Arabic-Indic (`arab`) |
| English | `en-US` | LTR | Western (`latn`) |
| Français | `fr-FR` | LTR | Western (`latn`) |
| Español | `es-ES` | LTR | Western (`latn`) |
| Русский | `ru-RU` | LTR | Western (`latn`) |
| 简体中文 | `zh-CN` | LTR | Western (`latn`) |

Choosing a language changes interface text and formatting. An explicit numeral choice remains in place when the language changes. The calendar, time zone, first weekday, and hour format retain their own values. Initial defaults for these settings are Gregorian, device time, Saturday, and the 24-hour clock. Use Arabic when a saved locale is unavailable.

Bundle translation packs with the application. Cache every released pack with the shell when offline installation is implemented, and verify language switching with the network disconnected. Record translation and device verification in the [test plan](TEST-PLAN.md#t-ui-001) before advertising release support.
