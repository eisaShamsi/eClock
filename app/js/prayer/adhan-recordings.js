export const DEFAULT_ADHAN_RECORDING_ID = "mishary-alafasy";

export const ADHAN_RECORDINGS = Object.freeze([
  { id: "ali-mulla", ar: "علي بن أحمد الملا", en: "Ali bin Ahmed Al-Mulla",
    regular: "adhan-ali-mulla-regular.mp3", fajr: null,
    sources: { fajr: "https://archive.org/download/March72014MakkahFajr/SheikhAliMullah_FajrAdhaan_3-7-14.mp3" } },
  { id: "abdulmajeed-yahya", ar: "عبدالمجيد السريحي", en: "Abdulmajeed Al-Surayhi",
    regular: null, fajr: "adhan-abdulmajeed-yahya-fajr.mp3",
    sources: { regular: "https://archive.org/download/December272013MadeenahMaghrib/SheikhSurayhi_MaghribAdhaan_12-27-13.mp3" } },
  { id: "mishary-alafasy", ar: "مشاري راشد العفاسي", en: "Mishary Rashid Alafasy",
    regular: "adhan-mishary-alafasy-regular.mp3", fajr: "adhan-mishary-alafasy-fajr.mp3" },
]);

const recordingsById = new Map(ADHAN_RECORDINGS.map((recording) => [recording.id, recording]));

export function getAdhanRecording(id) {
  return recordingsById.get(id) ?? recordingsById.get(DEFAULT_ADHAN_RECORDING_ID);
}
