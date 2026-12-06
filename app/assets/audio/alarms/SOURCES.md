# مصادر نغمات المنبّه / Alarm tone sources

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

وُلّدت النغمات الست رقميًا باستخدام معادلات مولّد eClock. تستلهم النغمات الثلاث الأولى المنبّهات المكتبية اليابانية التقليدية، وتستند الإضافات إلى الجرس الميكانيكي وطنين ساعة الراديو ولحن وستمنستر. تُوزّع الملفات المولّدة مع eClock بموجب ترخيص MIT. [ترخيص MIT](../../../../LICENSE)

The eClock generator synthesizes all six audio files. The first three draw on traditional Japanese desk alarms. The additions evoke a mechanical alarm bell, a clock radio buzzer, and the Westminster chime. The generated files ship with eClock under the MIT License. [MIT License](../../../../LICENSE)

| الملف / File | وصف النغمة | Sound | المدة / Duration |
| --- | --- | --- | ---: |
| `twin-bell.wav` | ضربات معدنية متعاقبة بتردّدين | Alternating metallic bell strikes | 3.52 s |
| `digital-beep.wav` | صفير إلكتروني قصير بتردّدين متناوبين | Alternating electronic beeps | 3.24 s |
| `rising-chime.wav` | رنين ساطع يتصاعد تدريجيًا | Rising sequence of bright chimes | 3.80 s |
| `classic-bell.wav` | رنين ميكانيكي سريع لجرسين معدنيين | Fast mechanical twin-bell trill | 4.08 s |
| `westminster.wav` | رنين وستمنستر التقليدي عند مرور ربع الساعة | Traditional Westminster quarter-past chime | 4.20 s |
| `radio-buzzer.wav` | دفعات من طنين ساعة الراديو | Pulsed clock radio buzzer | 4.12 s |

تستخدم نغمة وستمنستر عبارة الربع الأول التاريخية المؤلّفة في كامبريدج عام 1793 والمتاحة ضمن الملكية العامة. يولّد eClock تسلسل النغمات الأربع رقميًا من الصفر. [جامعة كامبريدج](https://www.cam.ac.uk/news/dedication-of-new-bells-at-great-st-marys) · [أجراس وستمنستر](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/great-bell/)

The Westminster tone synthesizes the four pitches of the public-domain quarter-past phrase from the 1793 Cambridge Chimes. Its recording is generated directly from the note frequencies and bell envelopes. [University of Cambridge history](https://www.cam.ac.uk/news/dedication-of-new-bells-at-great-st-marys) · [UK Parliament’s quarter bells](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/great-bell/)

الملفات أحادية القناة بصيغة WAV مع ترميز Linear PCM ‏16 بت ومعدّل عيّنة 44.1 كيلوهرتز. يبدأ صوت كل ضربة وينتهي تدريجيًا. لإعادة توليدها من جذر المشروع، شغّل الأمر أدناه.

The WAV files use mono 16-bit linear PCM at 44.1 kHz. Each note fades in and out. To reproduce the files from the repository root, run the command below.

```sh
python3 scripts/generate-alarm-tones.py
```
