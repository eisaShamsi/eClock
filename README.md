# eClock

eClock تطبيق مفتوح المصدر لأجهزة iPad يحوّل الجهاز إلى ساعة مكتبية أو حائطية تعرض الوقت والتقويم. يستلهم بساطة وظائف ساعة Seiko DL212B. العربية هي اللغة الأساسية والافتراضية، وتُضمّن موارد التطبيق ليعمل دون اتصال بعد التثبيت.

## حالة المشروع

يستهدف الإصدار **App Store لأجهزة iPad بنظام iPadOS 17 أو أحدث**. تتضمن خطة القبول جهاز iPad Pro قديمًا يعمل بنظام iPadOS 17.7.11. البناء `1.0.0 (20)` مسودة Version 1.0، والبناءان `1.1.0 (21)` و`1.2.0 (22)` مرشحا تطوير قيد المراجعة. يتطلب النشر التوقيع والقبول على iPad فعلي. [خطة إصدار App Store](docs/APP-STORE-RELEASE.md) · [خطة الاختبار](docs/TEST-PLAN.md)

يستخدم هذا البناء المراجعة `a35b13f` من Hijri Calendar. اعتمدنا دورة التقويم الهجري الحسابي المحدّثة ونموذج حساب مواقيت الصلاة، وراجعنا بيانات ديرة الدرور ومعادلة سهيل مقابل المصدر المحدّث. تعمل الحسابات على الجهاز دون اتصال. [حالة مصدر الحساب](docs/APP-STORE-RELEASE.md#release-status)

من **الإعدادات ← العرض**، اختر الساعة الرقمية أو التناظرية. تبدأ التناظرية بوجه **كلاسيكي**، ويمكن تبديله إلى **عدّاد** أو **محطة القطار**. يتقدّم عقرب الثواني دائمًا خطوة كل ثانية، ويمكن تفعيل صوت حركته. يظل إظهار الثواني في الساعة الرقمية خيارًا مستقلًا. يعرض iPad الساعة أعلى التقويم في الوضع العمودي. [تصميم أوجه الساعة](docs/SDD.md#analog-clock)

في مرشح **Version 1.2**، افتح **الإعدادات ← أوقات الصلاة ← ضبط مواقيت الصلاة** لمعرفة طريقة الحساب وتقديم موعد كل صلاة أو تأخيره حتى ٣٠ دقيقة. ومن محرّر المنبّه اختر **حسب صلاة** وحدّد موعدًا مثل ٢٠ دقيقة قبل الفجر. يعيد التطبيق حسابه حسب الصلاة المعدّلة والموقع المختار. بعد الإذن، يجهّز iPadOS حتى ثلاثة مواعيد قادمة لكل منبّه مرتبط بصلاة، ويحدّثها eClock أثناء تشغيله. [اختبار ضبط المواقيت](docs/TEST-PLAN.md#t-cal-020) · [اختبار المنبّه](docs/TEST-PLAN.md#t-clk-006)

في مرشح **Version 1.1**، اختر إعدادًا جاهزًا من **الإعدادات ← العرض** واضغط **تطبيق الإعداد**. يعرض خيار **ساعة حائط** الوجه التناظري الكلاسيكي، ويعرض خيار **ساعة جانبية** ساعة رقمية داكنة دون ثوانٍ. يعرض خيار **ساعة وتقويم مع مواقيت الصلاة** الساعة الرقمية والتاريخ الميلادي والهجري وجدول الصلاة، حسب الموقع المختار. بعد التطبيق يمكنك تخصيص الإعدادات كلًّا على حدة. [اختبار الإعدادات الجاهزة](docs/TEST-PLAN.md#t-ui-013)

يمكنك أيضًا جدولة السمة الداكنة بساعات ثابتة حسب توقيت الساعة، أو من الغروب إلى الشروق حسب المدينة المختارة أو موقع الجهاز بعد الإذن. تبدأ الساعات الثابتة افتراضيًا عند ٢٢:٠٠ وتنتهي عند ٠٦:٠٠. يبدأ خيار الجدولة متوقفًا. خارج الجدول تتحكّم السمة الأساسية والتعتيم التلقائي في العرض. تُحسب أوقات الشمس على الجهاز دون اتصال. [اختبار الجدولة](docs/TEST-PLAN.md#t-ui-014)

فعّل **عرض القمر والشمس** من **الإعدادات ← العرض** لإظهار رسم القمر واسم الطور أسفل المنبّه في الساعة الرقمية أو أسفل مركز الميناء في الساعة التناظرية. يتكيّف حجم الرسم والاسم مع المساحة المتاحة. يبدأ الخيار متوقّفًا ويُحفظ اختيارك. اختر مدينة أو استخدم موقع الجهاز من **الإعدادات ← الموقع** لعرض وقتَي الشروق والغروب لليوم الجاري في المنطقة الزمنية للموقع. تستخدم مواقيت الصلاة الموقع نفسه. يبقى طور القمر متاحًا دون موقع، وتُحسب هذه المعلومات على الجهاز دون اتصال. [تصميم عرض القمر والشمس](docs/SDD.md#lunar-phase-and-local-solar-events)

عاين تاريخ أي يوم ومواقيت الصلاة فيه بحسب المدينة المختارة، أو اختر التاريخ من مؤشر ديرة الدرور بسحبه من طرفه خارج محيط الدائرة. تبقى الساعة والأذان مرتبطين بالوقت الفعلي. تتاح السمات والخطوط للتخصيص، ولكل اختيار خط بديل مضمّن يعمل دون اتصال. تبقى لغة العرض والأرقام والتقويم والمنطقة الزمنية وأول أيام الأسبوع خيارات مستقلة. يحفظ التطبيق التفضيلات وتسجيلات الأذان التي يضيفها المستخدم محليًا، ويستخدم الموقع بعد الإذن لحساب الشروق والغروب ومواقيت الصلاة وبداية سهيل وتوجيه وجه القمر على الجهاز. [المتطلبات المعتمدة](docs/SRS.md) · [سياسة الخصوصية](docs/PRIVACY.md)

يُعرض كلّ سطر من اسم اليوم والتواريخ أسفل الساعة بخط يتكيّف مع المساحة. تُضبط المنطقة الزمنية من **الإعدادات ← الساعة**.

تعرض لوحة الساعة مواعيد المنبّهات المفعّلة في قائمة تحت زر **المنبه**. يختفي الزر مع عنوان التطبيق والإعدادات بعد خمس ثوانٍ من الخمول، ويعود عند لمس الشاشة. تظل المواعيد المفعّلة ظاهرة. افتح محرّر المنبّهات لإدارة كل المنبّهات المحفوظة، حتى أربعة. اضبط اسم كل منبّه ووقته ونغمته، واختر تكراره مرة واحدة أو يوميًا أو في أيام محدّدة من الأسبوع. يبدأ المنبّه الجديد متوقّفًا عند 07:00 وبنمط يومي حسب المنطقة الزمنية للساعة. عند تفعيل منبّه لمرة واحدة، يُحفظ تاريخ أقرب موعد صالح ويُعاد حسابه عند تغيير وقته أو إعادة تفعيله. يتوقف تفعيله بعد إيقاف الرنين أو انتهائه تلقائيًا أو فوات الموعد. تتاح ست نغمات مضمّنة للمعاينة دون اتصال. ترنّ منبّهات الدقيقة الواحدة بالتتابع حسب ترتيبها، وينهي زر الإيقاف الرنين الحالي وينتقل إلى التالي. خارج التطبيق، يتولّى iPadOS تسليم الإشعارات وأصواتها بعد الإذن وبحسب إعدادات الإشعارات والتركيز. [مصادر النغمات](app/assets/audio/alarms/SOURCES.md)

فعّل **حافظة الشاشة بالصور** من **الإعدادات ← العرض** لعرض صورة بملء الشاشة مدة عشر ثوانٍ بعد كل عشر دقائق من عرض الساعة، ثم العودة إليها تلقائيًا. تعرض الحافظة الوقت الفعلي فوق صورة من أربعة مشاهد مضمّنة دون اتصال. المس الصورة أو اضغط Escape للعودة إلى الساعة. تتوقف الحافظة أثناء استخدام الإعدادات أو ديرة الدرور أو لوحة المنبّهات، وعند رنين منبّه أو تشغيل الأذان أو مغادرة التطبيق المقدّمة. [مصادر الصور](app/assets/screensaver/SOURCES.md)

فعّل **إظهار الوقت المتبقي للصلاة القادمة** من **الإعدادات ← أوقات الصلاة** لعرض اسم الصلاة والمدة المتبقية لها في لوحة الساعة، مثل «تحين صلاة المغرب بعد ٠١:٢٧». يبدأ الخيار متوقّفًا، ويمكن تفعيله سواء ظهر جدول مواقيت الصلاة أم كان مخفيًا. يستخدم العدّ التنازلي موقع الصلاة المختار والوقت الفعلي. [تصميم العدّ التنازلي](docs/SDD.md#next-prayer-countdown)

لتشغيل الأذان، اختر مدينة أو اسمح للتطبيق باستخدام موقعك، ثم فعّل «تشغيل الأذان» من إعدادات أوقات الصلاة. في تطبيق iPad المثبّت، يتولّى التطبيق الأصلي تشغيل الأذان وفق الخيار المحفوظ عند حلول وقت الصلاة ما دام التطبيق في المقدّمة. يتوقّف الأذان عند مغادرة المقدّمة وتُتجاوز الصلوات التي فات موعدها. تبقى التسجيلات التي تضيفها محليًا وتعمل في المقدّمة. يمكنك معاينة التسجيل المعتاد أو تسجيل الفجر بحسب ما يتوفّر للاختيار. إذا لم تسمع المعاينة، افحص مستوى صوت الوسائط وجهاز الإخراج، مثل سماعة Bluetooth. [اختبار الأذان على iPad](docs/TEST-PLAN.md#t-cal-016) · [مصادر التسجيلات وتراخيصها](app/assets/audio/credits.html)

تتوفر ثلاثة أصوات للأذان دون اتصال. الاختيار الافتراضي **مشاري راشد العفاسي**، ويتوفر بصوته التسجيلان المعتاد والفجر. يتوفر التسجيل المعتاد بصوت **علي بن أحمد الملا**، وتسجيل الفجر بصوت **عبدالمجيد السريحي**. افتح رابط المصدر من خانة فجر الملا أو الأذان المعتاد للسريحي لإضافة ملف شخصي من جهازك. تبدأ الجدولة بعد توفر الأذان المعتاد وأذان الفجر للمؤذن المختار. تحذف هذه الترقية ملفات الأذان المخزنة في الإصدارات السابقة وتحافظ على بقية التفضيلات. [مصادر التسجيلات](app/assets/audio/credits.html)

### استخدام iPad كشاشة مخصّصة

- **إبقاء الشاشة مستيقظة** يطلب eClock تلقائيًا من iPadOS منع القفل بسبب الخمول أثناء عرض نافذة التطبيق في المقدّمة. يحرّر الطلب عندما تغادر آخر نافذة المقدّمة. يتحكّم النظام في القفل اليدوي وسياسات الطاقة. [مؤقّت الخمول في iPadOS](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [دعم Apple للمطوّرين](https://developer.apple.com/forums/thread/815962)
- **التركيز** من إعدادات iPadOS، اختر وضع تركيز وأضف جدولة من نوع «التطبيق» لتشغيله عند فتح eClock. اضبط الإشعارات المسموح بها من إعدادات ذلك الوضع. [دليل Apple للتركيز](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **الوصول الموجّه** لحصر استخدام iPad في eClock أثناء الجلسة، فعّل «الوصول الموجّه» من «تسهيلات الاستخدام» في إعدادات iPadOS واضبط له رمز دخول. افتح eClock واضغط ثلاث مرات على الزر العلوي أو زر الشاشة الرئيسية لبدء الجلسة. يعرض «الإعدادات ← العرض ← الوصول الموجّه» حالتها. على iPadOS 17، أنهِ الجلسة بالضغط ثلاث مرات وإدخال رمز الوصول الموجّه، أو بالضغط مرتين واستخدام Face ID أو Touch ID إذا فعّلته في إعدادات الوصول الموجّه. في إعدادات الوصول الموجّه أيضًا، اختر «مطلقًا» من «القفل التلقائي للشاشة» إن توفر لإبقاء العرض ظاهرًا خلال الجلسة. [دليل Apple للوصول الموجّه على iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)
- **قفل الجهاز وعزل التطبيق** اضبط أيضًا رمز دخول iPad لحماية الجهاز عند قفله. يعزل iPadOS ملفات التطبيقات ويدير فتح الجهاز وإنهاء جلسة الوصول الموجّه. يعرض eClock حالة الجلسة ويترك التحقق من رمز الدخول أو الهوية الحيوية للنظام. [ضبط رمز دخول iPad](https://support.apple.com/guide/ipad/set-a-passcode-ipad997daf9f/17.0/ipados/17.0) · [عزل التطبيقات في iPadOS](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1)
- **حماية أدوات eClock** خيار في إعدادات العرض يقفل إعدادات التطبيق وأدوات التقويم وديرة الدرور ومحرّر المنبّهات. يبقى عرض الساعة والصور وأزرار إيقاف الصوت متاحًا. يُفتح القفل عبر مصادقة iPadOS باستخدام Face ID أو Touch ID أو رمز دخول الجهاز حسب الإعداد المتاح. يمكن قفل الأدوات يدويًا، ويعود القفل عندما يصبح التطبيق غير نشط أو يعيد تحميل العرض. يظل الانتقال إلى الشاشة الرئيسية وتبديل التطبيقات تحت تحكّم iPadOS.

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

The planned distribution is the App Store for **iPadOS 17 and later**, with a legacy iPad Pro on iPadOS 17.7.11 in the acceptance matrix. Build `1.0.0 (20)` is the Version 1.0 draft. `1.1.0 (21)` and `1.2.0 (22)` are development candidates under review. Release requires signing and physical iPad acceptance. [App Store release plan](docs/APP-STORE-RELEASE.md) · [Test plan](docs/TEST-PLAN.md)

This build uses Hijri Calendar revision `a35b13f`. It updates the tabular Hijri date cycle and the calculated prayer model, and verifies the Dirat Al-Duror and Suhail reference data against the supplied source. Calculations run offline on the device. [Calculation source status](docs/APP-STORE-RELEASE.md#release-status)

Under **Settings → Display**, choose a digital or analog clock. Analog starts with **Classic**, and you can switch to **Instrument** or **Railway**. The seconds hand always advances one step per second, with an optional audible tick. Showing seconds on the digital clock remains a separate choice. In iPad portrait orientation, the clock pane sits above the calendar. [Clock-face design](docs/SDD.md#analog-clock)

In the **Version 1.2** candidate, open **Settings → Prayer times → Adjust prayer times** to see the method and move each prayer up to 30 minutes earlier or later. Select **Relative to a prayer** in the alarm editor to schedule an alarm, for example 20 minutes before Fajr. eClock recalculates it from the adjusted prayer time at your selected location. With permission, it schedules up to three upcoming iPadOS notifications per prayer-linked alarm and refreshes them while running. [Prayer settings acceptance](docs/TEST-PLAN.md#t-cal-020) · [Alarm acceptance](docs/TEST-PLAN.md#t-clk-006)

In the **Version 1.1** candidate, select a preset under **Settings → Display** and tap **Apply preset**. **Wall clock** uses the Classic analog face. **Bedside clock** uses a dark digital clock without seconds. **Clock, calendars, and prayer times** uses the digital clock, Gregorian and Hijri dates, and the prayer timetable for the selected location. You can fine-tune individual settings after applying a preset. [Preset acceptance](docs/TEST-PLAN.md#t-ui-013)

You can also schedule the dark theme for fixed hours in the clock's time zone or from sunset to sunrise at the saved city or authorized device location. Fixed hours default to 22:00–06:00. The schedule starts off. The base theme and automatic dimming govern the display outside scheduled hours. Solar times are calculated offline on the device. [Schedule acceptance](docs/TEST-PLAN.md#t-ui-014)

Turn on **Show moon and sun** in **Settings → Display**. The Moon graphic and phase name fit the space below Alarm on the digital clock or below the center of the analog dial. The setting starts off and saves your choice. In **Settings → Location**, choose a city or use your device location to see astronomical sunrise and sunset for that site's current day. The prayer schedule uses the same location. The lunar phase is available without a location, and the app runs the calculations offline. [Lunar and solar display](docs/SDD.md#lunar-phase-and-local-solar-events)

Tap a calendar day to preview its date and the selected city's prayer schedule while the clock and adhan continue to follow live time. Drag the Dirat Al-Duror pointer from its tip outside the rim to select a date shown in the configured calendars. Themes and typefaces are customizable, and each typeface choice has its own offline fallback. Language, digits, calendar, time zone, and the first day of the week are independent choices. The app stores preferences and imported adhan audio locally. With permission, it uses device location to calculate sunrise, sunset, prayer times, and the start of Suhail and to orient the Moon face on the device. [Requirements](docs/SRS.md) · [Privacy policy](docs/PRIVACY.md)

Each weekday and date below the clock uses a single line that adapts to the available space. Choose a time zone in **Settings → Clock**.

Enabled alarm times appear in a vertical list under **Alarm**. The launcher hides with the app title and Settings after five seconds of inactivity and returns on touch. Enabled times stay visible. Open the Alarm editor to manage every saved alarm, up to four. Give each alarm a name, time, and tone, and choose once, daily, or selected weekdays. A new alarm starts off at 07:00 with daily repeat in the clock's selected time zone. Enabling a one-time alarm fixes its date to the next valid occurrence. Editing its time or enabling it again calculates a new date. It switches off after Stop, after ringing times out, or after a missed occurrence. Choose and preview any of six bundled tones offline. Alarms due in the same minute ring in saved order, and Stop advances the queue. Outside eClock, iPadOS delivers notifications and their sounds with permission and according to notification and Focus settings. [Tone sources](app/assets/audio/alarms/SOURCES.md)

Turn on **Photo screensaver** in **Settings → Display** to show a full-screen photo for ten seconds after every ten minutes on the clock dashboard, then return automatically. The current time stays visible on top of one of four bundled photos. Tap the photo or press Escape to return to the clock. The screensaver pauses while Settings, Dirat Al-Duror, or the alarm editor is open, during an alarm or adhan, and when the app leaves the foreground. [Photo credits](app/assets/screensaver/SOURCES.md)

Turn on **Show time until the next prayer** in **Settings → Prayer times** to show the prayer name and remaining time near the clock, such as “Maghrib in 01:27”. The setting starts off and works independently of the prayer timetable. The countdown uses live time and the selected prayer location. [Countdown design](docs/SDD.md#next-prayer-countdown)

Select a city or allow location access, then enable adhan in Prayer times settings. On iPad, the native app plays the selected adhan recording at prayer time while the app is in the foreground. Playback stops when eClock leaves the foreground, and missed calls are skipped. Recordings you import stay on the device and play in the foreground. Preview the regular or Fajr recording when available for the selected source. If the preview is inaudible, check the media volume and the audio output, such as a Bluetooth speaker. [Adhan tests on iPad](docs/TEST-PLAN.md#t-cal-016) · [Recording credits and licenses](app/assets/audio/credits.html#credits-en)

Three voices are available offline. **Mishary Rashid Alafasy** is the default and includes both the regular and Fajr calls. **Ali bin Ahmed Al-Mulla** includes the regular call. **Abdulmajeed Al-Surayhi** includes Fajr. The settings link to the sources for Al-Mulla’s Fajr and Al-Surayhi’s regular call and accept personal imports. Scheduled playback starts once both calls are available for the selected muezzin. This upgrade clears previously stored adhan audio and keeps other preferences. [Recording credits](app/assets/audio/credits.html#credits-en)

### Use iPad as a dedicated display

- **Keep screen awake** is automatic while an eClock window is in the foreground. The app releases the idle-timer hold when its last window leaves the foreground. iPadOS retains control over manual locking and power policy. [UIKit idle timer](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) · [Apple Developer Technical Support](https://developer.apple.com/forums/thread/815962)
- **Focus** can turn on when you open eClock. In iPadOS Settings, select a Focus, add an App schedule for eClock, and choose the notifications that Focus allows. [Apple Focus guide](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **Guided Access** restricts iPad to eClock during a session. Enable it under Accessibility in iPadOS Settings and set a Guided Access passcode. Open eClock and triple-click the top or Home button to start. Review the session status in Settings → Display → Guided Access. On iPadOS 17, end the session by triple-clicking and entering the Guided Access passcode, or double-clicking to use Face ID or Touch ID if configured for Guided Access. For a continuously visible session, choose Never under Display Auto-Lock in the iPadOS Guided Access settings if available. [Apple Guided Access guide for iPadOS 17](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)
- **Device lock and app isolation** Set an iPad passcode to protect the locked device. iPadOS isolates app files and handles device unlocking and Guided Access exit. eClock displays the session status and leaves passcode and biometric authentication to the operating system. [Set an iPad passcode](https://support.apple.com/guide/ipad/set-a-passcode-ipad997daf9f/17.0/ipados/17.0) · [iPadOS app sandboxing](https://support.apple.com/en-ie/guide/security-pdf/sec15bfe098e/1/web/1)
- **Protect eClock controls** in Display settings locks Settings, calendar controls, Dirat Al-Duror, and the alarm editor. The clock, photo display, and audio Stop controls remain available. Authenticate through iPadOS with the configured Face ID, Touch ID, or device passcode to unlock the controls. Lock them manually or let eClock relock them when it becomes inactive or reloads its display. iPadOS manages Home and app switching.

In the iPad app, you can turn on a clock reminder in **Settings → Display → Guided Access**. The reminder appears whenever iPadOS has yet to confirm an active session. Tap it for setup instructions. Start the session through iPadOS.

Eisa Rashid ALSHAMSI founded eClock in the United Arab Emirates in 2026. The software uses the MIT License. See the project documents for contributor recognition, and use GitHub Issues for support and public bug reports. [Authors](AUTHORS.md) · [MIT License](LICENSE) · [Support](https://github.com/eisaShamsi/eClock/issues)

Bundled adhan recordings have their own licenses. [Recording credits and licenses](app/assets/audio/credits.html)
