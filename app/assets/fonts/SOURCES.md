# مصادر الخطوط المضمّنة في eClock

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

توفّر الحزمة أربعة خطوط للاستخدام دون اتصال. تدعم جميعها الحروف العربية واللاتينية وتشكيل العربية والأرقام الهندية والغربية. تخضع الخطوط لترخيص SIL Open Font License 1.1، وترافق كل عائلة نسخة من ترخيصها في المصدر.

| ملف الحزمة | الإصدار ونطاق الوزن | المصدر والترخيص |
| --- | --- | --- |
| `noto-sans-arabic.woff2` | Noto Sans Arabic 2.012، من 100 إلى 900 | [ملف الخط الأصلي](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/notosansarabic/NotoSansArabic%5Bwdth%2Cwght%5D.ttf) · [إشعار OFL](OFL-Noto-Sans-Arabic.txt) |
| `noto-naskh-arabic.woff2` | Noto Naskh Arabic 2.021، من 400 إلى 700 | [ملف الخط الأصلي](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf) · [إشعار OFL](OFL-Noto-Naskh-Arabic.txt) |
| `tajawal-regular.woff2` و`tajawal-bold.woff2` | Tajawal 1.700، الوزنان 400 و700 | [ملف Regular](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/tajawal/Tajawal-Regular.ttf) · [ملف Bold](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/tajawal/Tajawal-Bold.ttf) · [إشعار OFL](OFL-Tajawal.txt) |
| `readex-pro.woff2` | Readex Pro 1.205، من 160 إلى 700 | [ملف الخط الأصلي](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/readexpro/ReadexPro%5BHEXP%2Cwght%5D.ttf) · [إشعار OFL](OFL-Readex-Pro.txt) |

حُوّلت ملفات TTF كاملةً إلى WOFF2 باستخدام fontTools ‏4.57.0 لخطوط Noto و4.61.1 لخطّي Tajawal وReadex Pro. احتُفظ بتغطية المحارف وترتيبها ومحاور التنويع وجداول تشكيل العربية. استُخدمت `TTFont(source, recalcTimestamp=False)`، ثم ضُبطت الخاصية `flavor` على `woff2` وحُفظ الملف.

يستخدم خيار Dubai خط Tajawal المضمّن عند تعذّر الوصول إلى خط Dubai على الجهاز. ويستخدم خيار Calibri خط Readex Pro المضمّن عند تعذّر الوصول إلى خط Calibri. يوفّر Noto Sans Arabic محارف إضافية مثل الأرقام العربية الهندية الممتدّة. يستخدم خيار Arial خط الجهاز حين يكون متاحًا. تخضع ملفات Dubai وCalibri لشروط توزيع خاصة، كما قد يقيّد WebKit وصول صفحات الويب إلى الخطوط التي يثبّتها المستخدم. [شروط Dubai](https://www.fontsquirrel.com/license/dubai) · [ترخيص خطوط Microsoft](https://learn.microsoft.com/en-us/typography/fonts/font-faq#web) · [سياسة WebKit](https://webkit.org/tracking-prevention/)
