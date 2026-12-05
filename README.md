# eClock

eClock تطبيق مفتوح المصدر لأجهزة iPad يحوّل الجهاز إلى ساعة مكتبية أو حائطية تعرض الوقت والتقويم. يستلهم بساطة وظائف ساعة Seiko DL212B. العربية هي اللغة الأساسية والافتراضية، وتُضمّن موارد التطبيق ليعمل دون اتصال بعد التثبيت.

## حالة المشروع

يستهدف الإصدار **App Store لأجهزة iPad بنظام iPadOS 17 أو أحدث**. تتضمن خطة القبول جهاز iPad Pro قديمًا يعمل بنظام iPadOS 17.7.11. أكّد المالك رفع `0.5.0 (2)` إلى TestFlight وقدّم ملاحظاته بعد تشغيل `0.5.0 (3)` على iPad. البناء `0.5.0 (4)` مرشح الاختبار التالي. ما زال القبول الكامل لهذا البناء والإصدار العام في App Store قيد الانتظار. [خطة إصدار App Store](docs/APP-STORE-RELEASE.md) · [خطة الاختبار](docs/TEST-PLAN.md)

يكبّر البناء الرابع المرشح أرقام الساعة مع إبقاء الشهر كاملًا والخيارات المفعّلة ظاهرةً في الوضعين الرأسي والأفقي. يحافظ التعتيم التلقائي على السمة المختارة ويعيدها بعد ارتفاع السطوع. تتاح السمات والخطوط للتخصيص، وتظهر تفاصيل ديرة الدرور الاختيارية في صفحة مستقلة. تبقى لغة العرض والأرقام والتقويم والمنطقة الزمنية وأول أيام الأسبوع خيارات مستقلة. يحفظ التطبيق التفضيلات وتسجيلات الأذان التي يضيفها المستخدم محليًا، ويستخدم الموقع بعد الإذن لحساب مواقيت الصلاة وبداية سهيل على الجهاز. [المتطلبات المعتمدة](docs/SRS.md) · [سياسة الخصوصية](docs/PRIVACY.md)

### استخدام iPad كشاشة مخصّصة

- **إبقاء الشاشة مستيقظة** مفعّل افتراضيًا في إعدادات eClock على iPad. يوقف القفل التلقائي ما دام التطبيق نشطًا في المقدّمة. يمكنك إيقافه من إعدادات التطبيق.
- **التركيز** من إعدادات iPadOS، اختر وضع تركيز وأضف جدولة من نوع «التطبيق» لتشغيله عند فتح eClock. اضبط الإشعارات المسموح بها من إعدادات ذلك الوضع. [دليل Apple للتركيز](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **الوصول الموجّه** من «تسهيلات الاستخدام» في إعدادات iPadOS، فعّل «الوصول الموجّه» واضبط رمز دخوله. افتح eClock واضغط ثلاث مرات على الزر العلوي أو زر الشاشة الرئيسية لبدء الجلسة. على iPadOS 17، أنهِ الجلسة بالضغط ثلاث مرات وإدخال رمز الوصول الموجّه، أو بالضغط مرتين واستخدام Face ID أو Touch ID إذا فعّلت أحدهما. [دليل Apple للوصول الموجّه](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)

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

The planned distribution is the App Store for **iPadOS 17 and later**, with a legacy iPad Pro on iPadOS 17.7.11 in the acceptance matrix. The owner confirmed the TestFlight upload of `0.5.0 (2)` and provided feedback after running `0.5.0 (3)` on an iPad. Build `0.5.0 (4)` is the next candidate. Full hardware acceptance for this build and public App Store release are pending. [App Store release plan](docs/APP-STORE-RELEASE.md) · [Test plan](docs/TEST-PLAN.md)

The build 4 candidate enlarges the clock while keeping the full month and enabled extras visible in portrait and landscape. Automatic dimming restores the user's chosen theme as the screen gets brighter. Themes and typefaces remain customizable, and the optional Dirat Al-Duror seasonal details open on their own page. Language, digits, calendar, time zone, and the first day of the week are independent choices. The app stores preferences and imported adhan audio locally. With permission, it uses device location to calculate prayer times and the start of Suhail on the device. [Requirements](docs/SRS.md) · [Privacy policy](docs/PRIVACY.md)

### Use iPad as a dedicated display

- **Keep screen awake** defaults to on in eClock Settings on iPad. It holds Auto-Lock while eClock is active in the foreground and can be turned off.
- **Focus** can turn on when you open eClock. In iPadOS Settings, select a Focus, add an App schedule for eClock, and choose the notifications that Focus allows. [Apple Focus guide](https://support.apple.com/guide/ipad/turn-a-focus-on-or-off-ipadeb91a1c3/17.0/ipados/17.0)
- **Guided Access** can restrict iPad to eClock. Enable it in iPadOS Settings under Accessibility and set a Guided Access passcode. Open eClock and triple-click the top or Home button to start. On iPadOS 17, end the session by triple-clicking and entering the Guided Access passcode, or double-clicking if you set up Face ID or Touch ID for Guided Access. [Apple Guided Access guide](https://support.apple.com/guide/ipad/lock-ipad-to-one-app-with-guided-access-ipada16d1374/17.0/ipados/17.0)

Eisa Rashid ALSHAMSI founded eClock in the United Arab Emirates in 2026. The software uses the MIT License. See the project documents for contributor recognition, and use GitHub Issues for support and public bug reports. [Authors](AUTHORS.md) · [MIT License](LICENSE) · [Support](https://github.com/eisaShamsi/eClock/issues)

Bundled adhan recordings have their own licenses. [Recording credits and licenses](app/assets/audio/credits.html)
