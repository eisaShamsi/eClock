const RECORDINGS = {
  default: { regular: "adhan.mp3", fajr: "adhan-fajr.mp3" },
  makkah: { regular: "adhan-makkah.mp3", fajr: null },
  madinah: { regular: "adhan-madinah.mp3", fajr: null },
  azhar: { regular: null, fajr: null },
  jerusalem: { regular: null, fajr: null },
  alafasy: { regular: null, fajr: null, useDefaultFajr: false },
};

export function getAdhanRecording(id) {
  const resolvedId = typeof id === "string" && Object.hasOwn(RECORDINGS, id) ? id : "default";
  return { id: resolvedId, ...RECORDINGS[resolvedId] };
}
