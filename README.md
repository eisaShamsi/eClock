# eClock

eClock تطبيق مفتوح المصدر لأجهزة iPad يحوّل الجهاز إلى ساعة مكتبية أو حائطية تعرض الوقت والتقويم. يستلهم بساطة وظائف ساعة Seiko DL212B. العربية هي اللغة الأساسية والافتراضية، وتُضمّن موارد التطبيق ليعمل دون اتصال بعد التثبيت.

## حالة المشروع

يستهدف الإصدار **App Store لأجهزة iPad بنظام iPadOS 17 أو أحدث**. تتضمن خطة القبول جهاز iPad Pro قديمًا يعمل بنظام iPadOS 17.7.11. أكّد المالك رفع `0.5.0 (2)` إلى TestFlight، وأفاد بنجاح استخدام `0.5.0 (5)` على iPad. البناء `0.5.0 (6)` مرشح الاختبار التالي. ما زال القبول الكامل لهذا البناء والإصدار العام في App Store قيد الانتظار. [خطة إصدار App Store](docs/APP-STORE-RELEASE.md) · [خطة الاختبار](docs/TEST-PLAN.md)

عاين تاريخ أي يوم ومواقيت الصلاة فيه بحسب المدينة المختارة، أو اختر التاريخ من مؤشر ديرة الدرور بسحبه من طرفه خارج محيط الدائرة. تبقى الساعة والأذان مرتبطين بالوقت الفعلي. تتاح السمات والخطوط للتخصيص، ولكل اختيار خط بديل مضمّن يعمل دون اتصال. تبقى لغة العرض والأرقام والتقويم والمنطقة الزمنية وأول أيام الأسبوع خيارات مستقلة. يحفظ التطبيق التفضيلات وتسجيلات الأذان التي يضيفها المستخدم محليًا، ويستخدم الموقع بعد الإذن لحساب مواقيت الصلاة وبداية سهيل على الجهاز. [المتطلبات المعتمدة](docs/SRS.md) · [سياسة الخصوصية](docs/PRIVACY.md)

يضيف البناء السادس **الإعدادات ← المنبّه**. المنبّه اليومي متوقف افتراضيًا، ووقته الأولي 07:00 حسب المنطقة الزمنية المختارة للساعة. اختر إحدى النغمات الثلاث المضمّنة وعاينها دون اتصال. يظهر زر لإيقاف الرنين في المقدّمة، وينتهي الرنين تلقائيًا خلال نحو دقيقة. خارج التطبيق، يتولّى iPadOS تسليم الإشعار وصوته بعد الإذن وبحسب إعدادات الإشعارات والتركيز. [مصادر النغمات](app/assets/audio/alarms/SOURCES.md)

### استخدام iPad كشاشة مخصّصة

- **إبقاء الشاشة مستيقظة** يطلب eClock تلقائيًا من iPadOS منع القفل بسبب الخمول أثناء عرض نافذة التطبيق في المقدّمة. يحرّر الطلب عندما تغادر آخر نافذة المقدّمة. يتحكّم النظام في القفل اليدوي وسياسات الطاقة. [مؤقّت الخمول في iPadOS](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [دعم Apple للمطوّرين](https://developer.apple.com/forums/thread/815962)
- **التركيز** من إعدادات iPadOS، اختر وضع تركيز وأضف جدولة من نوع «التطبيق» لتشغيله عند فتح eClock. اضبط الإشعارات المسموح بها من إعدادات ذلك الوضع. [دليل Apple للتركيز](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **الوصول الموجّه** من «تسهيلات الاستخدام» في إعدادات iPadOS، فعّل «الوصول الموجّه» واضبط رمز دخوله. من قائمة «الوصول الموجّه» نفسها اختر «القفل التلقائي للشاشة»، ثم «مطلقًا» إن ظهر الخيار لإبقاء الشاشة ظاهرةً طوال الجلسة. افتح eClock واضغط ثلاث مرات على الزر العلوي أو زر الشاشة الرئيسية لبدء الجلسة. على iPadOS 17، أنهِ الجلسة بالضغط ثلاث مرات وإدخال رمز الوصول الموجّه، أو بالضغط مرتين واستخدام Face ID أو Touch ID إذا فعّلت أحدهما. [دليل Apple للوصول الموجّه على iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)

## وثائق المشروع

| الوثيقة | المحتوى |
| --- | --- |
| [مراجعة التأسيس](docs/FOUNDATION-REVIEW.md) | حالة المستودع والمخاطر والقرارات المفتوحة |
| [تصميم البرنامج](docs/SDD.md) | البنية المقترحة ودعم اللغات والأصول المتاحة دون اتصال |
| [مصفوفة تتبّع المتطلبات](docs/REQUIREMENTS-TRACEABILITY.md) | ربط متطلبات SRS بالتصميم والتحقق المخطط |
| [خطة الاختبار](docs/TEST-PLAN.md) | الاختبارات الآلية والقبول على الجهاز المستهدف |
| [خارطة الطريق](docs/ROADMAP.md) | مراحل التطوير والتحقق والإصدار |
| [سياسة اللغة](docs/LANGUAGE-POLICY.md) | شروط مراجعة اللغات وإعلان دعمها |
| [تعليمات المستودع](AGENTS.md) | القيود الهندسية المعتمدة |

تتضمن وثائق المستودع إرشادات للمساهمة والإبلاغ الأمني وسجلًا للتغييرات. للاستفسارات والمشكلات العامة استخدم GitHub Issues. [الدعم](https://github.com/eisaShamsi/eClock/issues) · [المساهمة](CONTRIBUTING.md) · [الأمان](SECURITY.md) · [سجل التغييرات](CHANGELOG.md)

## الهوية والترخيص

- **المؤسس والمطوّر الأصلي** عيسى بن راشد الحصان الشامسي (Eisa Rashid ALSHAMSI)
- **بلد المنشأ والتطوير** دولة الإمارات العربية المتحدة
- **سنة التأسيس** 2026

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

يُذكر المساهمون بصورة مستقلة عن نسبة التأسيس. يخضع استخدام البرنامج وإعادة توزيعه لشروط ترخيص MIT. [المؤلفون](AUTHORS.md) · [الهوية الرسمية](docs/IDENTITY.md) · [ترخيص MIT](LICENSE)

تخضع تسجيلات الأذان المضمّنة لتراخيصها الخاصة. [المصادر والتراخيص](app/assets/audio/credits.html)

## English

eClock is an open-source iPad clock and calendar that gives older and current iPads a second use as a bedside or wall clock. Inspired by the functional simplicity of the Seiko DL212B, it defaults to Arabic and bundles the resources it needs to run offline after installation.

The planned distribution is the App Store for **iPadOS 17 and later**, with a legacy iPad Pro on iPadOS 17.7.11 in the acceptance matrix. The owner confirmed the TestFlight upload of `0.5.0 (2)` and reported successful use of `0.5.0 (5)` on a physical iPad. Build `0.5.0 (6)` is the next candidate. Full hardware acceptance for this build and public App Store release are pending. [App Store release plan](docs/APP-STORE-RELEASE.md) · [Test plan](docs/TEST-PLAN.md)

Tap a calendar day to preview its date and the selected city's prayer schedule while the clock and adhan continue to follow live time. Drag the Dirat Al-Duror pointer from its tip outside the rim to select a date shown in the configured calendars. Themes and typefaces are customizable, and each typeface choice has its own offline fallback. Language, digits, calendar, time zone, and the first day of the week are independent choices. The app stores preferences and imported adhan audio locally. With permission, it uses device location to calculate prayer times and the start of Suhail on the device. [Requirements](docs/SRS.md) · [Privacy policy](docs/PRIVACY.md)

Build 6 adds **Settings → Alarm**. The daily alarm starts off and defaults to 07:00 in the clock's selected time zone. Choose or preview one of three bundled tones offline. The foreground alarm offers Stop and ends after about a minute. Outside eClock, iPadOS delivers the notification and sound with permission and according to notification and Focus settings. [Tone sources](app/assets/audio/alarms/SOURCES.md)

### Use iPad as a dedicated display

- **Keep screen awake** is automatic while an eClock window is in the foreground. The app releases the idle-timer hold when its last window leaves the foreground. iPadOS retains control over manual locking and power policy. [UIKit idle timer](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [Apple Developer Technical Support](https://developer.apple.com/forums/thread/815962)
- **Focus** can turn on when you open eClock. In iPadOS Settings, select a Focus, add an App schedule for eClock, and choose the notifications that Focus allows. [Apple Focus guide](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **Guided Access** can restrict iPad to eClock. Enable it in iPadOS Settings under Accessibility and set a Guided Access passcode. In the same Guided Access menu, tap Display Auto-Lock and choose Never if available for a continuously visible session. Open eClock and triple-click the top or Home button to start. On iPadOS 17, end the session by triple-clicking and entering the Guided Access passcode, or double-clicking if you set up Face ID or Touch ID for Guided Access. [Apple Guided Access guide for iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)

Eisa Rashid ALSHAMSI founded eClock in the United Arab Emirates in 2026. The software uses the MIT License. See the project documents for contributor recognition, and use GitHub Issues for support and public bug reports. [Authors](AUTHORS.md) · [MIT License](LICENSE) · [Support](https://github.com/eisaShamsi/eClock/issues)

Bundled adhan recordings have their own licenses. [Recording credits and licenses](app/assets/audio/credits.html)
