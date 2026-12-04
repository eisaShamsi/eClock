# eClock

eClock تطبيق مفتوح المصدر لأجهزة iPad يحوّل الجهاز إلى ساعة مكتبية أو حائطية تعرض الوقت والتقويم. يستلهم بساطة وظائف ساعة Seiko DL212B. العربية هي اللغة الأساسية والافتراضية، وتُضمّن موارد التطبيق ليعمل دون اتصال بعد التثبيت.

## حالة المشروع

يستهدف الإصدار **App Store لأجهزة iPad بنظام iPadOS 17 أو أحدث**. تتضمن خطة القبول جهاز iPad Pro قديمًا يعمل بنظام iPadOS 17.7.11. التطبيق قيد التطوير، ولم يُنشر على App Store. ما زالت اختبارات Xcode على macOS، وتوزيع TestFlight، والقبول على الجهاز الفعلي معلّقة. [خطة إصدار App Store](docs/APP-STORE-RELEASE.md) · [خطة الاختبار](docs/TEST-PLAN.md)

تتضمن نسخة التطوير ساعة تعتمد على وقت الجهاز، وتقويمين ميلاديًا وهجريًا محسوبًا، وتخطيطات وسمات وخطوطًا قابلة للتخصيص، ومواقيت صلاة وأذانًا وديرة الدرور اختيارية. تبقى لغة العرض والأرقام والتقويم والمنطقة الزمنية وأول أيام الأسبوع خيارات مستقلة. يحفظ التطبيق التفضيلات والتسجيلات التي يضيفها المستخدم محليًا، ويستخدم الموقع بعد الإذن لحساب مواقيت الصلاة وبداية سهيل على الجهاز. [المتطلبات المعتمدة](docs/SRS.md) · [سياسة الخصوصية](docs/PRIVACY.md)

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

The planned distribution is the App Store for **iPadOS 17 and later**, with a legacy iPad Pro on iPadOS 17.7.11 in the acceptance matrix. eClock is in development. There is no App Store release yet. Xcode validation, TestFlight distribution, and physical-device acceptance are pending. [App Store release plan](docs/APP-STORE-RELEASE.md) · [Test plan](docs/TEST-PLAN.md)

The development build includes a device-time clock, Gregorian and calculated Hijri calendars, customizable display options, and optional prayer times, adhan, and Dirat Al-Duror. Language, digits, calendar, time zone, and the first day of the week are independent choices. The app stores preferences and imported audio locally. With permission, it uses device location to calculate prayer times and the start of Suhail on the device. [Requirements](docs/SRS.md) · [Privacy policy](docs/PRIVACY.md)

Eisa Rashid ALSHAMSI founded eClock in the United Arab Emirates in 2026. The software uses the MIT License. See the project documents for contributor recognition, and use GitHub Issues for support and public bug reports. [Authors](AUTHORS.md) · [MIT License](LICENSE) · [Support](https://github.com/eisaShamsi/eClock/issues)

Bundled adhan recordings have their own licenses. [Recording credits and licenses](app/assets/audio/credits.html)
