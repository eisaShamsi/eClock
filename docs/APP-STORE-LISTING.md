# eClock — Version 1.0 في App Store Connect وTestFlight

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

هذه مسودة لأول إصدار رسمي **Version 1.0** ولبناء TestFlight `1.0.0 (12)`. في App Store Connect اختر **Arabic** و**English (U.S.)**. استخدم نصوص الحقول أدناه كنص عادي.

## صفحة المتجر — العربية (`ar`)

### الاسم

eClock

### العنوان الفرعي

ساعة مكتبية وتقويم

### النص الترويجي

حوّل iPad إلى ساعة مكتبية أو حائطية بواجهة عربية. اختر العرض الرقمي أو التناظري، وتابع التقويم ومواقيت الصلاة دون اتصال.

### الوصف

eClock يحوّل iPad إلى ساعة مكتبية أو حائطية تعرض الوقت والتقويم بوضوح. يبدأ بواجهة عربية ويعمل دون اتصال بعد التثبيت. لا يتطلّب حسابًا.

• اختر ساعة رقمية أو أحد أوجه الساعة التناظرية الثلاثة، الكلاسيكي والعدّاد ومحطة القطار. اعرض الثواني وفعّل صوت الدقات إذا رغبت.
• اعرض التقويم الميلادي أو الهجري الحسابي، أو اجمعهما في عرض واحد. المس يومًا لمعاينة تاريخه، ثم استخدم زر «اليوم» للعودة إلى التاريخ الحالي. قد يختلف التاريخ الهجري الحسابي عن إعلان الرؤية.
• أنشئ ما يصل إلى أربعة منبّهات بأسماء ونغمات تختارها. اضبط كل منبّه لمرة واحدة أو يوميًا أو في أيام محددة من الأسبوع.
• فعّل عرض القمر والشمس إذا رغبت، واختر مدينة أو استخدم موقع جهازك لحساب الشروق والغروب ومواقيت الصلاة محليًا. يمكنك تشغيل الأذان اختياريًا أثناء ظهور التطبيق، ومعاينة التسجيلات المتاحة أو إضافة ملفاتك من الجهاز.
• استكشف ديرة الدرور ومواسمها، أو فعّل حافظة شاشة تعرض صورًا مع الوقت الحالي. خصّص لغة العرض والأرقام والسمة وحجم النص والمنطقة الزمنية.

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

### الكلمات المفتاحية

ساعة,تقويم,هجري,ميلادي,منبه,الصلاة,أذان,الدرور,عقارب

## App Store listing — English (U.S.) (`en-US`)

### Name

eClock

### Subtitle

Desk Clock & Calendar

### Promotional text

Turn your iPad into a desk or wall clock. Choose a digital or analog display and keep calendars and prayer times close at hand, even offline.

### Description

eClock turns your iPad into a desk or wall clock with a clear view of the time and calendar. It opens in Arabic by default, works offline after installation, and requires no account.

• Choose a digital clock or one of three analog faces inspired by classic, instrument, and railway clocks. Show seconds and optionally hear the analog clock tick.
• View the Gregorian or calculated Hijri calendar, or display them together. Tap a date to preview it and use Today to return to the current date. Calculated Hijri dates can differ from official moon-sighting announcements.
• Set up to four named alarms with your choice of tone. Schedule each alarm once, daily, or on selected weekdays.
• Turn on the optional Moon and sun display, then pick a city or use device location to calculate sunrise, sunset, and prayer times on the iPad. Enable optional adhan playback while the app is visible, preview available recordings, or import your own audio files.
• Explore the Dirat Al-Duror seasonal wheel or show the live time over a photo screensaver. Customize the display language, digits, theme, text size, and time zone.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

### Keywords

alarm,analog,digital,hijri,gregorian,prayer,adhan,seasonal,offline

## TestFlight — What to Test — البناء `1.0.0 (12)`

### العربية

1. بعد تثبيت البناء، افصل Wi-Fi والاتصال الخلوي إن وُجد. افتح eClock من الشاشة الرئيسية وتحقّق من ظهور الإصدار 1.0.0 (12) في «الإعدادات ← حول eClock».
2. افتح «الإعدادات ← العرض»، وبدّل بين الساعة الرقمية والتناظرية. جرّب الوجوه الثلاثة وتحقّق من أن أول وجه عقربي هو «كلاسيكي». أدر iPad بين الوضعين العمودي والأفقي وتحقّق من وضوح الساعة والتاريخ والتقويم وزر المنبّه.
3. عطّل إظهار الثواني في الساعة الرقمية، ثم انتقل إلى التناظرية. تحقّق من تقدّم عقرب الثواني خطوة كل ثانية في الوجوه الثلاثة. فعّل «صوت دقات الساعة» واسمعه من السماعة. ارجع إلى الرقمية وتحقّق من بقاء تفضيلها محفوظًا. تحقّق من أولوية الأذان والمنبّه عند تشغيلهما.
4. اختر مدينة من **الإعدادات ← الموقع**، ثم عاين أذان المسجد الحرام وأحد أصوات دار الإسلام وأذان الفجر بصوت أحمد خلف. فعّل تشغيل الأذان وابقَ في التطبيق إلى أن يحين وقت الصلاة للتحقق من بدء التسجيل تلقائيًا. ضمن **التسجيلات المحلية** اختر «مشاري راشد العفاسي»، وأضف ملفين تملك حق استخدامهما. أعد فتح التطبيق دون اتصال وتحقّق من بقاء الملفين، ثم أزل ملف الفجر وتحقّق من بقاء التسجيل المعتاد ومن اختفاء معاينة الفجر.
5. فعّل حافظة الشاشة واترك عرض الساعة عشر دقائق. تحقّق من ظهور الصورة عشر ثوانٍ ثم عودة الساعة تلقائيًا من دون لمس الشاشة.
6. عاين يومًا آخر في التقويم ثم اضغط «اليوم». جرّب منبّهًا لمرة واحدة وآخر في أيام محددة. إذا ظهرت مشكلة، أرسل ملاحظات TestFlight واذكر طراز iPad وإصدار iPadOS والوضع العمودي أو الأفقي وخطوات التكرار ومخرج الصوت عند الحاجة.

### English (U.S.)

1. Once the build is installed, turn off Wi-Fi and cellular data if available. Open eClock from the Home Screen and confirm version 1.0.0 (12) in Settings → About eClock.
2. In Settings → Display, switch between Digital and Analog. Try all three faces and confirm that Classic is the first analog face. Rotate the iPad and check that the clock, date, calendar, and Alarm button are easy to read and use.
3. Turn off Show seconds in Digital, then switch to Analog. Check that the seconds hand advances one step per second on all three faces. Enable Clock ticking sound and listen through the speaker. Switch back to Digital to verify that it remembers its own seconds setting. Check that an alarm or adhan takes precedence over the tick.
4. Choose a city in **Settings → Location**, then preview Masjid al-Haram, one of the ten IslamHouse recordings, and Ahmed Khalaf’s Fajr recording. Enable adhan and leave the app in the foreground through a scheduled prayer to verify automatic playback. Select Mishary Rashid Alafasy in the local recordings group and import two audio files you have permission to use. Reopen offline to verify both persist, then remove the Fajr file and check that the regular recording remains and the Fajr preview becomes unavailable.
5. Turn on Photo screensaver and leave the clock dashboard visible for ten minutes. Check that the photo displays for ten seconds and the clock returns automatically.
6. Preview another calendar date and return with Today. Try a one-time alarm and a selected-weekday alarm. If you encounter a problem, send TestFlight feedback with the iPad model, iPadOS version, orientation, steps to reproduce, and audio output when relevant.

## App Review — Notes

eClock is an iPad clock and calendar. It opens without an account. The clock, calendar, settings, selected city calculations, and bundled audio are available offline after installation. Arabic is the default interface language. To switch to English, open «الإعدادات» (Settings) in the header and choose English from the first dropdown. Tap the screen to reveal the header if it has faded.

1. In Settings → Display, choose Analog and try the Classic, Instrument, and Railway faces. The seconds hand is always visible. In Display, enable Clock ticking sound to hear the optional tick. The Show moon and sun option enables the lunar phase and solar times.
2. In Settings → Location, select a city such as Abu Dhabi to review calculated prayer times using an offline city selection. Enable Prayer times, then preview the default Masjid al-Haram recording, an IslamHouse recording, or Ahmed Khalaf’s Fajr recording. Scheduled adhan plays in the foreground. The local recordings group includes a separate Mishary Rashid Alafasy selection for the user’s regular and Fajr recordings, which stay on the device.
3. The Alarm button below the clock date opens the alarm editor. To review local alarm notifications outside the app, enable an alarm and grant the optional iPadOS notification permission. Device location is also optional. The app requests it when the user selects device location for the lunar, solar, and prayer display or for the Suhail calculation.
4. The privacy policy and version appear under Settings → About eClock. The prayer settings link to the bundled recording credits. App-control protection is off by default and can be enabled with iPadOS device-owner authentication.

## حقول الإصدار قبل الإدخال

- اترك **What’s New in this Version** للإصدارات العامة اللاحقة. Apple لا تعرض هذا الحقل للإصدار الأول. استخدم فقرة **What to Test** في تبويب TestFlight للبناء 12. [مرجع بيانات الإصدار](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) · [مرجع Apple لبيانات بناء TestFlight](https://developer.apple.com/documentation/appstoreconnectapi/betabuildlocalizationcreaterequest/data-data.dictionary/attributes-data.dictionary/)
- فئة **Utilities** اقتراح للاختيار في سجل التطبيق. تستهدف الحزمة iPadOS 17 أو أحدث على أجهزة iPad. حدّد جهة حقوق النشر وبيانات تواصل App Review ومعلومات الدعم من بيانات المالك المعتمدة.
- **رابط سياسة الخصوصية** هو `https://github.com/eisaShamsi/eClock/blob/main/docs/PRIVACY.md`. نُشرت السياسة على الفرع الرئيسي بعد دمج الطلب #24. تحقّقنا من فتح الرابط دون تسجيل دخول ومن تطابق النص مع السياسة المضمّنة في البناء 11. [السياسة المنشورة](https://github.com/eisaShamsi/eClock/blob/main/docs/PRIVACY.md) · [طلب نشر السياسة](https://github.com/eisaShamsi/eClock/pull/24)
- **الدعم** صفحة GitHub Issues عامة ومتاحة. افحص أن رابط الدعم النهائي يعرض معلومات تواصل فعلية تلائم متطلبات Apple والقانون المحلي. [صفحة الدعم الحالية](https://github.com/eisaShamsi/eClock/issues) · [متطلبات Apple لرابط الدعم](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)
- **الخصوصية في App Store Connect** أجب عن الاستبيان بعد مراجعة الأرشيف الموقّع ومكوّناته واتصالاته. تحقق من حقوق المواد المضمّنة وأجب عن التصنيف العمري من سجل التطبيق. [تفاصيل خصوصية التطبيقات](https://developer.apple.com/app-store/app-privacy-details/)

## إعداد الإصدار في App Store Connect

- استخدم سجل eClock الحالي ومعرّف الحزمة `ae.eisashamsi.eclock`. الإصدار الرسمي الأول هو **Version 1.0**. استخدم `1.0.0` في حقل الإصدار لمطابقة رقم حزمة Xcode، واختر البناء `12` بعد الرفع. يستهدف التطبيق iPadOS 17 فأحدث. من Xcode Organizer اختر App Store Connect للتوزيع حتى يصلح البناء نفسه للاختبار الداخلي ثم للمراجعة العامة. [صيغة رقم الحزمة](https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleshortversionstring) · [رفع بناء](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)
- أضف لقطة فعلية من التطبيق في خانة iPad ‏13 بوصة. المقاسان العموديان المقبولان هما `2064 × 2752` و`2048 × 2732`، ويمكن استخدام المقاسات الأفقية المقابلة. تحقّق من اتجاه اللقطة ولغة كل صفحة. [مواصفات اللقطات](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- تحقّق من حقول التوفر على Mac بمعالج Apple وApple Vision Pro وأوقفها إذا كانت مفعّلة. يعتمد السعر ومناطق التوفر وطريقة الإطلاق على قرار المالك. [توفر Mac](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-macs-with-apple-silicon/) · [توفر Apple Vision Pro](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-apple-vision-pro/)
- أدخل اسم جهة اتصال المراجع وبريدها ورقم هاتفها في الحقول الخاصة في App Store Connect. استخدم وسيلة دعم معتمدة يمكن للمستخدمين الوصول إليها. [حقول المراجعة والدعم](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)
- راجع الأذونات والمواد المضمّنة من الأرشيف الموقّع، وطابق الإجابات مع سلوك التطبيق. App Store Connect يحسب التصنيف العمري من الاستبيان. يجيب المالك أيضًا عن حقوق المحتوى والامتثال للتصدير وإقرار صفة التاجر عند الطلب. [التصنيف العمري](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/) · [حقوق المحتوى](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/) · [امتثال التصدير](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/) · [صفة التاجر](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)

## مراجع حدود الحقول

- الاسم من حرفين إلى 30 حرفًا، والعنوان الفرعي حتى 30 حرفًا. [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/)
- النص الترويجي حتى 170 حرفًا، والوصف نص عادي حتى 4,000 حرف. الكلمات المفتاحية حتى 100 بايت وتتجاوز كل كلمة حرفين. ملاحظات App Review حتى 4,000 بايت. [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)
- تدعم Apple العربية والإنجليزية الأمريكية في بيانات صفحة المتجر. يعرّف مرجع TestFlight حقل معلومات البناء بوصفه نصًا للميزات التي تريد من المستخدمين اختبارها. [App Store localizations](https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations/) · [Beta build localization](https://developer.apple.com/documentation/appstoreconnectapi/betabuildlocalizationcreaterequest/data-data.dictionary/attributes-data.dictionary/)
