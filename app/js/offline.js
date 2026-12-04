export async function registerOfflineSupport() {
  if (!("serviceWorker" in navigator)) return null;

  try {
    const worker = new URL("../sw.js", import.meta.url);
    return await navigator.serviceWorker.register(worker, { updateViaCache: "none" });
  } catch (error) {
    console.warn("eClock offline registration failed.", error);
    return null;
  }
}
