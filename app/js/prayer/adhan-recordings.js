export const DEFAULT_FAJR_RECORDING = "adhan-fajr.mp3";
const MAKKAH_ADHAN_RECORDING = "adhan-makkah.mp3";

export const ISLAMHOUSE_ADHAN_VOICES = Object.freeze([
  ["008", "علي بن أحمد ملا", "Ali bin Ahmed Mulla"],
  ["010", "فاروق عبد الرحمن حضراوي", "Farooq Abdul Rahman Hadrawi"],
  ["017", "حسين رجب", "Hussein Rajab"],
  ["019", "سامي ديولي", "Sami Diwali", true],
  ["024", "أحمد النفيس", "Ahmed Al-Nafees"],
  ["031", "عبد الباسط عبد الصمد", "Abdul Basit Abdus-Samad"],
  ["033", "محمد رفعت", "Mohammad Rifaat"],
  ["034", "محمد صديق المنشاوي", "Mohammad Siddiq Al-Minshawi"],
  ["035", "محمود خليل الحصري", "Mahmoud Khalil Al-Husary"],
  ["038", "مشاري راشد العفاسي", "Mishary Rashid Alafasy"],
].map(([number, ar, en, fajrOnly = false]) => ({
  id: `islamhouse-${number}`, recording: `adhan-islamhouse-${number}.mp3`,
  ar, en, fajrOnly, bundled: number === "035",
})));

const browserFallbacks = new Map(ISLAMHOUSE_ADHAN_VOICES.filter(({ bundled }) => !bundled)
  .map(({ recording, fajrOnly }) => [recording, fajrOnly ? DEFAULT_FAJR_RECORDING : MAKKAH_ADHAN_RECORDING]));

export function localAdhanRecording(recording) {
  return browserFallbacks.get(recording) ?? recording;
}

const RECORDINGS = {
  makkah: { regular: MAKKAH_ADHAN_RECORDING, fajr: null },
  ...Object.fromEntries(ISLAMHOUSE_ADHAN_VOICES.map(({ id, recording, fajrOnly }) => (
    [id, { regular: fajrOnly ? MAKKAH_ADHAN_RECORDING : recording, fajr: fajrOnly ? recording : null }]
  ))),
  madinah: { regular: null, fajr: null, useDefaultFajr: false },
  azhar: { regular: null, fajr: null, useDefaultFajr: false },
  jerusalem: { regular: null, fajr: null, useDefaultFajr: false },
  alafasy: { regular: null, fajr: null, useDefaultFajr: false },
};

export function getAdhanRecording(id) {
  const resolvedId = typeof id === "string" && Object.hasOwn(RECORDINGS, id) ? id : "makkah";
  return { id: resolvedId, ...RECORDINGS[resolvedId] };
}
