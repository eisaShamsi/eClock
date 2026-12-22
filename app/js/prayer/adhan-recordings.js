export const DEFAULT_ADHAN_RECORDING_ID = "mishary-alafasy";

export const ADHAN_RECORDINGS = Object.freeze([
  { id: "ali-mulla", ar: "علي بن أحمد الملا", en: "Ali bin Ahmed Al-Mulla",
    regular: "adhan-ali-mulla-regular.mp3", fajr: null },
  { id: "abdulmajeed-yahya", ar: "عبدالمجيد السريحي", en: "Abdulmajeed Al-Surayhi",
    regular: null, fajr: "adhan-abdulmajeed-yahya-fajr.mp3" },
  { id: "mishary-alafasy", ar: "مشاري راشد العفاسي", en: "Mishary Rashid Alafasy",
    regular: "adhan-mishary-alafasy-regular.mp3", fajr: "adhan-mishary-alafasy-fajr.mp3" },
]);

const recordingsById = new Map(ADHAN_RECORDINGS.map((recording) => [recording.id, recording]));

export function getAdhanRecording(id) {
  return recordingsById.get(id) ?? recordingsById.get(DEFAULT_ADHAN_RECORDING_ID);
}
