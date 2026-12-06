# eClock

eClock تطبيق مفتوح المصدر لأجهزة iPad يحوّل الجهاز إلى ساعة مكتبية أو حائطية تعرض الوقت والتقويم. يستلهم بساطة وظائف ساعة Seiko DL212B. العربية هي اللغة الأساسية والافتراضية، وتُضمّن موارد التطبيق ليعمل دون اتصال بعد التثبيت.

## حالة المشروع

يستهدف الإصدار **App Store لأجهزة iPad بنظام iPadOS 17 أو أحدث**. تتضمن خطة القبول جهاز iPad Pro قديمًا يعمل بنظام iPadOS 17.7.11. أكّد المالك رفع `0.5.0 (2)` إلى TestFlight، وأفاد بنجاح استخدام `0.5.0 (5)` على iPad وعمل المنبّه في البناء السادس. البناء `0.5.0 (7)` هو مرشح الاختبار الحالي. ما زال قبوله على الأجهزة الفعلية والإصدار العام في App Store قيد الانتظار. [خطة إصدار App Store](docs/APP-STORE-RELEASE.md) · [خطة الاختبار](docs/TEST-PLAN.md)

عاين تاريخ أي يوم ومواقيت الصلاة فيه بحسب المدينة المختارة، أو اختر التاريخ من مؤشر ديرة الدرور بسحبه من طرفه خارج محيط الدائرة. تبقى الساعة والأذان مرتبطين بالوقت الفعلي. تتاح السمات والخطوط للتخصيص، ولكل اختيار خط بديل مضمّن يعمل دون اتصال. تبقى لغة العرض والأرقام والتقويم والمنطقة الزمنية وأول أيام الأسبوع خيارات مستقلة. يحفظ التطبيق التفضيلات وتسجيلات الأذان التي يضيفها المستخدم محليًا، ويستخدم الموقع بعد الإذن لحساب مواقيت الصلاة وبداية سهيل على الجهاز. [المتطلبات المعتمدة](docs/SRS.md) · [سياسة الخصوصية](docs/PRIVACY.md)

من زر **المنبّهات** أسفل التاريخ في الساعة، يمكنك إضافة ما يصل إلى أربعة منبّهات يومية. سمِّ كل منبّه واضبط وقته ونغمته وفعّله بصورة مستقلة. يبدأ المنبّه الجديد متوقّفًا عند 07:00 حسب المنطقة الزمنية للساعة. تتاح ست نغمات مضمّنة للمعاينة دون اتصال. إذا حان أكثر من منبّه في الدقيقة نفسها والتطبيق في المقدّمة، ترنّ بالتتابع حسب ترتيبها في القائمة. ينهي زر الإيقاف المنبّه الحالي وينتقل إلى التالي، وينتهي رنين كل منبّه تلقائيًا خلال نحو دقيقة. خارج التطبيق، يتولّى iPadOS تسليم الإشعارات وأصواتها بعد الإذن وبحسب إعدادات الإشعارات والتركيز. [مصادر النغمات](app/assets/audio/alarms/SOURCES.md)

فعّل **حافظة الشاشة بالصور** من **الإعدادات ← العرض** للتبديل بين لوحة الساعة وصورة بملء الشاشة كل عشر دقائق. تعرض الحافظة الوقت الفعلي فوق صورة من أربعة مشاهد مضمّنة دون اتصال. المس الصورة أو اضغط Escape للعودة إلى الساعة. تتوقف الحافظة أثناء استخدام الإعدادات أو ديرة الدرور أو لوحة المنبّهات، وعند رنين منبّه أو تشغيل الأذان أو مغادرة التطبيق المقدّمة. [مصادر الصور](app/assets/screensaver/SOURCES.md)

لتشغيل الأذان، اختر مدينة أو اسمح للتطبيق باستخدام موقعك، ثم فعّل «تشغيل الأذان» من إعدادات أوقات الصلاة. في تطبيق iPad المثبّت، يسري الخيار المحفوظ عند إعادة الفتح ويُشغّل التطبيق التسجيل الكامل عند حلول وقت الصلاة ما دام ظاهرًا في المقدّمة. يمكنك معاينة التسجيل المعتاد أو تسجيل الفجر بحسب ما يتوفّر للاختيار. إذا لم تسمع المعاينة، افحص مستوى صوت الوسائط وجهاز الإخراج، مثل سماعة Bluetooth. [اختبار الأذان على iPad](docs/TEST-PLAN.md#t-cal-016)

### استخدام iPad كشاشة مخصّصة

- **إبقاء الشاشة مستيقظة** يطلب eClock تلقائيًا من iPadOS منع القفل بسبب الخمول أثناء عرض نافذة التطبيق في المقدّمة. يحرّر الطلب عندما تغادر آخر نافذة المقدّمة. يتحكّم النظام في القفل اليدوي وسياسات الطاقة. [مؤقّت الخمول في iPadOS](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [دعم Apple للمطوّرين](https://developer.apple.com/forums/thread/815962)
- **التركيز** من إعدادات iPadOS، اختر وضع تركيز وأضف جدولة من نوع «التطبيق» لتشغيله عند فتح eClock. اضبط الإشعارات المسموح بها من إعدادات ذلك الوضع. [دليل Apple للتركيز](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **الوصول الموجّه** لحصر استخدام iPad في eClock أثناء الجلسة، فعّل «الوصول الموجّه» من «تسهيلات الاستخدام» في إعدادات iPadOS واضبط له رمز دخول. افتح eClock واضغط ثلاث مرات على الزر العلوي أو زر الشاشة الرئيسية لبدء الجلسة. يعرض «الإعدادات ← العرض ← الوصول الموجّه» حالتها. على iPadOS 17، أنهِ الجلسة بالضغط ثلاث مرات وإدخال رمز الوصول الموجّه، أو بالضغط مرتين واستخدام Face ID أو Touch ID إذا فعّلته في إعدادات الوصول الموجّه. في إعدادات الوصول الموجّه أيضًا، اختر «مطلقًا» من «القفل التلقائي للشاشة» إن توفر لإبقاء العرض ظاهرًا خلال الجلسة. [دليل Apple للوصول الموجّه على iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)
- **قفل الجهاز وعزل التطبيق** اضبط أيضًا رمز دخول iPad لحماية الجهاز عند قفله. يعزل iPadOS ملفات التطبيقات ويدير فتح الجهاز وإنهاء جلسة الوصول الموجّه. يعرض eClock حالة الجلسة ويترك التحقق من رمز الدخول أو الهوية الحيوية للنظام. [ضبط رمز دخول iPad](https://support.apple.com/guide/ipad/set-a-passcode-ipad997daf9f/17.0/ipados/17.0) · [عزل التطبيقات في iPadOS](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1)

يمكنك تفعيل تذكير اختياري على شاشة الساعة من **الإعدادات ← العرض ← الوصول الموجّه** في تطبيق iPad. يظهر التذكير ما لم يؤكّد iPadOS وجود جلسة فعّالة، ويفتح إرشادات الإعداد عند لمسه. تبدأ الجلسة من iPadOS.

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

The planned distribution is the App Store for **iPadOS 17 and later**, with a legacy iPad Pro on iPadOS 17.7.11 in the acceptance matrix. The owner confirmed the TestFlight upload of `0.5.0 (2)` and reported successful use of `0.5.0 (5)` and working alarm playback in build 6 on an iPad. Build `0.5.0 (7)` is the current candidate. Full hardware acceptance for this build and public App Store release are pending. [App Store release plan](docs/APP-STORE-RELEASE.md) · [Test plan](docs/TEST-PLAN.md)

Tap a calendar day to preview its date and the selected city's prayer schedule while the clock and adhan continue to follow live time. Drag the Dirat Al-Duror pointer from its tip outside the rim to select a date shown in the configured calendars. Themes and typefaces are customizable, and each typeface choice has its own offline fallback. Language, digits, calendar, time zone, and the first day of the week are independent choices. The app stores preferences and imported adhan audio locally. With permission, it uses device location to calculate prayer times and the start of Suhail on the device. [Requirements](docs/SRS.md) · [Privacy policy](docs/PRIVACY.md)

Select **Alarms** below the clock date to add up to four daily alarms. Name, schedule, and enable each alarm independently. A new alarm starts off at 07:00 in the clock's selected time zone. Choose and preview any of six bundled tones offline. If multiple alarms are due in the same minute while eClock is open, they ring in saved order. Stop ends the current alarm and advances the queue, and each alarm ends automatically after about a minute. Outside eClock, iPadOS delivers notifications and their sounds with permission and according to notification and Focus settings. [Tone sources](app/assets/audio/alarms/SOURCES.md)

Turn on **Photo screensaver** in **Settings → Display** to alternate between the clock dashboard and a full-screen photo every ten minutes. The current time stays visible on top of one of four bundled photos. Tap the photo or press Escape to return to the clock. The screensaver pauses while Settings, Dirat Al-Duror, or the alarm editor is open, during an alarm or adhan, and when the app leaves the foreground. [Photo credits](app/assets/screensaver/SOURCES.md)

Select a city or allow location access, then enable adhan in Prayer times settings. The installed iPad app uses the saved choice after reopening and plays the full recording at prayer time while eClock is in the foreground. Preview the regular or Fajr recording when available for the selected source. If the preview is inaudible, check the media volume and the audio output, such as a Bluetooth speaker. [Adhan tests on iPad](docs/TEST-PLAN.md#t-cal-016)

### Use iPad as a dedicated display

- **Keep screen awake** is automatic while an eClock window is in the foreground. The app releases the idle-timer hold when its last window leaves the foreground. iPadOS retains control over manual locking and power policy. [UIKit idle timer](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [Apple Developer Technical Support](https://developer.apple.com/forums/thread/815962)
- **Focus** can turn on when you open eClock. In iPadOS Settings, select a Focus, add an App schedule for eClock, and choose the notifications that Focus allows. [Apple Focus guide](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **Guided Access** restricts iPad to eClock during a session. Enable it under Accessibility in iPadOS Settings and set a Guided Access passcode. Open eClock and triple-click the top or Home button to start. Review the session status in Settings → Display → Guided Access. On iPadOS 17, end the session by triple-clicking and entering the Guided Access passcode, or double-clicking to use Face ID or Touch ID if configured for Guided Access. For a continuously visible session, choose Never under Display Auto-Lock in the iPadOS Guided Access settings if available. [Apple Guided Access guide for iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)
- **Device lock and app isolation** Set an iPad passcode to protect the locked device. iPadOS isolates app files and handles device unlocking and Guided Access exit. eClock displays the session status and leaves passcode and biometric authentication to the operating system. [Set an iPad passcode](https://support.apple.com/guide/ipad/set-a-passcode-ipad997daf9f/17.0/ipados/17.0) · [iPadOS app sandboxing](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1)

In the iPad app, you can turn on a clock reminder in **Settings → Display → Guided Access**. The reminder appears whenever iPadOS has yet to confirm an active session. Tap it for setup instructions. Start the session through iPadOS.

Eisa Rashid ALSHAMSI founded eClock in the United Arab Emirates in 2026. The software uses the MIT License. See the project documents for contributor recognition, and use GitHub Issues for support and public bug reports. [Authors](AUTHORS.md) · [MIT License](LICENSE) · [Support](https://github.com/eisaShamsi/eClock/issues)

Bundled adhan recordings have their own licenses. [Recording credits and licenses](app/assets/audio/credits.html)
