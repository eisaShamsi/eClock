# مصادر الخطوط المضمّنة في eClock

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

توفّر الحزمة خطَّي Noto للعرض محليًا. يغطّي كل خط الأرقام العربية الهندية والأرقام الغربية ويدعم تشكيل العربية. يخضع الخطّان لترخيص SIL Open Font License 1.1، وترافق كل خط نسخة مطابقة لإشعار ترخيصه في المصدر.

| ملف الحزمة | الإصدار ونطاق الوزن | المصدر والترخيص |
| --- | --- | --- |
| `noto-sans-arabic.woff2` | Noto Sans Arabic 2.012، من 100 إلى 900 | [ملف الخط الأصلي](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/notosansarabic/NotoSansArabic%5Bwdth%2Cwght%5D.ttf) · [إشعار OFL](OFL-Noto-Sans-Arabic.txt) |
| `noto-naskh-arabic.woff2` | Noto Naskh Arabic 2.021، من 400 إلى 700 | [ملف الخط الأصلي](https://github.com/google/fonts/blob/ea38d571f5afd617cab890d5e86377c75ced3e99/ofl/notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf) · [إشعار OFL](OFL-Noto-Naskh-Arabic.txt) |

حُوّل كل ملف TTF كامل إلى WOFF2 باستخدام fontTools 4.57.0. احتُفظ بتغطية المحارف وترتيبها ومحاور التنويع وجداول تشكيل العربية. استُخدمت `TTFont(source, recalcTimestamp=False)`، ثم ضُبطت الخاصية `flavor` على `woff2` وحُفظ الملف.

تستخدم خيارات Dubai وCalibri وArial الخط الذي يتيحه المتصفح من خطوط الجهاز. ويعمل Noto Sans Arabic المضمّن كبديل. تخضع ملفات Dubai وCalibri لشروط توزيع خاصة، كما قد يقيّد WebKit وصول صفحات الويب إلى الخطوط التي يثبّتها المستخدم. [شروط Dubai](https://www.fontsquirrel.com/license/dubai) · [ترخيص خطوط Microsoft](https://learn.microsoft.com/en-us/typography/fonts/font-faq#web) · [سياسة WebKit](https://webkit.org/tracking-prevention/)
