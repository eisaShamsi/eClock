# eClock

<a id="arabic"></a>

<div lang="ar" dir="rtl">

## نبذة بالعربية

[English](#english)

مشروع مفتوح المصدر يُصمَّم لأجهزة iPad القديمة والحديثة، بهدف تحويل الجهاز إلى ساعة مكتبية أو ساعة جانبية أو ساعة حائط تعرض الوقت والتقويم. يستلهم eClock بساطة وظائف ساعة Seiko DL212B، ويستهدف تطبيق ويب تقدّميًا (PWA) متعدد اللغات، تكون فيه العربية اللغة الأساسية والافتراضية ويعمل دون اتصال بعد التثبيت الأولي.

### حالة المشروع

دُمجت وثائق التأسيس الهندسي، ويعرض المشروع الآن التصميم التفصيلي المقترح للساعة والواجهة للمراجعة. تحدد مواصفة المتطلبات 23 متطلبًا معتمدًا للنسخة الأولى، وتوضح وثائق التأسيس البنية العامة وخطة التحقق. يركّز العمل الجاري على مراجعة التصميم قبل التنفيذ. أول منصة مستهدفة للاختبار هي iPad Pro بنظام iPadOS 17.7.11 ومتصفح Safari/WebKit، ويظل اختبار التوافق على الجهاز الفعلي مطلوبًا قبل إعلان الدعم.

النسخة الأولى المخططة تشمل ساعة تعتمد على وقت الجهاز مع اختيار المنطقة الزمنية، وتقويمًا ميلاديًا وتقويمًا هجريًا محسوبًا، وثلاثة تخطيطات وثلاثة أنماط لونية، وتفضيلات محلية قابلة للتخصيص. تُصمَّم للتثبيت عبر الشاشة الرئيسية والعمل دون اتصال، مع حفظ التفضيلات محليًا ودون جمع معلومات شخصية. يحدد SRS معايير القبول لكل وظيفة. [المتطلبات المعتمدة](docs/SRS.md)

يتيح تصميم الإعدادات اختيار الأرقام العربية الغربية (`0–9`) أو العربية الهندية (`٠–٩`) للساعة والتقويم بصورة مستقلة عن لغة الواجهة. [تصميم اختيار الأرقام](docs/design/INTERFACE-DESIGN.md#numeral-settings)

### وثائق المشروع

| الوثيقة | المحتوى |
| --- | --- |
| [مراجعة التأسيس](docs/FOUNDATION-REVIEW.md) | حالة المستودع والمخاطر والقرارات المفتوحة |
| [تصميم البرنامج](docs/SDD.md) | البنية المقترحة ودعم اللغات والأصول المتاحة دون اتصال |
| [تصميم الساعة](docs/design/CLOCK-DESIGN.md) | التصميم التفصيلي المقترح لعرض الوقت وسلوك الساعة |
| [تصميم الواجهة](docs/design/INTERFACE-DESIGN.md) | التصميم التفصيلي المقترح للتخطيطات وعناصر الواجهة |
| [مصفوفة تتبّع المتطلبات](docs/REQUIREMENTS-TRACEABILITY.md) | ربط متطلبات SRS بالتصميم والتحقق المخطط |
| [خطة الاختبار](docs/TEST-PLAN.md) | الاختبارات الآلية والقبول على الجهاز المستهدف |
| [خارطة الطريق](docs/ROADMAP.md) | مراحل التطوير والتحقق والإصدار |
| [سياسة اللغة](docs/LANGUAGE-POLICY.md) | شروط مراجعة اللغات وإعلان دعمها |
| [تعليمات المستودع](AGENTS.md) | القيود الهندسية المعتمدة |

تتضمن وثائق المستودع إرشادات للمساهمة والإبلاغ الأمني وسجلًا للتغييرات. [المساهمة](CONTRIBUTING.md) · [الأمان](SECURITY.md) · [سجل التغييرات](CHANGELOG.md)

### الهوية والترخيص

- **المؤسس والمطوّر الأصلي** عيسى بن راشد الحصان الشامسي (Eisa Rashid ALSHAMSI)
- **بلد المنشأ والتطوير** دولة الإمارات العربية المتحدة
- **سنة التأسيس** 2026

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

يُذكر المساهمون بصورة مستقلة عن نسبة التأسيس. يخضع استخدام البرنامج وإعادة توزيعه لشروط ترخيص MIT. [المؤلفون](AUTHORS.md) · [الهوية الرسمية](docs/IDENTITY.md) · [ترخيص MIT](LICENSE)

</div>

<a id="english"></a>

<div lang="en" dir="ltr">

## English overview

[العربية](#arabic)

eClock is an open-source project designed to turn older and newer iPads into desk, side-table, or wall clocks that display the time and calendar. It draws on the functional simplicity of the Seiko DL212B. The project aims for a multilingual progressive web app (PWA) with Arabic as its primary and default language and offline operation after initial installation.

### Project status

The engineering foundation documents have been merged, and the proposed detailed clock and interface designs are now available for review. The requirements specification defines 23 approved V1 requirements, and the foundation documents describe the overall architecture and verification plan. The current phase focuses on design review before implementation. The first test target is an iPad Pro running iPadOS 17.7.11 with Safari/WebKit. Compatibility must be verified on physical hardware before any support claim.

The planned first release includes a device-time clock with a selectable time zone, Gregorian and calculated Hijri calendars, three layouts, three color themes, and customizable preferences. It is designed for Home Screen installation and offline operation, with local preference storage and no personal information collection. The SRS defines the acceptance criteria for each feature. [Approved requirements](docs/SRS.md)

The settings design lets users choose Western Arabic (`0–9`) or Arabic-Indic (`٠–٩`) numerals for the clock and calendar independently of the interface language. [Numeral setting design](docs/design/INTERFACE-DESIGN.md#numeral-settings)

### Project documentation

| Document | Contents |
| --- | --- |
| [Foundation review](docs/FOUNDATION-REVIEW.md) | Repository status, risks, and open decisions |
| [Software design](docs/SDD.md) | Proposed architecture, localization, and offline assets |
| [Clock design](docs/design/CLOCK-DESIGN.md) | Proposed detailed design for clock display and behavior |
| [Interface design](docs/design/INTERFACE-DESIGN.md) | Proposed detailed design for layouts and interface elements |
| [Requirements traceability matrix](docs/REQUIREMENTS-TRACEABILITY.md) | Links from SRS requirements to design and planned verification |
| [Test plan](docs/TEST-PLAN.md) | Automated checks and acceptance tests on the target device |
| [Roadmap](docs/ROADMAP.md) | Development, verification, and release milestones |
| [Language policy](docs/LANGUAGE-POLICY.md) | Criteria for reviewing locales and declaring language support |
| [Repository instructions](AGENTS.md) | Approved engineering constraints |

The repository also provides contribution guidance, a security reporting policy, and a record of changes. [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

### Identity and license

- **Founder and original developer** Eisa Rashid ALSHAMSI (عيسى بن راشد الحصان الشامسي)
- **Country of origin and development** United Arab Emirates
- **Year established** 2026

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

Contributors are credited separately from the founding attribution. The MIT License governs use and redistribution of the software. [Authors](AUTHORS.md) · [Official identity](docs/IDENTITY.md) · [MIT License](LICENSE)

</div>
