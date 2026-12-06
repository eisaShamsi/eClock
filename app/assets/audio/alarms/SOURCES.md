# مصادر نغمات المنبّه / Alarm tone sources

طُوِّر في دولة الإمارات العربية المتحدة بواسطة: عيسى بن راشد الحصان الشامسي.

Developed in the United Arab Emirates by Eisa Rashid ALSHAMSI.

وُلّدت هذه النغمات الأصلية لـeClock رقميًا من ترددات وإيقاعات مستوحاة من أصوات المنبّهات المكتبية اليابانية التقليدية. مصدرها معادلات مولّد النغمات. تُوزّع مع eClock بموجب ترخيص MIT.

These original eClock tones use synthesized frequencies and rhythms inspired by traditional Japanese desk alarms. Every sound comes from the tone generator. The files are distributed with eClock under the MIT License.

| الملف / File | وصف النغمة | Sound | المدة / Duration |
| --- | --- | --- | ---: |
| `twin-bell.wav` | ضربات معدنية متعاقبة بتردّدين | Alternating metallic bell strikes | 3.52 s |
| `digital-beep.wav` | صفير إلكتروني قصير بتردّدين متناوبين | Alternating electronic beeps | 3.24 s |
| `rising-chime.wav` | رنين ساطع يتصاعد تدريجيًا | Rising sequence of bright chimes | 3.80 s |

الملفات أحادية القناة بصيغة WAV مع ترميز Linear PCM ‏16 بت ومعدّل عيّنة 44.1 كيلوهرتز. يبدأ صوت كل ضربة وينتهي تدريجيًا. لإعادة توليدها من جذر المشروع، شغّل الأمر أدناه.

The WAV files use mono 16-bit linear PCM at 44.1 kHz. Each note fades in and out. To reproduce the files from the repository root, run the command below.

```sh
python3 scripts/generate-alarm-tones.py
```
